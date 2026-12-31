import { alerts } from './alerts.ts'
import { readFile, stat } from 'node:fs/promises'
import { setTimeout as sleep } from 'node:timers/promises'
import { connect } from './db.ts'
import { authorize, refresh } from './pipeline.ts'
import { Failure } from './inputs.ts'
import { reconcile } from './reconcile.ts'

const [command, path] = process.argv.slice(2)
async function execute() {
  const db = await connect()
  db.on('error', () => console.error('Database session lost'))
  try {
    await authorize(db)
    if (command === 'alerts') return await alerts()
    if (command === 'status') {
      console.table(
        (
          await db.query(
            'select id,last_success,source_modified,next_refresh,freshness,pending,last_error,failures from source_health',
          )
        ).rows,
      )
      console.table(
        (
          await db.query(
            'select id,source,trigger_kind,state,received,inserted,changed,unchanged,rejected,missing,error from import_runs order by id desc limit 8',
          )
        ).rows,
      )
      console.log(
        'Active public notices',
        (await db.query('select count(*) from active_notices')).rows[0].count,
      )
    } else if (command === 'reconcile') console.log(await reconcile(db))
    else if (command === 'import') {
      if (!path?.toLowerCase().endsWith('.csv')) throw new Failure('CSV file required')
      const file = await stat(path)
      if (!file.isFile() || file.size > 50 * 1024 * 1024) throw new Failure('invalid file or size')
      console.log(
        await refresh(db, { source: 'offline', load: async () => ({ bytes: await readFile(path) }) }),
      )
    } else if (['retry', 'tick', 'schedule'].includes(command)) {
      const result = await refresh(db, { source: 'canadabuys', scheduled: command !== 'retry' })
      await alerts()
      if (!result.skipped || command !== 'schedule') console.log(result)
    } else throw new Failure('Use status, alerts, retry, tick, schedule, reconcile or import <file.csv>')
  } finally {
    await db.end()
  }
}
do {
  try {
    await execute()
  } catch (e) {
    console.error(e instanceof Failure ? e.message : 'Worker failed. Check database and import status.')
    if (command !== 'schedule') {
      process.exitCode = 1
      break
    }
  }
  if (command === 'schedule') await sleep(60000)
} while (command === 'schedule')
