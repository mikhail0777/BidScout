import { connect } from './db.ts'
import { uuid } from '../lib/filters.ts'

const [command, person, permit, expires] = process.argv.slice(2)
const db = await connect('postgres', true)
try {
  if (command === 'coverage') {
    console.table(
      (
        await db.query(`select now() as checked,
 (select count(*) from bid.listings where state='Open') as federal,
 count(*) filter(where partner) as partner,
 count(*) filter(where not partner) as direct,
 count(*) filter(where lower(body->>'area')='ottawa' and body->>'province'='ON') as ottawa_additions,
 (select count(*) from jobs.partners where expires>now()) as valid_permits from jobs.public_posts`)
      ).rows,
    )
  } else {
    if (
      !uuid.test(person) ||
      !(
        await db.query('select from auth.users where id=$1 and email_confirmed_at is not null', [person])
      ).rowCount
    )
      throw Error('Supply a verified account UUID.')
    if (command === 'moderator')
      await db.query('insert into jobs.staff values($1) on conflict do nothing', [person])
    else if (command === 'remove-moderator')
      await db.query('delete from jobs.staff where person=$1', [person])
    else if (
      command === 'partner' &&
      /^[a-zA-Z0-9_-]{5,64}$/.test(permit) &&
      /^\d{4}-\d\d-\d\dT\d\d:\d\dZ$/.test(expires) &&
      Date.parse(expires) > Date.now()
    ) {
      await db.query(
        'insert into jobs.partners values($1,$2,$3) on conflict(person) do update set permit=$2, expires=$3',
        [person, permit, expires],
      )
    } else if (command === 'remove-partner')
      await db.query('delete from jobs.partners where person=$1', [person])
    else
      throw Error(
        'Use coverage, moderator, remove-moderator, partner or remove-partner. See docs/jobs.md.',
      )
    console.log('Local marketplace access updated.')
  }
} finally {
  await db.end()
}
