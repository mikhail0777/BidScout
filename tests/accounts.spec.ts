import AxeBuilder from '@axe-core/playwright'
import { test, expect, type Page } from '@playwright/test'
import { randomBytes } from 'node:crypto'
import { connect } from '../worker/db.ts'
import { Client } from 'pg'
import { readFileSync } from 'node:fs'
const host = 'http://127.0.0.1:3000'
const mail = 'http://127.0.0.1:8025/api/v1'
const password = () => randomBytes(16).toString('hex')
const email = () => 'crew-' + randomBytes(6).toString('hex') + '@example.test'
const shot = async (p: Page, name: string) =>
  p.screenshot({ path: '.audit/' + name + '.png', fullPage: true })
async function link(address: string, subject: string) {
  const messages = (await (await fetch(mail + '/messages?limit=200')).json()).messages
  const item = messages.find(
    (m: { To: { Address: string }[]; Subject: string }) =>
      m.To[0].Address === address && m.Subject.toLowerCase().includes(subject),
  )
  if (!item) throw Error('No captured ' + subject)
  const text = (await (await fetch(mail + '/message/' + item.ID)).json()).Text
  const href = String(text).match(/http:\/\/127\.0\.0\.1:3000\/(confirm|join)\?[^\s)]+/)?.[0]
  if (!href) throw Error('Missing local link')
  return href
}
async function submit(p: Page, label: string) {
  await Promise.all([p.waitForNavigation(), p.getByRole('button', { name: label, exact: true }).click()])
}
async function sign(p: Page, address: string, pass: string, signup = false) {
  await p.locator('[name=email]:visible').fill(address)
  await p.locator('[name=password]:visible').fill(pass)
  await submit(p, signup ? 'Create account' : 'Sign in')
  if (signup) {
    await expect(p.getByRole('status')).toContainText('Mailpit')
    await p.goto(await link(address, 'confirm'))
    await submit(p, 'Verify and continue')
  }
}
async function basics(p: Page) {
  await p.locator('select[name=trade]:visible').selectOption('Commercial cleaning')
  await p.getByRole('combobox', { name: 'Service area', exact: true }).fill('Ottawa')
  await submit(p, 'Save and continue')
  await expect(p.getByText('Ottawa · 50 km').filter({ visible: true })).toBeVisible()
  await p.reload()
  await expect(p.getByText('Ottawa · 50 km').filter({ visible: true })).toBeVisible()
  await shot(p, 'preview-' + p.viewportSize()!.width)
  await p.getByText('Finish', { exact: true }).filter({ visible: true }).click()
  await expect(p.getByText('Business details').filter({ visible: true })).toBeVisible()
  const url = await p.getByText('Export data').filter({ visible: true }).getAttribute('href')
  return new URL(url!, host).searchParams.get('org')!
}
const post = (p: Page, form: Record<string, string>) =>
  p.request.post('/account', { headers: { origin: host }, form, maxRedirects: 0 })
