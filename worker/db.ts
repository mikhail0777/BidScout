import { Client } from 'pg'
import { readFile } from 'node:fs/promises'
import { createHash } from 'node:crypto'

export const digest = (data: string | Buffer) => createHash('sha256').update(data).digest('hex')

export async function connect(database = 'postgres', admin = false) {
  const user = admin ? 'postgres' : 'bid_operator'
  const db = new Client({
    host: '127.0.0.1',
    port: 55439,
    database,
    user,
    ssl: false,
    password: (await readFile('.local/' + user, 'utf8')).trim(),
    connectionTimeoutMillis: 5000,
  })
  await db.connect()
  await db.query("set search_path=bid,public; set timezone='UTC'")
  return db
}

export async function migrate(db: Client) {
  await db.query('begin')
  try {
    await db.query('select pg_advisory_xact_lock(681533,0)')
    await db.query(
      'create extension if not exists postgis; create schema if not exists bid; create table if not exists bid.migrations(version integer primary key, checksum text not null)',
    )
    const files = [
      '001_notices.sql',
      '002_provenance.sql',
      '003_discovery.sql',
      '004_accounts.sql',
      '005_matching.sql',
      '006_bids.sql',
      '007_jobs.sql',
      '008_preparation.sql',
    ]
    for (const [index, file] of files.entries()) {
      const sql = (await readFile('migrations/' + file, 'utf8')).replaceAll('\r\n', '\n')
      const { rows } = await db.query('select checksum from bid.migrations where version=$1', [
        index + 1,
      ])
      if (rows.length && rows[0].checksum !== digest(sql)) throw Error('Migration checksum mismatch')
      if (!rows.length) {
        await db.query(sql)
        await db.query('insert into bid.migrations values($1,$2)', [index + 1, digest(sql)])
      }
    }
    await db.query('commit')
  } catch (error) {
    await db.query('rollback')
    throw error
  }
}
