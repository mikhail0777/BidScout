import { cookies } from 'next/headers'
import { readFileSync } from 'node:fs'
import { Pool, type PoolClient } from 'pg'
import { uuid } from './filters'

export const origin = 'http://127.0.0.1:3000'
export function destination(value: string | undefined) {
  if (
    !value ||
    value.length > 3000 ||
    !/^\/(discover|jobs|post|my-posts|inbox|opportunities\/[\da-f-]{36}|join)(\?|$)/i.test(value)
  )
    return ''
  return value
}
export async function auth(path: string, body?: object, token?: string) {
  const res = await fetch('http://127.0.0.1:9999/' + path, {
    method: path === 'user' ? (body ? 'PUT' : 'GET') : 'POST',
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: 'Bearer ' + token } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
    cache: 'no-store',
    redirect: 'error',
    signal: AbortSignal.timeout(10000),
  })
  if (!res.ok) throw Error('Auth')
  return res.status === 204 ? {} : res.json()
}
export async function session() {
  const jar = await cookies()
  const token = jar.get('bid_token')?.value
  if (!token) return null
  try {
    const user = await auth('user', undefined, token)
    const jwt = JSON.parse(Buffer.from(token.split('.')[1], 'base64url').toString())
    if (
      !user.email_confirmed_at ||
      user.id !== jwt.sub ||
      !uuid.test(jwt.session_id) ||
      Date.now() >= jwt.exp * 1000
    )
      return null
    return {
      id: String(user.id),
      email: String(user.email),
      sid: String(jwt.session_id),
      token,
      org: jar.get('bid_org')?.value,
    }
  } catch {
    return null
  }
}
export type Account = NonNullable<Awaited<ReturnType<typeof session>>>
let pool: Pool
function appPool() {
  pool ??= new Pool({
    host: '127.0.0.1',
    port: 55439,
    database: 'postgres',
    user: 'bid_app',
    password: readFileSync('.local/bid_app', 'utf8').trim(),
    max: 6,
    statement_timeout: 5000,
    connectionTimeoutMillis: 3000,
  })
  return pool
}
export async function unsubscribe(code: string) {
  if (!uuid.test(code)) throw Error('Invalid link')
  await appPool().query('select team.opt_out($1)', [code])
}
export async function transaction<T>(user: Account, run: (db: PoolClient) => Promise<T>) {
  const db = await appPool().connect()
  try {
    await db.query('begin')
    await db.query("select set_config('bid.session',$1,true)", [user.sid])
    if (!(await db.query('select 1 where team.actor()=$1', [user.id])).rowCount) throw Error('Expired')
    const result = await run(db)
    await db.query('commit')
    return result
  } catch (e) {
    await db.query('rollback')
    throw e
  } finally {
    db.release()
  }
}
export async function membership(db: PoolClient, user: Account, org: string) {
  if (!uuid.test(org)) throw Error('Denied')
  const row = (
    await db.query('select access from team.members where org=$1 and person=$2', [org, user.id])
  ).rows[0]
  if (!row) throw Error('Denied')
  return String(row.access)
}
export async function details(db: PoolClient, user: Account, org: string) {
  const role = await membership(db, user, org)
  const edit = ['Owner', 'Manager'].includes(role)
  const rows = async (sql: string) => (await db.query(sql, [org])).rows
  const profile: Record<string, string> = (
    await rows('select profile from team.profiles where org=$1')
  )[0].profile
  const credentials = edit
    ? (await rows('select qualification,expiry::text,insurance from team.credentials where org=$1'))[0]
    : undefined
  const files = edit
    ? await rows('select id,created from team.files where org=$1 order by created desc')
    : []
  const members =
    role === 'Owner'
      ? await rows('select person,access,email from team.members where org=$1 order by email')
      : []
  const invites =
    role === 'Owner'
      ? await rows(
          'select id,email,access,expires,expires<=now() as expired from team.invites where org=$1',
        )
      : []
  return { org, profile, credentials, role, edit, files, members, invites }
}
export async function workspace(user: Account) {
  return transaction(user, async (db) => {
    const groups = (
      await db.query(
        "select m.org,m.access,p.profile->>'name' as name from team.members m join team.profiles p using(org) where m.person=$1 order by m.org",
        [user.id],
      )
    ).rows
    const org = groups.find((g) => g.org === user.org)?.org ?? groups[0]?.org
    return { groups, current: org ? await details(db, user, org) : null }
  })
}
export const fields = [
  ['name', 'Business name'],
  ['specialties', 'Specialties'],
  ['exclude', 'Excluded words'],
  ['crew', 'Crew size', 'number'],
  ['equipment', 'Equipment'],
  ['availability', 'Availability'],
  ['language', 'Languages'],
  ['minimum', 'Minimum budget (CAD)', 'number'],
  ['maximum', 'Maximum budget (CAD)', 'number'],
  ['qualification', 'Qualifications'],
  ['expiry', 'Qualification expiry', 'date'],
  ['insurance', 'Insurance'],
  ['zone', 'Time zone'],
]
