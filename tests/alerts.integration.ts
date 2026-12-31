import { test } from 'node:test'
import { chromium } from '@playwright/test'
import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { writeFile } from 'node:fs/promises'
import { connect, migrate } from '../worker/db.ts'
import { refresh } from '../worker/pipeline.ts'
import { fields } from '../worker/canadabuys.ts'
import { dispatcher, enqueue, deliver } from '../worker/alerts.ts'
import { deliveryTime, deadlines, csv, calendar } from '../lib/bids.ts'

test('Toronto DST, quiet period, weekly cadence, ambiguous dates and export escaping', () => {
  const p = {
    zone: 'America/Toronto',
    delivery: '08:00',
    cadence: 'Daily',
    quiet_from: '21:00',
    quiet_to: '07:00',
  }
  const at = (date: string) => deliveryTime(new Date(date), p).toISOString()
  assert.equal(at('2027-03-14T04:00Z'), '2027-03-14T12:00:00.000Z')
  assert.equal(at('2027-11-07T03:00Z'), '2027-11-07T13:00:00.000Z')
  assert.equal(
    deliveryTime(new Date('2027-03-14T04:00Z'), p, true).toISOString(),
    '2027-03-14T11:00:00.000Z',
  )
  assert.equal(
    deliveryTime(new Date('2027-03-14T04:00Z'), { ...p, cadence: 'Weekly' }).toISOString(),
    '2027-03-15T12:00:00.000Z',
  )
  assert.equal(
    deadlines('Site visit January 2 at noon', null).every((x) => x.at === null),
    true,
  )
  assert.match(csv([[' =HYPERLINK("x")', '@SUM', '\t+1']]), /^"' =HYPERLINK\(""x""\)","'@SUM","'\t\+1"/)
  assert.ok(!calendar([{ title: 'a\r\nATTACH:bad', id: 'demo', at: new Date() }]).includes('\nATTACH'))
})
test('real local capture with fictional refreshes, failure and access changes', async () => {
  const name = 'stage6_' + randomUUID().replaceAll('-', '')
  const root = await connect('postgres', true)
  await root.query('create database ' + name)
  try {
    const db = await connect(name, true),
      operator = await connect(name),
      worker = await dispatcher(name)
    try {
      await migrate(db)
      const org = randomUUID(),
        person = randomUUID(),
        email = 'alerts-' + name.slice(-9) + '@example.test'
      const now = new Date('2030-01-01T15:00:00Z')
      // Only this disposable DB maps fixture imports onto the public views.
      const publish = async (closes: string, status = 'Open') => {
        const f: Record<string, string> = {
          id: 'DEMO-06',
          title: 'Demo · Janitorial services Ottawa',
          buyer: 'Fictional community centre',
          category: '*SRV',
          published: '2026-12-01',
          description:
            'Mandatory site visit: 2030-01-10T09:00:00-05:00. Questions due: 2030-01-11T16:00:00-05:00.',
          status,
          closes,
        }
        const bytes = Buffer.from(
          Object.values(fields).join(',') +
            '\n' +
            Object.keys(fields)
              .map((k) => '"' + (f[k] || '') + '"')
              .join(',') +
            '\n',
        )
        await db.query("update bid.source_records set source='offline'")
        const result = await refresh(operator, { source: 'offline', now, load: async () => ({ bytes }) })
        await db.query("update bid.source_records set source='canadabuys'")
        await db.query(
          "update bid.sources set last_success=$1,source_modified=$1 where id='canadabuys'",
          [now],
        )
        return result
      }
      const initial = '2030-01-15T15:00:00',
        later = '2030-01-19T15:00:00'
      await publish(initial)
      const id = (await db.query('select id from bid.listings')).rows[0].id
      await db.query('insert into team.profiles(org) values($1)', [org])
      await db.query("insert into team.members values($1,$2,$3,'Owner')", [org, person, email])
      await db.query('insert into team.bids(org,notice) values($1,$2)', [org, id])
      await db.query(
        `insert into team.preferences(org,person,enabled,cadence,zone,delivery,quiet_from,quiet_to,reminders) values($1,$2,true,'Instant','America/Toronto','08:00','21:00','07:00',true)`,
        [org, person],
      )
      await db.query(
        `insert into team.searches(org,person,filters) values($1,$2,'{"q":"janitorial"}'),($1,$2,'{"trade":"Commercial cleaning","place":"Ottawa"}')`,
        [org, person],
      )
      for (let i = 0; i < 2; i++) {
        assert.equal((await publish(initial)).unchanged, 1)
        await enqueue(worker, now)
      }
      const count = async (where: string) =>
        (await db.query('select * from team.outbox where ' + where)).rowCount
      assert.equal(await count("event='New match'"), 1)
      assert.equal(await count("event like 'Reminder%'"), 9)
      await db.query("update bid.sources set last_error='test' where id='canadabuys'")
      await deliver(worker, now)
      assert.equal(await count('attempts>0'), 0)
      await db.query('update bid.sources set last_error=null')
      await deliver(worker, now, async () => {
        throw Error('Simulated outage')
      })
      assert.equal(await count("attempts=1 and state='pending'"), 1)
      now.setMinutes(now.getMinutes() + 2)
      await deliver(worker, now)
      assert.equal(await count("state='captured'"), 1)
      // Simulate a crash after Mailpit accepted the message but before the acknowledgement committed.
      await db.query(
        "update team.outbox set state='pending',due=$1,sent=null,receipt=null where event='New match'",
        [now],
      )
      await deliver(worker, now)
      assert.equal(await count("state='captured' and attempts=3"), 1)
      const guest = randomUUID()
      const digestAddress = 'digest-' + name.slice(-9) + '@example.test'
      await db.query("insert into team.members values($1,$2,$3,'Viewer')", [org, guest, digestAddress])
      await db.query(
        "insert into team.preferences(org,person,enabled,cadence,zone,delivery,quiet_from,quiet_to,reminders) values($1,$2,true,'Daily','America/Toronto','10:05','21:00','07:00',false)",
        [org, guest],
      )
      await db.query("insert into team.searches(org,person,filters) values($1,$2,'{}')", [org, guest])
      await enqueue(worker, now)
      await deliver(worker, now)
      assert.equal(await count("event='New match' and state='pending'"), 1)
      now.setMinutes(now.getMinutes() + 3)
      await deliver(worker, now)
      const mail = 'http://127.0.0.1:8025/api/v1'
      const daily = (await (await fetch(mail + '/messages?limit=200')).json()).messages.filter(
        (m: { To: { Address: string }[] }) => m.To[0].Address === digestAddress,
      )
      assert.equal(daily.length, 1)
      assert.match(daily[0].Subject, /Daily digest/)
      const digestBody = (await (await fetch(mail + '/message/' + daily[0].ID)).json()).Text.split(
        'Manage alerts',
      )[0].trim()
      assert.match(digestBody, /New match/)
      assert.ok(digestBody.indexOf('Mandatory site visit') < digestBody.indexOf('Closing'))
      await db.query('delete from team.members where person=$1', [guest])
      await publish(later)
      await enqueue(worker, now)
      await deliver(worker, now)
      assert.equal(await count("state='captured'"), 2)
      await publish(later, 'Cancelled')
      await enqueue(worker, now)
      await deliver(worker, now)
      await enqueue(worker, now)
      await deliver(worker, now)
      assert.equal(await count("state='captured'"), 3)
      assert.equal(await count("state='pending'"), 0)
      assert.equal((await db.query('select from team.bids')).rowCount, 1)
      assert.equal((await db.query('select from bid.public_history')).rowCount, 3)
      const inbox = (await (await fetch(mail + '/messages?limit=200')).json()).messages
      const texts: string[] = []
      for (const m of inbox.filter((m: { To: { Address: string }[] }) => m.To[0].Address === email)) {
        const captured = await (await fetch(mail + '/message/' + m.ID)).json()
        texts.push(captured.Text.split('Manage alerts')[0].trim())
      }
      assert.equal(texts.length, 3)
      assert.equal(texts.filter((t) => t.startsWith('New match')).length, 1)
      assert.ok(
        texts.some(
          (t) =>
            t.startsWith('Deadline changed') &&
            t.includes('Previous close') &&
            t.includes('Revised close'),
        ),
      )
      assert.ok(texts.some((t) => t.startsWith('Cancelled')))
      assert.ok(texts.every((t) => !t.startsWith('Reminder')))
      await writeFile('.audit/captured.json', JSON.stringify(texts))
      const browser = await chromium.launch({ channel: 'chrome' })
      try {
        const page = await browser.newPage({ viewport: { width: 880, height: 555 } })
        await page.setContent(`<style>body{background:#f4f7f9;color:#152e43;font:16px "Segoe UI";margin:32px}article{background:white;border:1px solid #cddae3;border-radius:14px;overflow:hidden}header{background:#123049;color:white;padding:20px 26px}strong{float:right;color:#8ce6dc}h2{font-size:21px;margin:22px 26px 6px}small{margin:0 26px;color:#476077}pre{border-top:1px solid #d7e3e9;padding:20px 26px 8px;font:15px/1.75 Consolas;white-space:pre-wrap}</style>
 <article><header><strong>FICTIONAL NOTICE</strong>Mailpit &nbsp; / &nbsp; Local capture</header><h2></h2><small>From BidScout &lt;alerts@bidscout.test&gt; &nbsp; · &nbsp; Plain text, private footer omitted</small><pre></pre></article>`)
        const body = texts.find((t) => t.startsWith('Deadline changed'))!
        await page
          .locator('h2')
          .evaluate((el, v) => (el.textContent = v), 'BidScout · ' + body.split(/\r?\n/)[0])
        await page.locator('pre').evaluate((el, v) => (el.textContent = v), body)
        await page.screenshot({ path: '.audit/email.png', fullPage: true })
        await page.locator('h2').evaluate((el, v) => (el.textContent = v), String(daily[0].Subject))
        await page.locator('pre').evaluate((el, v) => (el.textContent = v), String(digestBody))
        await page.screenshot({ path: '.audit/digest.png', fullPage: true })
      } finally {
        await browser.close()
      }
      const queue = async (event: string) =>
        db.query(
          'insert into team.outbox(org,person,notice,revision,event,reason) values($1,$2,$3,3,$4,$4)',
          [org, person, id, event],
        )
      await queue('test pause')
      await db.query('select team.opt_out(token) from team.preferences')
      assert.equal(await count("state='pending'"), 0)
      await db.query('update team.preferences set enabled=true')
      await queue('test removal')
      await db.query('delete from team.members')
      await deliver(worker, now, async () => {
        assert.fail('Revoked recipient')
      })
      assert.equal(await count('true'), 0)
      // Independent reminder/bounce check after the original recipient was revoked.
      await publish(later)
      await db.query("insert into team.members values($1,$2,$3,'Owner')", [org, guest, digestAddress])
      await db.query(
        "insert into team.preferences(org,person,enabled,cadence,zone,delivery,quiet_from,quiet_to,reminders) values($1,$2,true,'Instant','America/Toronto','08:00','21:00','07:00',true)",
        [org, guest],
      )
      await enqueue(worker, now)
      const first = new Date('2030-01-03T14:00:00Z')
      await db.query("update bid.sources set last_success=$1,source_modified=$1 where id='canadabuys'", [
        first,
      ])
      const reminders: string[] = []
      await deliver(worker, first, async (m) => {
        reminders.push(m.text)
        throw Error('Permanent bounce')
      })
      assert.equal(reminders.length, 1)
      assert.ok(reminders[0].includes('Mandatory site visit · 7 days'))
      assert.equal(await count("state='failed'"), 1)
      assert.equal(await count("state='pending'"), 0)
      assert.equal((await db.query('select from team.preferences where bounced')).rowCount, 1)
    } finally {
      await worker.end()
      await db.end()
      await operator.end()
    }
  } finally {
    await root.query('drop database ' + name)
    await root.end()
  }
})
