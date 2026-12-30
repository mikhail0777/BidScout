import { Pool, type PoolClient } from 'pg'
import { readFileSync } from 'node:fs'
import type { Health } from './search.ts'

let pool: Pool
export async function read<T>(fn: (c: PoolClient) => Promise<T>) {
  pool ??= new Pool({
    host: '127.0.0.1',
    port: 55439,
    database: 'postgres',
    user: 'bid_reader',
    ssl: false,
    password: readFileSync('.local/bid_reader', 'utf8').trim(),
    max: 6,
    connectionTimeoutMillis: 3000,
    statement_timeout: 9000,
  })
  const c = await pool.connect()
  try {
    await c.query('begin isolation level repeatable read read only')
    const health = (await c.query('select * from bid.public_health')).rows[0] as Health
    return { health: JSON.parse(JSON.stringify(health)) as Health, data: await fn(c) }
  } finally {
    try {
      await c.query('rollback')
    } finally {
      c.release()
    }
  }
}
