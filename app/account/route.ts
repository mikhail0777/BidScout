import { NextResponse } from 'next/server'
import { cookies } from 'next/headers'
import { randomBytes, createHash } from 'node:crypto'
import {
  session,
  transaction,
  auth,
  details,
  membership,
  origin,
  destination,
  fields,
} from '../../lib/accounts'
import { trades, uuid } from '../../lib/filters'

const deny = () => new Response('Unavailable', { status: 403 })
const opts = { httpOnly: true, sameSite: 'lax' as const, path: '/', maxAge: 3600 }
const redirect = (path: string) => NextResponse.redirect(new URL(path, origin), 303)
export async function GET(request: Request) {
  const user = await session()
  if (!user) return deny()
  const q = new URL(request.url).searchParams
  const org = q.get('org') || ''
  const id = q.get('file')
  const headers = { 'Cache-Control': 'private, no-store', 'X-Content-Type-Options': 'nosniff' }
  return transaction(user, async (db) => {
    const data = await details(db, user, org)
    if (id) {
      if (!data.edit || !uuid.test(id)) return deny()
      const file = (await db.query('select body from team.files where org=$1 and id=$2', [org, id]))
        .rows[0]
      return file
        ? new Response(file.body, {
            headers: {
              ...headers,
              'Content-Disposition': 'attachment; filename="qualification.txt"',
              'Content-Type': 'text/plain; charset=utf-8',
            },
          })
        : deny()
    }
    return NextResponse.json(
      {
        email: user.email,
        ...data,
        bids: (await db.query('select * from team.bids where org=$1', [org])).rows,
        tasks: (await db.query('select * from team.tasks where org=$1', [org])).rows,
        preparation: data.edit
          ? {
              documents: (
                await db.query(
                  'select notice,version,revision,label,amendment,digest,pages,created from team.documents where org=$1',
                  [org],
                )
              ).rows,
              requirements: (await db.query('select * from team.requirements where org=$1', [org]))
                .rows,
              estimates: (await db.query('select * from team.estimates where org=$1', [org])).rows,
              proposals: (await db.query('select * from team.proposals where org=$1', [org])).rows,
            }
          : undefined,
        activity: (await db.query('select * from team.activities where org=$1', [org])).rows,
        searches: (
          await db.query('select filters,created from team.searches where org=$1 and person=$2', [
            org,
            user.id,
          ])
        ).rows,
        alerts: (
          await db.query(
            'select enabled,cadence,zone,delivery,quiet_from,quiet_to,reminders from team.preferences where org=$1 and person=$2',
            [org, user.id],
          )
        ).rows,
        consent: (
          await db.query(
            'select recorded,enabled,cadence,zone from team.consent where org=$1 and person=$2',
            [org, user.id],
          )
        ).rows,
      },
      { headers: { ...headers, 'Content-Disposition': 'attachment; filename="bidscout.json"' } },
    )
  }).catch(deny)
}
export async function POST(req: Request) {
  if (
    req.headers.get('origin') !== origin ||
    Number(req.headers.get('content-length') ?? Infinity) > 100000
  )
    return deny()
  const f = await req.formData()
  const get = (k: string) => String(f.get(k) ?? '').trim()
  const action = get('action'),
    email = get('email').toLowerCase(),
    password = String(f.get('password') ?? '')
  const jar = await cookies()
  const next = destination(get('next'))
  const carry = next ? '?next=' + encodeURIComponent(next) : ''
  const error = (path: string, reason = 'failed') =>
    redirect(path + carry + (carry ? '&' : '?') + 'notice=' + reason)
  if (['signup', 'login', 'reset', 'confirm'].includes(action)) {
    const confirm = action === 'confirm',
      recovery = confirm && get('type') === 'recovery'
    try {
      if (!confirm && (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 254)) throw Error()
      if (
        action !== 'reset' &&
        (!confirm || recovery) &&
        (password.length < 12 || password.length > 72 || Buffer.byteLength(password) > 72)
      )
        throw Error()
      if (action === 'signup' || action === 'reset') {
        if (action === 'signup') await auth('signup', { email, password })
        else await auth('recover', { email })
        jar.set('bid_return', next, opts)
        return redirect('/login?notice=sent' + (next ? '&next=' + encodeURIComponent(next) : ''))
      }
      const result = confirm
        ? await auth('verify', { type: recovery ? 'recovery' : 'signup', token_hash: get('token') })
        : await auth('token?grant_type=password', { email, password })
      if (!result.access_token) throw Error()
      if (recovery) {
        await auth('user', { password }, result.access_token)
        await auth('logout', undefined, result.access_token).catch(() => null)
        jar.delete('bid_token')
        return redirect(
          '/login?notice=changed' +
            (jar.get('bid_return')?.value
              ? '&next=' + encodeURIComponent(jar.get('bid_return')!.value)
              : ''),
        )
      }
      jar.set('bid_token', result.access_token, opts)
      const back = next || (confirm ? destination(jar.get('bid_return')?.value) : '')
      jar.delete('bid_return')
      jar.delete('bid_org')
      return redirect(back || (confirm ? '/onboarding' : '/app/settings'))
    } catch {
      return error(
        confirm ? (recovery ? '/reset' : '/login') : '/' + action,
        confirm ? 'expired' : 'failed',
      )
    }
  }
  const user = await session()
  if (action === 'logout') {
    if (user) await auth('logout?scope=local', undefined, user.token).catch(() => null)
    jar.delete('bid_token')
    jar.delete('bid_org')
    jar.delete('bid_return')
    return redirect('/discover')
  }
  if (!user) return deny()
  const org = get('org'),
    role = get('role'),
    id = get('id')
  const team = '/app/team',
    settings = '/app/settings'
  try {
    if (action === 'erase' || action === 'close') {
      if (get('confirm') !== 'DELETE') return error(settings, 'confirm')
      const check = await auth('token?grant_type=password', { email: user.email, password })
      await auth('logout?scope=local', undefined, check.access_token)
    }
    const result = await transaction(user, async (db) => {
      if (action === 'join') {
        const joined = (await db.query('select team.join_org($1) as org', [get('code')])).rows[0]
        return { org: joined.org, path: team }
      }
      if (action === 'erase') {
        await db.query('select jobs.erase()')
        await db.query('select team.erase()')
        return { path: '/discover' }
      }
      if (action === 'basics') {
        const trade = get('trade'),
          place = get('place'),
          radius = get('radius'),
          mode = get('mode') || 'Find work'
        if (!['Find work', 'Post work', 'Both'].includes(mode)) throw Error()
        if (
          mode !== 'Post work' &&
          (!trades.includes(trade) ||
            !/^[\p{L} .’'()-]{2,80}$/u.test(place) ||
            !/^\d{1,4}$/.test(radius) ||
            +radius < 1)
        )
          return { path: '/onboarding?notice=invalid' }
        const target = org || (await db.query('select team.create_org() as org')).rows[0].org
        if (!['Owner', 'Manager'].includes(await membership(db, user, target))) throw Error()
        const patch = mode === 'Post work' ? { mode } : { trade, place, radius, mode }
        await db.query('update team.profiles set profile=profile||$2,updated=now() where org=$1', [
          target,
          patch,
        ])
        return { org: target, path: '/onboarding?preview=1' }
      }
      const access = await membership(db, user, org)
      if (action === 'switch') return { org, path: settings }
      if (!['Manager', 'Owner'].includes(access)) return deny()
      if (action === 'profile') {
        const values: Record<string, string> = {}
        for (const [name, , type] of fields) {
          const v = get(name)
          if (v.length > 150 || (v && type === 'number' && !/^\d{1,9}$/.test(v)))
            return { path: settings + '?notice=invalid' }
          if (!['qualification', 'insurance', 'expiry'].includes(name)) values[name] = v
        }
        if (values.minimum && values.maximum && +values.minimum > +values.maximum)
          return { path: settings + '?notice=invalid' }
        values.cadence = get('cadence')
        if (!['', 'Off', 'Instant', 'Daily', 'Weekly'].includes(values.cadence)) throw Error()
        values.remote = get('remote') ? 'Yes' : ''
        await db.query('update team.profiles set profile=profile||$2,updated=now() where org=$1', [
          org,
          values,
        ])
        await db.query(
          'insert into team.credentials(org,qualification,expiry,insurance) values($1,$2,$3,$4) on conflict(org) do update set qualification=$2,expiry=$3,insurance=$4',
          [org, get('qualification'), get('expiry') || null, get('insurance')],
        )
        return { org, path: settings + '?notice=saved' }
      }
      if (action === 'upload') {
        const file = f.get('file')
        if (
          !(file instanceof File) ||
          !file.size ||
          file.size > 65536 ||
          !file.name.toLowerCase().endsWith('.txt')
        )
          return { path: settings + '?notice=invalid' }
        const body = new TextDecoder('utf-8', { fatal: true }).decode(await file.arrayBuffer())
        if (body.includes('\0')) throw Error()
        await db.query('insert into team.files(org,body) values($1,$2)', [org, body])
        return { org, path: settings + '?notice=saved' }
      }
      if (action === 'removeFile') {
        if (!(await db.query('delete from team.files where org=$1 and id=$2', [org, id])).rowCount)
          throw Error()
        return { org, path: settings + '?notice=saved' }
      }
      if (access !== 'Owner') return deny()
      if (action === 'close') {
        await db.query('delete from team.profiles where org=$1', [org])
        return { path: '/onboarding' }
      }
      if (action === 'invite') {
        if (
          !/^[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}$/.test(email) ||
          email.length > 254 ||
          email === user.email
        )
          throw Error()
        const code = randomBytes(32).toString('hex')
        await db.query('delete from team.invites where org=$1 and email=$2 and expires<=now()', [
          org,
          email,
        ])
        await db.query('insert into team.invites(org,email,access,digest) values($1,$2,$3,$4)', [
          org,
          email,
          role,
          createHash('sha256').update(code).digest('hex'),
        ])
        const res = await fetch('http://127.0.0.1:8025/api/v1/send', {
          method: 'POST',
          redirect: 'error',
          signal: AbortSignal.timeout(3000),
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            From: { Email: 'team@bidscout.test' },
            To: [{ Email: email }],
            Subject: 'Join your BidScout team',
            Text:
              'Sign in with this email and accept within seven days. ' + origin + '/join?code=' + code,
          }),
        })
        if (!res.ok) throw Error()
      } else if (action === 'cancel') {
        if (!(await db.query('delete from team.invites where org=$1 and id=$2', [org, id])).rowCount)
          throw Error()
      } else if (action === 'role') await db.query('select team.manage($1,$2,$3)', [org, id, role])
      else return deny()
      return { org, path: team + '?notice=saved' }
    })
    if (result instanceof Response) return result
    if (result.org) jar.set('bid_org', result.org, opts)
    if (action === 'erase') jar.delete('bid_token')
    return redirect(result.path)
  } catch (e) {
    if (action === 'join') return error('/app/team', 'expired')
    if (e instanceof Error && e.message === 'Keep an owner') return error(settings, 'owner')
    if (['invite', 'close', 'erase'].includes(action))
      return error(action === 'invite' ? team : settings)
    return deny()
  }
}
