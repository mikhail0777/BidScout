import { test, expect, type Page } from '@playwright/test'
import AxeBuilder from '@axe-core/playwright'
import { randomBytes } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { Client } from 'pg'
import sharp from 'sharp'
import { connect, migrate } from '../worker/db.ts'
import { template } from '../lib/job-input.ts'
const origin = 'http://127.0.0.1:3000'
const visible = (p: Page, selector: string) => p.locator(selector + ':visible')
const field = (p: Page, key: string) => visible(p, '[name=' + key + ']')
async function submit(p: Page, name: string) {
  await Promise.all([p.waitForNavigation(), p.getByRole('button', { name, exact: true }).click()])
}
const request = (p: Page, form: Record<string, string>, path = '/job-action') =>
  p.request.post(path, { headers: { origin }, form, maxRedirects: 0 })
const capture = async (p: Page, name: string, fullPage = false) => {
  await p.evaluate(() => document.fonts.ready)
  await p.screenshot({ path: '.audit/jobs-' + name + '.png', fullPage })
}
test('isolated verified poster, moderator, two contractors, partner import and access boundaries', async ({
  browser,
}) => {
  test.setTimeout(190000)
  const database = process.env.BIDSCOUT_JOB_TEST_DB!
  expect(database).toMatch(/^jobtest_[a-f0-9]{32}$/)
  const root = await connect('postgres', true)
  await root.query('create database ' + database)
  const db = await connect(database, true)
  const emails: string[] = [],
    pages: Page[] = []
  try {
    await migrate(db)
    // Mirror only generated test identities and current session IDs. No production data or token copies.
    await db.query(
      'create schema auth; create table auth.sessions(id uuid primary key,user_id uuid,not_after timestamptz); create table auth.users(id uuid primary key,email_confirmed_at timestamptz)',
    )
    const create = async () => {
      const p = await (await browser.newContext({ baseURL: origin })).newPage()
      p.setDefaultTimeout(8000)
      pages.push(p)
      const email = 'stage7-' + randomBytes(7).toString('hex') + '@example.test'
      emails.push(email)
      await request(
        p,
        { action: 'signup', email, password: randomBytes(18).toString('hex') },
        '/account',
      )
      const api = 'http://127.0.0.1:8025/api/v1/'
      const messages = (await (await fetch(api + 'messages?limit=100')).json()).messages
      const mail = messages.find((m: { To: { Address: string }[] }) => m.To[0].Address === email)
      if (!mail) throw Error('Check Mailpit')
      const body = (await (await fetch(api + 'message/' + mail.ID)).json()).Text
      const token = new URL(
        body.match(/http:\/\/127\.0\.0\.1:3000\/confirm\?[^\s)]+/)[0],
      ).searchParams.get('token')!
      await request(p, { action: 'confirm', token }, '/account')
      const cookie = (await p.context().cookies()).find((c) => c.name === 'bid_token')
      if (!cookie) throw Error('Verification failed')
      const { sub, session_id: sid } = JSON.parse(
        Buffer.from(cookie.value.split('.')[1], 'base64url').toString(),
      )
      await db.query('insert into auth.users values($1,now())', [sub])
      await db.query('insert into auth.sessions values($1,$2,null)', [sid, sub])
      return { p, id: sub, sid }
    }
    const owner = await create(),
      mod = await create(),
      one = await create(),
      two = await create()
    const { p } = owner,
      a = one.p,
      b = two.p,
      r = mod.p
    await db.query('insert into jobs.staff values($1)', [mod.id])
    await r.goto('/review')
    // Guard against publishing fixtures to any server using the normal database.
    await expect(r.getByRole('heading', { name: 'Review queue' })).toBeVisible()
    await p.goto('/post')
    const date = (n: number) => new Date(Date.now() + 86400000 * n).toISOString().slice(0, 10)
    const title = 'Demo · Community centre cleaning'
    for (const [key, value] of Object.entries({
      title,
      area: 'Ottawa',
      amount: '245',
      hours: '4',
      start: date(10),
      end: date(25),
      deadline: date(5) + 'T14:30',
      scope: 'Weekly cleaning of the lobby and shared rooms.',
      tools: 'Bring a floor scrubber',
      qualifications: 'Liability insurance',
    }))
      await field(p, key).fill(value)
    await field(p, 'role').selectOption('Business')
    await field(p, 'kind').selectOption('Commercial')
    await field(p, 'unit').selectOption('Per visit')
    await expect(p.locator('option[value=Hourly]')).toHaveCount(0)
    const bytes = await sharp({ create: { width: 45, height: 30, channels: 3, background: '#086451' } })
      .withExif({ IFD0: { Artist: 'fictional' } })
      .jpeg()
      .toBuffer()
    await field(p, 'photos').setInputFiles({ name: 'demo.jpg', mimeType: 'image/jpeg', buffer: bytes })
    for (const width of [1440, 768, 390, 360]) {
      await p.setViewportSize({ width, height: 900 })
      expect(await p.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width)
      await p.evaluate(() => window.scrollTo(0, 0))
      await capture(p, 'form-' + width, width >= 768)
      const scan = await new AxeBuilder({ page: p })
        .withTags(['wcag2a', 'wcag2aa', 'wcag21aa'])
        .analyze()
      expect(scan.violations.map((v) => v.id)).toEqual([])
    }
    await p.setViewportSize({ width: 1440, height: 960 })
    await field(p, 'scope').fill('Please visit 125 Jones Road, Ottawa')
    await p.getByRole('button', { name: 'Save and preview' }).click()
    await expect(p.getByRole('alert').filter({ hasText: 'Remove contact' })).toBeVisible()
    await field(p, 'scope').fill('Weekly cleaning of the lobby and shared rooms.')
    const preview = async () => {
      await p.getByRole('button', { name: 'Save and preview' }).click()
      await expect(p.getByRole('heading', { name: 'Listing preview' })).toBeVisible()
    }
    await preview()
    const id = new URL(p.url()).searchParams.get('id')!
    const detail = '/jobs?id=' + id
    const photo = '/job-action?id=' + id + '&photo=1'
    expect((await b.request.get(photo)).status()).toBe(403)
    await submit(p, 'Submit for review')
    const count = async () => (await db.query('select from jobs.public_posts')).rowCount
    expect(await count()).toBe(0)
    expect((await request(p, { action: 'approve', id, revision: '2', checked: 'on' })).status()).toBe(
      403,
    )
    const approve = async () => {
      await r.goto('/review')
      await field(r, 'checked').check()
      await submit(r, 'Approve and publish')
    }
    await approve()
    expect(await count()).toBe(1)
    const image = await b.request.get(photo)
    expect(image.status()).toBe(200)
    expect((await sharp(await image.body()).metadata()).exif).toBeUndefined()
    await request(
      a,
      { action: 'basics', trade: 'Commercial cleaning', place: 'Ottawa', radius: '50' },
      '/account',
    )
    await a.goto('/app/today')
    await expect(a.getByRole('link', { name: title })).toBeVisible()
    await a.goto('/jobs?kind=Commercial&trade=Commercial+cleaning&area=Ottawa')
    await expect(a.getByRole('heading', { name: title })).toBeVisible()
    await capture(a, 'search', true)
    await a.getByText('View job', { exact: true }).filter({ visible: true }).click()
    await expect(a.getByRole('heading', { name: 'Job overview' })).toBeVisible()
    for (const email of emails) expect(await a.content()).not.toContain(email)
    expect(await a.content()).not.toContain('125 Jones')
    await capture(a, 'detail', true)
    const interest = async (page: Page, content: string, link = detail) => {
      await page.goto(link)
      await field(page, 'basis').fill('CAD 235 per visit')
      await field(page, 'availability').fill('Weekdays')
      await field(page, 'content').first().fill(content)
      await submit(page, 'Express interest')
      return new URL(page.url()).searchParams.get('id')!
    }
    const first = await interest(a, 'First private proposal')
    const second = await interest(b, 'Second private proposal')
    expect(first).not.toBe(second)
    const send = (page: Page, key: string) =>
      request(page, { action: 'message', id: key, content: 'Private follow-up' })
    expect((await send(b, first)).status()).toBe(403)
    expect((await send(r, second)).status()).toBe(403)
    await b.goto('/inbox?id=' + first)
    expect(await b.content()).not.toContain('First private proposal')
    await p.goto('/inbox?id=' + first)
    await submit(p, 'Shortlist')
    await field(p, 'content').first().fill('Can you start on Monday?')
    await submit(p, 'Send reply')
    await a.reload()
    await expect(a.getByText('Can you start on Monday?').filter({ visible: true })).toBeVisible()
    expect(await a.content()).not.toContain('Second private proposal')
    await capture(a, 'inbox', true)
    await a.getByText('Edit interest', { exact: true }).filter({ visible: true }).click()
    await field(a, 'basis').fill('CAD 230 per visit')
    await submit(a, 'Update interest')
    expect(new URL(a.url()).searchParams.get('id')).toBe(first)
    expect((await db.query('select from jobs.interests')).rowCount).toBe(2)
    expect((await send(a, first)).status()).toBe(303)
    expect((await send(b, second)).status()).toBe(303)
    const client = new Client({
      host: '127.0.0.1',
      port: 55439,
      database,
      user: 'bid_app',
      password: readFileSync('.local/bid_app', 'utf8').trim(),
    })
    await client.connect()
    try {
      await client.query("select set_config('bid.session',$1,false)", [two.sid])
      for (const sql of [
        'select from jobs.interests where id=$1',
        'select from jobs.messages where thread=$1',
      ])
        expect((await client.query(sql, [first])).rowCount).toBe(0)
      expect((await client.query('select from jobs.posts')).rowCount).toBe(0)
      await expect(client.query("update jobs.posts set state='Open'")).rejects.toThrow()
    } finally {
      await client.end()
    }
    await p.goto('/inbox?id=' + second)
    await submit(p, 'Block participant')
    expect((await send(b, second)).status()).toBe(403)
    expect(
      (await request(p, { id: second, action: 'reportThread', content: 'Demo spam report' })).status(),
    ).toBe(303)
    await r.goto('/review')
    await submit(r, 'Suspend reported account')
    await b.goto('/post')
    await expect(b.getByRole('heading', { name: 'Account access suspended' })).toBeVisible()
    await submit(r, 'Reinstate')
    expect(
      (await db.query("select from jobs.audit where action in ('suspend','reinstate')")).rowCount,
    ).toBe(2)
    await p.goto('/post?id=' + id)
    await field(p, 'title').fill(title + ' revised')
    await preview()
    expect(await count()).toBe(0)
    expect((await a.request.get(photo)).status()).toBe(403)
    await a.goto('/inbox?id=' + first)
    expect(await a.content()).not.toContain('cleaning revised')
    await submit(p, 'Submit for review')
    await approve()
    expect(await count()).toBe(1)
    await p.goto('/my-posts?id=' + id)
    await submit(p, 'Close job')
    expect(await count()).toBe(0)
    expect(
      (
        await request(r, {
          id,
          action: 'interest',
          basis: 'Fixed',
          availability: 'Now',
          content: 'New interest',
        })
      ).status(),
    ).toBe(403)
    expect((await send(a, first)).status()).toBe(403)
    const csv =
      template +
      'EAST-7,Business,Commercial,Landscaping,Demo lawn maintenance,Cut grass on the grounds every week,Ottawa,ON,235,Per visit,3,' +
      date(9) +
      ',' +
      date(25) +
      ',' +
      date(4) +
      'T10:00,,'
    const file = { name: 'partner.csv', mimeType: 'text/csv', buffer: Buffer.from(csv) }
    expect(
      (
        await a.request.post('/job-action', {
          headers: { origin },
          multipart: { action: 'import', csv: file },
          maxRedirects: 0,
        })
      ).status(),
    ).toBe(403)
    await db.query("insert into jobs.partners values($1,'demo permit',now()+interval '1 day')", [
      owner.id,
    ])
    await p.goto('/my-posts')
    await p.getByText('Partner CSV import', { exact: true }).filter({ visible: true }).click()
    await field(p, 'csv').setInputFiles(file)
    await submit(p, 'Validate and preview')
    expect(await count()).toBe(0)
    const partner = (await db.query("select * from jobs.posts where reference='EAST-7'")).rows[0]
    await p.goto('/my-posts?id=' + partner.id)
    await submit(p, 'Submit for review')
    await approve()
    expect(await count()).toBe(1)
    expect(
      (await db.query('select jobs.duplicate(null,$1,$2) as dup', [partner.body, 'OTHER'])).rows[0].dup,
    ).toBe(true)
    await db.query('update jobs.partners set expires=now()')
    expect(await count()).toBe(0)
    await db.query("update jobs.partners set expires=now()+interval '1 hour'")
    await p.goto('/my-posts?id=' + partner.id)
    await submit(p, 'Pause')
    expect(await count()).toBe(0)
    await p.goto('/post?id=' + partner.id)
    await preview()
    await submit(p, 'Submit for review')
    await approve()
    const third = await interest(a, 'Landscaping crew', '/jobs?id=' + partner.id)
    await p.goto('/inbox?id=' + third)
    await submit(p, 'Hire and mark filled')
    expect(await count()).toBe(0)
    expect(
      (await db.query('select status from jobs.interests where id=$1', [third])).rows[0].status,
    ).toBe('Hired')
    await db.query("update jobs.posts set deadline=now(),state='Open' where id=$1", [partner.id])
    expect(await count()).toBe(0)
  } finally {
    for (const p of pages) await p.context().close()
    await db.end()
    await root.query(
      "delete from team.profiles where org in (select org from team.members where email=any($1) and access='Owner')",
      [emails],
    )
    await root.query('delete from auth.users where email=any($1)', [emails])
    await root.query('drop database ' + database)
    await root.end()
  }
})
