import { NextResponse } from 'next/server'
import { session, transaction, origin, membership } from '../../lib/accounts'
import { reasons } from '../../lib/today'
import { uuid } from '../../lib/filters'

export async function POST(req: Request) {
  const deny = () => new Response('Unavailable', { status: 403 })
  if (
    req.headers.get('origin') !== origin ||
    Number(req.headers.get('content-length') ?? Infinity) > 2048
  )
    return deny()
  const user = await session()
  if (!user) return deny()
  const f = await req.formData()
  const org = String(f.get('org')),
    id = String(f.get('id')),
    revision = String(f.get('revision')),
    reason = String(f.get('reason'))
  if (!uuid.test(id) || !/^\d+$/.test(revision) || (!reasons.includes(reason) && reason !== 'Undo'))
    return deny()
  return transaction(user, async (db) => {
    if (!['Owner', 'Manager'].includes(await membership(db, user, org))) return deny()
    const args = [org, id, revision]
    const undo = reason === 'Undo'
    const query = undo
      ? await db.query('delete from team.feedback where org=$1 and notice=$2 and revision=$3', args)
      : await db.query(
          `insert into team.feedback(org,notice,revision,reason)
 select org,notice,revision,$4 from team.scores where org=$1 and notice=$2 and revision=$3
 on conflict do nothing`,
          [...args, reason],
        )
    if (!query.rowCount) return NextResponse.redirect(new URL('/app/today?change=refresh', origin), 303)
    return NextResponse.redirect(new URL('/app/today?change=' + (undo ? 'restored' : id), origin), 303)
  }).catch(deny)
}
