import { read } from './database'
import { transaction, details, type Account } from './accounts'
import { score, formula, compare, vocabulary, type Offer, type Result } from './matching'

type Notice = Offer & { label: string; buyer: string; locality: string; revision: number; ref: string }
export type Match = { notice: Notice; result: Result; dismissed?: string }
export const reasons = ['Not interested', 'Wrong trade', 'Wrong location', 'Expired work']

export async function recommendations(user: Account, org: string) {
  return transaction(user, async (db) => {
    await db.query('select team.begin_scoring($1)', [org])
    const { profile, credentials, edit } = await details(db, user, org)
    if (!edit) throw Error('Denied')
    const { terms, codes } = vocabulary(profile.trade)
    const { health, data } = await read(async (catalog) => {
      const query = await catalog.query<Notice>(
        `
 with anchor as (
 select position from bid.listings where position is not null and bid.normalize(locality)=bid.normalize($1)
 order by id limit 1
 ), candidates as materialized (
 select l.id,l.ref,l.revision,l.state,l.kind,l.trades,l.locality,l.quality,l.category,l.closes,
 coalesce(nullif(l.title,''),l.title_fr) as label,concat_ws(' ',l.title,l.title_fr) as title,coalesce(nullif(l.buyer,''),l.buyer_fr) buyer,
 st_distance(l.position,(select position from anchor))/1000.0 km,
 case when lower(coalesce(pay_unit,''))<>'hourly' then cents::float8 end cents,c.codes
 from bid.listings l join bid.classifications c using(id)
 where state='Open' and ($2=any(trades) or
 regexp_split_to_array(c.codes,'[^0-9]+') && $3::text[] or
 exists(select from unnest($4::text[]) t where search_text @@ plainto_tsquery('simple',bid.normalize(t)))))
 select n.*,concat_ws(' ',d.body,d.body_fr) body from candidates n join bid.detail_text d using(id)
 `,
        [profile.place, profile.trade, codes, terms],
      )
      return query.rows
    })
    const previous = (
      await db.query('select notice,revision,reason from team.feedback where org=$1', [org])
    ).rows
    const decisions = new Map(previous.map((r) => [r.notice + ':' + r.revision, r.reason]))
    const instant = new Date().toISOString()
    const removed: Record<string, number> = {}
    const matches: Match[] = []
    if (profile.mode !== 'Post work')
      for (const notice of data) {
        const result = score({ ...profile, ...credentials }, notice, instant)
        if (result.removed) removed[result.removed] = (removed[result.removed] || 0) + 1
        if (result.group)
          matches.push({ notice, result, dismissed: decisions.get(notice.id + ':' + notice.revision) })
      }
    if (matches.length)
      await db.query(
        `
 insert into team.scores(org,notice,revision,formula,result,valid_until)
 select $1,id,revision,$2,result,least(closes,((now() at time zone 'America/Toronto')::date+1)::timestamp at time zone 'America/Toronto')
 from jsonb_to_recordset($3) as r(id uuid,revision int,closes timestamptz,result jsonb)
 `,
        [
          org,
          formula,
          JSON.stringify(
            matches.map(({ notice: { id, revision, closes }, result }) => ({
              id,
              revision,
              closes,
              result,
            })),
          ),
        ],
      )
    return {
      matches: matches.sort(compare),
      health,
      profile,
      mainFilter: Object.entries(removed).sort((a, b) => b[1] - a[1])[0],
    }
  })
}