test('verified accounts, Ottawa preview, tenant boundaries, membership lifecycle and recovery', async ({
  page: a,
  browser,
}) => {
  test.setTimeout(210000)
  a.setDefaultTimeout(5000)
  const b = await browser.newPage({ baseURL: host })
  b.setDefaultTimeout(5000)

  const one = email(),
    two = email(),
    pass = password(),
    other = password()
  const admin = await connect('postgres', true)
  const tenants: string[] = []
  try {
    const original = '/discover?place=Ottawa&trade=Security'
    await a.goto(original)
    await a.getByText('Sign in', { exact: true }).filter({ visible: true }).click()
    await a.getByText('Create an account').filter({ visible: true }).click()
    await sign(a, one, pass, true)
    await expect(a).toHaveURL(host + original)
    await a.getByText('Account', { exact: true }).filter({ visible: true }).click()
    for (const width of [360, 390, 768, 1440]) {
      await a.setViewportSize({ width, height: 844 })
      await expect(a.getByRole('heading', { name: 'Where do you work?' })).toBeVisible()
      expect(await a.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width)
      await a.evaluate(() => document.fonts.ready)
      await shot(a, 'onboarding-' + width)
      const report = await new AxeBuilder({ page: a })
        .withTags(['wcag2a', 'wcag2aa', 'wcag21aa'])
        .analyze()
      expect(report.violations.map((v) => v.id)).toEqual([])
    }
    await a.setViewportSize({ width: 390, height: 844 })
    const org = await basics(a)
    tenants.push(org)
    await a.reload()
    await expect(
      a.getByText('Commercial cleaning', { exact: true }).filter({ visible: true }),
    ).toBeVisible()
    await a.setViewportSize({ width: 1440, height: 900 })
    await a.getByLabel('Business name').filter({ visible: true }).fill('Fictional Spruce')
    await a
      .getByLabel('Qualifications', { exact: true })
      .filter({ visible: true })
      .fill('Sample certificate')
    await submit(a, 'Save profile')
    await expect(a.getByLabel('Business name').filter({ visible: true })).toHaveValue('Fictional Spruce')
    await a.locator('input[type=file]:visible').setInputFiles({
      name: 'proof.txt',
      mimeType: 'text/plain',
      buffer: Buffer.from('synthetic evidence'),
    })
    await submit(a, 'Upload privately')
    const url = await a.getByText('Download note 1').filter({ visible: true }).getAttribute('href')
    expect(await (await a.request.get(url!)).text()).toBe('synthetic evidence')
    await b.goto('/signup')
    await sign(b, two, other, true)
    const second = await basics(b)
    await b.goto('/onboarding')
    await b.getByRole('radio', { name: 'Post work' }).check()
    await submit(b, 'Save and continue')
    await expect(b.getByText('Posting profile saved').filter({ visible: true })).toBeVisible()
    tenants.push(second)
    await b.goto('/app/today')
    await expect(b.getByText(/Choose Find work/).filter({ visible: true })).toBeVisible()
    await a.goto('/app/today')
    await expect(a.getByRole('heading', { name: 'Today' })).toBeVisible()
    await shot(a, 'today-cleaning')
    await a.goto('/onboarding')
    await a.locator('select[name=trade]:visible').selectOption('Security')
    await submit(a, 'Save and continue')
    const snapshot = async () =>
      (await admin.query('select notice,revision,result from team.scores where org=$1', [org])).rows
    expect(await snapshot()).toHaveLength(0)
    await a.goto('/app/today')
    const card = a.locator('article:visible').filter({ hasText: 'cb-93-52772025' })
    await expect(card).toContainText('65% coverage')
    await expect(card).toContainText('Limited information')
    await expect(card).toContainText('100 fit')
    for (const width of [1440, 768, 390, 360]) {
      await a.setViewportSize({ width, height: 844 })
      expect(await a.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width)
      await a
        .locator('.td-card:visible')
        .first()
        .evaluate((el) => el.scrollIntoView({ block: 'start' }))
      await a.screenshot({ path: '.audit/today-' + width + '.png' })
      const report = await new AxeBuilder({ page: a })
        .withTags(['wcag2a', 'wcag2aa', 'wcag21aa'])
        .analyze()
      expect(report.violations.map((v) => v.id)).toEqual([])
    }
    const saved = (await snapshot()).find((s) => s.result.coverage === 65)
    expect(saved.result.parts.trade).toBe(1)
    await card.locator('select').selectOption('Wrong location')
    await card.getByRole('button', { name: 'Dismiss' }).click()
    await expect(a.getByRole('status')).toContainText('Wrong location')
    await expect(card).toHaveCount(0)
    expect(
      (
        await b.request.post('/feedback', {
          headers: { origin: host },
          form: { org, id: saved.notice, revision: String(saved.revision), reason: 'Wrong trade' },
          maxRedirects: 0,
        })
      ).status(),
    ).toBe(403)
    await a.reload()
    await a.getByRole('status').getByText('Undo').filter({ visible: true }).click()
    await expect(card).toBeVisible()
    await a.setViewportSize({ width: 1440, height: 900 })
    await card.getByRole('button', { name: 'Save bid' }).click()
    await expect(a.getByRole('heading', { name: /Security Guard/ })).toBeVisible()
    const bidURL = a.url()
    const item = new URL(bidURL).searchParams.get('id')!
    const move = (form: Record<string, string>) =>
      a.request.post('/tracking', {
        headers: { origin: host },
        form: { action: 'move', org, id: item, ...form },
        maxRedirects: 0,
      })
    expect((await move({ stage: 'Submitted' })).headers().location).toContain('confirm=1')
    await a.locator('select[name=stage]:visible').selectOption('Preparing')
    await submit(a, 'Update progress')
    await a.locator('[name=assigned]:visible').selectOption({ index: 1 })
    await submit(a, 'Assign')
    await a.getByLabel('Task name').filter({ visible: true }).fill('Review mandatory forms')
    await a.locator('[name=due]:visible').fill('2027-01-07T09:00')
    await submit(a, 'Add task')
    await a
      .getByLabel('Team note')
      .filter({ visible: true })
      .fill('Confirm staffing before the site walk.')
    await submit(a, 'Add note')
    await expect(a.locator('.bm-note').first()).toContainText('Confirm staffing')
    for (const width of [1440, 768, 390, 360]) {
      await a.setViewportSize({ width, height: 940 })
      expect(await a.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width)
      await a.evaluate(() => window.scrollTo(0, 0))
      await a.screenshot({ path: '.audit/bid-' + width + '.png', fullPage: width >= 768 })
      const report = await new AxeBuilder({ page: a })
        .withTags(['wcag2a', 'wcag2aa', 'wcag21aa'])
        .analyze()
      expect(report.violations.map((v) => v.id)).toEqual([])
    }
    await a.setViewportSize({ width: 1440, height: 960 })
    await a.goto('/app/bids')
    await expect(a.locator('.bm-page article:visible')).toHaveCount(1)
    await shot(a, 'bid-list')
    await a.goto('/app/bids?view=board')
    await expect(a.locator('.bm-board article:visible')).toHaveCount(1)
    await shot(a, 'bid-board')
    await a.getByRole('combobox', { name: 'Jump to stage' }).selectOption('Passed')
    await expect(a.locator('#column-Passed:visible')).toBeInViewport()
    await a.getByRole('combobox', { name: 'Jump to stage' }).selectOption('Preparing')
    await a.getByText('Move bid', { exact: true }).filter({ visible: true }).click()
    await a.locator('.bm-board select:visible').selectOption('Reviewing')
    await submit(a, 'Update progress')
    await expect(a.locator('#column-Reviewing article:visible')).toHaveCount(1)
    await a.goto('/app/today')
    await expect(a.getByText(/Review mandatory forms/).filter({ visible: true })).toBeVisible()
    for (const format of ['ics', 'csv']) {
      const link = '/tracking?format=' + format + '&org=' + org
      expect(await (await a.request.get(link)).text()).toContain('Security Guard')
      expect((await b.request.get(link)).status()).toBe(403)
    }
    await a.goto(original)
    await submit(a, 'Save search')
    await expect(a.getByText(/Location · Ottawa/).filter({ visible: true })).toBeVisible()
    await a.locator('input[name=enabled]:visible').check()
    await submit(a, 'Save preferences')
    await expect(a.locator('.bm-pill:visible')).toContainText('Daily')
    await shot(a, 'alerts')
    const token = (await admin.query('select token from team.preferences where org=$1', [org])).rows[0]
      .token
    const unsubscribe = await b.request.post('/tracking?code=' + token, {
      form: { 'List-Unsubscribe': 'One-Click' },
      maxRedirects: 0,
    })
    expect(unsubscribe.status()).toBe(303)
    await a.reload()
    await expect(a.locator('.bm-pill:visible')).toContainText('Off')
    await a.locator('input[name=enabled]:visible').check()
    await submit(a, 'Save preferences')
    await submit(a, 'Pause and unsubscribe')
    await submit(a, 'Sign out')
    await a.goto('/login')
    await sign(a, one, pass)
    await a.goto(bidURL)
    await expect(
      a.getByText('Confirm staffing before the site walk.').filter({ visible: true }),
    ).toBeVisible()
    await a.locator('[name=stage]:visible').selectOption('Submitted')
    await a.locator('[name=submitted]:visible').fill('2026-12-29')
    await a.locator('input[name=confirm]:visible').check()
    await submit(a, 'Update progress')
    await expect(a.getByText(/Manually reported submission/).filter({ visible: true })).toBeVisible()
    await a.goto('/onboarding')
    await a.locator('select[name=trade]:visible').selectOption('Commercial cleaning')
    await submit(a, 'Save and continue')
    expect(await snapshot()).toHaveLength(0)
    const invite = async () => {
      await a.goto('/app/team')
      await a.getByRole('textbox', { name: 'Email address' }).fill(two)
      await a.locator('form:has([value=invite]) select:visible').selectOption('Manager')
      await submit(a, 'Send invitation')
      await expect(a.getByText(/Pending/).filter({ visible: true })).toBeVisible()
      return link(two, 'join')
    }
    const expired = await invite()
    const info = await (await a.request.get('/account?org=' + org)).json()
    await b.goto('/app/settings?org=' + org)
    await expect(b.getByLabel('Qualifications', { exact: true }).filter({ visible: true })).toHaveValue(
      '',
    )
    await expect(b.getByText('Fictional Spruce')).toHaveCount(0)
    await expect(b.getByText('Download note 1')).toHaveCount(0)
    await b.goto('/app/team?org=' + org)
    await expect(b.getByText('Pending', { exact: false })).toHaveCount(0)
    for (const [p, target] of [
      [a, second],
      [b, org],
    ] as const) {
      expect((await p.request.get('/account?org=' + target)).status()).toBe(403)
      for (const action of ['profile', 'basics', 'removeFile', 'role', 'switch', 'cancel']) {
        expect(
          (
            await post(p, {
              action,
              org: target,
              mode: 'Post work',
              name: 'Invalid',
              qualification: 'Invalid',
              id: action === 'cancel' ? info.invites[0].id : info.files[0].id,
            })
          ).status(),
        ).toBe(403)
      }
    }
    expect((await b.request.get(url!)).status()).toBe(403)
    const sid = JSON.parse(
      Buffer.from(
        (await b.context().cookies()).find((c) => c.name === 'bid_token')!.value.split('.')[1],
        'base64url',
      ).toString(),
    ).session_id
    const db = new Client({
      host: '127.0.0.1',
      port: 55439,
      user: 'bid_app',
      database: 'postgres',
      password: readFileSync('.local/bid_app', 'utf8').trim(),
    })
    await db.connect()
    try {
      await db.query("select set_config('bid.session',$1,false)", [sid])
      for (const table of [
        'members',
        'profiles',
        'credentials',
        'invites',
        'files',
        'bids',
        'activities',
        'tasks',
        'searches',
        'preferences',
        'consent',
        'outbox',
      ]) {
        expect((await db.query('select org from team.' + table + ' where org=$1', [org])).rowCount).toBe(
          0,
        )
      }
      for (const table of ['profiles', 'credentials', 'invites', 'files'])
        expect((await db.query('delete from team.' + table + ' where org=$1', [org])).rowCount).toBe(0)
      await expect(db.query('select id from auth.sessions')).rejects.toThrow()
    } finally {
      await db.end()
    }
    await admin.query("update team.invites set expires=now()-interval '1 day' where org=$1", [org])
    await b.goto(expired)
    await submit(b, 'Accept invitation')
    await expect(b.locator('.ac-error:visible')).toContainText('expired')
    const valid = await invite()
    await b.goto(valid)
    await submit(b, 'Accept invitation')
    await expect(b.getByText(/Your role is Manager/).filter({ visible: true })).toBeVisible()
    expect((await b.request.get(url!)).status()).toBe(200)
    await a.reload()
    const row = a.locator('form:visible').filter({ hasText: two })
    await row.locator('select').selectOption('Viewer')
    await row.getByText('Apply').filter({ visible: true }).click()
    await expect(a.getByRole('status')).toContainText('saved')
    expect((await b.request.get(url!)).status()).toBe(403)
    expect((await post(b, { action: 'profile', org, qualification: 'Invalid' })).status()).toBe(403)
    await row.locator('select').selectOption('Remove')
    await row.getByText('Apply').filter({ visible: true }).click()
    await expect(row).toHaveCount(0)
    expect((await b.request.get('/account?org=' + org)).status()).toBe(403)
    await b.reload()
    await expect(b.getByText('Fictional Spruce')).toHaveCount(0)
    await a.locator('select[name=role]:visible').first().selectOption('Viewer')
    await submit(a, 'Apply')
    await expect(a.locator('.ac-error:visible')).toContainText('ownership')
    await submit(a, 'Sign out')
    expect((await a.request.get('/account?org=' + org)).status()).toBe(403)
    await a.goto('/reset')
    await a.locator('[name=email]:visible').fill(one)
    await submit(a, 'Send reset link')
    const recovery = await link(one, 'reset')
    const fresh = password()
    await a.goto(recovery)
    await a.locator('[name=password]:visible').fill(fresh)
    await submit(a, 'Update password')
    await expect(a.getByRole('status')).toContainText('updated')
    await a.goto(recovery)
    await a.locator('[name=password]:visible').fill(password())
    await submit(a, 'Update password')
    await expect(a.locator('.ac-error:visible')).toContainText('expired')
    const listing = (await admin.query("select id from bid.listings where state='Open' limit 1")).rows[0]
      .id
    await a.goto('/opportunities/' + listing)
    await a.getByText('Sign in', { exact: true }).filter({ visible: true }).click()
    await sign(a, one, fresh)
    await expect(a).toHaveURL(host + '/opportunities/' + listing)
    await a.goto('/onboarding')
    await expect(a.getByRole('combobox', { name: 'Service area', exact: true })).toHaveValue('Ottawa')
    await a.goto('/app/settings')
    await a.locator('summary:visible').click()
    await a.locator('[name=confirm]:visible').fill('DELETE')
    await a.locator('[name=password]:visible').fill(fresh)
    await submit(a, 'Delete my account')
    await expect(a.locator('.ac-error:visible')).toContainText('ownership')
    for (const action of ['close', 'erase']) {
      const response = await post(a, { action, org, confirm: 'DELETE', password: fresh })
      expect(response.headers().location).toContain(action === 'close' ? '/onboarding' : '/discover')
    }
    expect((await admin.query('select from auth.users where email=$1', [one])).rowCount).toBe(0)
    expect((await admin.query('select from team.profiles where org=$1', [org])).rowCount).toBe(0)
  } finally {
    await b.close()
    await admin.query(
      'delete from team.profiles where org=any($1::uuid[]) or org in (select org from team.members where email=any($2) and access=$3)',
      [tenants, [one, two], 'Owner'],
    )
    await admin.query('delete from auth.users where email=any($1)', [[one, two]])
    await admin.end()
  }
})
