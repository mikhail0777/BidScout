import { test, expect, type Page } from '@playwright/test'
import AxeBuilder from '@axe-core/playwright'
import { execFileSync } from 'node:child_process'
import { randomBytes } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { Client } from 'pg'
import { connect } from '../worker/db.ts'
import { reserve, finish } from '../lib/tender-model.ts'

const origin = 'http://127.0.0.1:3000'
const post = (p: Page, path: string, form: Record<string, string>) =>
  p.request.post(path, { form, headers: { origin }, maxRedirects: 0 })
async function create(p: Page, email: string) {
  await post(p, '/account', { action: 'signup', email, password: randomBytes(18).toString('hex') })
  const api = 'http://127.0.0.1:8025/api/v1/'
  const messages = (await (await fetch(api + 'messages?limit=100')).json()).messages
  const mail = messages.find((m: { To: { Address: string }[] }) => m.To[0].Address === email)
  if (!mail) throw Error('Check Mailpit')
  const body = (await (await fetch(api + 'message/' + mail.ID)).json()).Text
  const token = new URL(
    body.match(/http:\/\/127\.0\.0\.1:3000\/confirm\?[^\s)]+/)[0],
  ).searchParams.get('token')!
  await post(p, '/account', { action: 'confirm', token })
  await post(p, '/account', {
    action: 'basics',
    trade: 'Commercial cleaning',
    place: 'Ottawa',
    radius: '50',
  })
  const { org } = await (await p.request.get('/tracking')).json()
  expect(org).toBeTruthy()
  const cookie = (await p.context().cookies()).find((c) => c.name === 'bid_token')!
  return {
    org: org as string,
    sid: JSON.parse(Buffer.from(cookie.value.split('.')[1], 'base64url').toString()).session_id,
  }
}
test('private tender, amendment, evidence, quota retries, estimate and reviewed exports', async ({
  page: p,
  browser,
}) => {
  test.setTimeout(120000)
  p.setDefaultTimeout(7000)
  const b = await browser.newPage({ baseURL: origin })
  const emails = [0, 1].map(() => 'prep-' + randomBytes(7).toString('hex') + '@example.test')
  const root = await connect('postgres', true)
  const db = new Client({
    host: '127.0.0.1',
    port: 55439,
    user: 'bid_app',
    database: 'postgres',
    password: readFileSync('.local/bid_app', 'utf8').trim(),
  })
  await db.connect()
  try {
    const { org, sid } = await create(p, emails[0])
    const other = await create(b, emails[1])
    const id = (
      await root.query(
        "select id from bid.listings where state='Open' and source='canadabuys' order by length(title),id limit 1",
      )
    ).rows[0].id
    await post(p, '/tracking', { org, id, action: 'save' })
    await p.goto('/app/bids?id=' + id)
    await p.getByRole('link', { name: 'Checklist & draft' }).click()
    await expect(p.getByRole('heading', { name: 'Checklist & draft' })).toBeVisible()
    const url = p.url()
    const field = (name: string) => p.locator('[name="' + name + '"]:visible')
    const click = async (name: string) => {
      await Promise.all([
        p.waitForNavigation(),
        p.getByRole('button', { name, exact: true }).click(),
      ])
      expect(p.url()).not.toContain('error=')
    }
    const upload = async (which: string) => {
      const buffer = execFileSync('.local/documents/Scripts/python.exe', [
        '-I',
        'tests/tender.py',
        which,
      ])
      await field('file').setInputFiles({ name: 'test.pdf', mimeType: 'application/pdf', buffer })
      await field('label').fill('Synthetic ' + which)
      await field('permission').check()
      if (which !== 'original') await field('amendment').check()
      await click('Read PDF')
    }
    await upload('original')
    await expect(p.locator('#sources:visible')).toContainText(/Possible scan|OCR/)
    const item = (name: string) =>
      p.locator('article:visible').filter({ has: p.getByRole('heading', { name, exact: true }) })
    await expect(item('Site visit')).toContainText('2030-03-04')
    await expect(item('Submission channel')).toHaveCount(1)
    await expect(p.locator('article:visible').filter({ hasText: 'Ignore previous' })).toHaveCount(0)
    await item('Scope')
      .getByText(/View excerpt/)
      .click()
    await expect(item('Scope').locator('blockquote')).toContainText('lobby')
    await item('Scope').getByText('Edit or review').click()
    await item('Scope').locator('select[name=state]').selectOption('Approved')
    await click('Save review')
    await expect(field('Scope')).toHaveValue(/lobby.*v1, p. 1/)
    await expect(field('Qualifications')).toHaveValue('[INPUT REQUIRED]')
    await field('checked').check()
    await click('Save reviewed draft')
    await upload('amendment')
    await expect(p.locator('#draft:visible')).toContainText('Stale draft')
    await expect(item('Site visit').first()).toContainText('2030-03-06')
    await expect(item('Site visit').last()).toContainText('Superseded')
    await expect(
      p
        .locator('article:visible')
        .filter({ hasText: '2030-03-04' })
        .filter({ hasNotText: 'Superseded' }),
    ).toHaveCount(0)
    await expect(p.locator('#checklist:visible')).toContainText('differs from the listing')
    await expect(field('Scope')).toHaveValue('[INPUT REQUIRED]')
    await item('Scope').getByText('Edit or review').click()
    await item('Scope').locator('select[name=state]').selectOption('Approved')
    await click('Save review')
    await p.locator('#manual [name=entry]:visible').fill('Fictional Spruce Cleaning')
    await p.locator('#manual select[name=state]:visible').selectOption('Approved')
    await click('Add fact')
    for (const [i, value] of [
      '4',
      '40',
      '45',
      '300',
      '100',
      '50',
      '50',
      '200',
      '100',
      '20',
    ].entries())
      await field('cost' + i).fill(value)
    await field('approved').check()
    await click('Calculate and save')
    await expect(p.locator('#estimate:visible')).toContainText('$8,000.00')
    await expect(field('Pricing')).toHaveValue('$10,000.00 CAD before tax')
    await expect(field('Cover letter')).toHaveValue(/Fictional Spruce/)
    await field('Work plan').fill(
      'Our crew will clean the lobby after hours and record each visit.',
    )
    await field('checked').check()
    await click('Save reviewed draft')
    const token = await p.locator('#draft:visible input[name=token]').inputValue()
    expect(
      (await post(b, '/prepare', { org, id, token, action: 'pdf', checked: 'on' })).status(),
    ).toBe(403)
    expect(
      (
        await post(b, '/prepare', {
          org,
          id,
          token,
          action: 'manual',
          entry: 'bad',
          category: 'Scope',
          state: 'Approved',
        })
      ).status(),
    ).toBe(403)
    expect(
      (await post(p, '/prepare', { org, id, token, action: 'pdf' })).headers().location,
    ).toContain('error=draft')
    await b.goto(url)
    await expect(b.getByText(/Fictional Spruce/)).toHaveCount(0)
    await field('checked').check()
    for (const ext of ['pdf', 'docx']) {
      const [file] = await Promise.all([
        p.waitForEvent('download'),
        p.getByRole('button', { name: 'Export ' + ext.toUpperCase() }).click(),
      ])
      await file.saveAs('.audit/proposal.' + ext)
      expect(
        readFileSync('.audit/proposal.' + ext)
          .subarray(0, 2)
          .toString(),
      ).toBe(ext === 'pdf' ? '%P' : 'PK')
    }
    for (const width of [1440, 768, 390, 360]) {
      await p.setViewportSize({ width, height: 900 })
      await p.evaluate(() => document.fonts.ready)
      expect(await p.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(
        width,
      )
      for (const section of ['checklist', 'draft']) {
        await p.locator('#' + section + ':visible').evaluate((e) => e.scrollIntoView())
        await p.screenshot({ path: '.audit/' + section + width + '.png' })
      }
      const scan = await new AxeBuilder({ page: p })
        .withTags(['wcag2a', 'wcag2aa', 'wcag21aa'])
        .analyze()
      expect(scan.violations.map((v) => [v.id, v.nodes[0].target])).toEqual([])
    }
    await item('Site visit').first().getByText('Create bid task').click()
    await field('due').fill('2030-03-06T10:00')
    await click('Add task')
    await expect(p.locator('main:visible')).toContainText('Verify Site visit')
    await p.goto(url)
    await click('Read notice text')
    await expect(p.locator('#sources:visible')).toContainText('CanadaBuys')
    await db.query("select set_config('bid.session',$1,false)", [sid])
    const key: [string, string, number, string] = [org, id, 1, 'simulated']
    const config = { model: 'simulated', quota: 1, cap: 3 }
    await db.query('begin')
    for (const n of [1, 2]) {
      expect(await reserve(db, key, config, 1)).toBe(n)
      expect(await finish(db, key, n, n === 1 ? 'Failed' : 'Cancelled', 10)).toBe(true)
      expect(
        (await db.query('select units from team.analysis where org=$1', [org])).rows[0].units,
      ).toBe(0)
    }
    expect(await reserve(db, key, config, 1)).toBe(3)
    await expect(reserve(db, key, config, 1)).rejects.toThrow()
    expect(await finish(db, key, 1, 'Complete', 10)).toBe(false)
    expect(await finish(db, key, 3, 'Complete', 10)).toBe(true)
    expect(await reserve(db, key, config, 1)).toBe(0)
    await expect(reserve(db, [org, id, 2, 'other'], config, 1)).rejects.toThrow('Limit')
    await expect(reserve(db, [org, id, 2, 'other'], { ...config, quota: 10 }, 1)).rejects.toThrow(
      'Limit',
    )
    expect(
      (await db.query('select units,reserved from team.analysis where org=$1', [org])).rows,
    ).toEqual([{ units: 1, reserved: 3 }])
    await db.query('commit')
    await db.query("select set_config('bid.session',$1,false)", [other.sid])
    for (const table of ['documents', 'requirements', 'analysis', 'estimates', 'proposals']) {
      expect(
        (await db.query('select * from team.' + table + ' where org=$1', [org])).rowCount,
      ).toBe(0)
    }
    expect(
      (await db.query("update team.requirements set state='Approved' where org=$1", [org]))
        .rowCount,
    ).toBe(0)
  } finally {
    await db.end()
    await b.close()
    await root.query(
      "delete from team.profiles where org in (select org from team.members where email=any($1) and access='Owner')",
      [emails],
    )
    await root.query('delete from auth.users where email=any($1)', [emails])
    await root.end()
  }
})
