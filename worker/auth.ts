import { spawn } from 'node:child_process'
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { randomBytes } from 'node:crypto'
import { connect } from './db.ts'

function secret(key: string) {
  const path = '.local/' + key
  if (!existsSync(path)) writeFileSync(path, randomBytes(32).toString('hex'), { flag: 'wx' })
  const value = readFileSync(path, 'utf8').trim()
  if (!/^[0-9a-f]{64}$/.test(value)) throw Error('Invalid local configuration')
  return value
}
for (const file of ['auth', 'mailpit'])
  if (!existsSync('.audit/' + file + '.exe'))
    throw Error('Follow docs/accounts.md to install local services.')
const db = await connect('postgres', true)
const pass = secret('auth_admin')
try {
  if (!(await db.query("select 1 from pg_roles where rolname='supabase_auth_admin'")).rowCount) {
    await db.query("create role supabase_auth_admin login noinherit password '" + pass + "'")
  }
  await db.query(
    'create schema if not exists auth authorization supabase_auth_admin; alter role supabase_auth_admin set search_path=auth',
  )
} finally {
  await db.end()
}
const local = 'http://127.0.0.1:3000'
const mail = spawn('.audit/mailpit.exe', ['--listen', '127.0.0.1:8025', '--smtp', '127.0.0.1:1025'], {
  windowsHide: true,
  stdio: 'ignore',
  env: {
    NODE_ENV: 'development',
    SystemRoot: process.env.SystemRoot,
    TEMP: process.env.TEMP,
    TMP: process.env.TMP,
  },
})
const server = spawn('.audit/auth.exe', [], {
  windowsHide: true,
  env: {
    NODE_ENV: 'development',
    SystemRoot: process.env.SystemRoot,
    TEMP: process.env.TEMP,
    TMP: process.env.TMP,
    GOTRUE_API_HOST: '127.0.0.1',
    PORT: '9999',
    API_EXTERNAL_URL: local,
    GOTRUE_SITE_URL: local,
    GOTRUE_JWT_SECRET: secret('auth_key'),
    GOTRUE_JWT_EXP: '3600',
    GOTRUE_JWT_AUD: 'authenticated',
    GOTRUE_JWT_DEFAULT_GROUP_NAME: 'authenticated',
    GOTRUE_DB_DRIVER: 'postgres',
    DB_NAMESPACE: 'auth',
    DATABASE_URL: 'postgres://supabase_auth_admin:' + pass + '@127.0.0.1:55439/postgres?sslmode=disable',
    GOTRUE_MAILER_AUTOCONFIRM: 'false',
    GOTRUE_EXTERNAL_EMAIL_ENABLED: 'true',
    GOTRUE_SMTP_HOST: '127.0.0.1',
    GOTRUE_SMTP_PORT: '1025',
    GOTRUE_SMTP_MAX_FREQUENCY: '1s',
    GOTRUE_SMTP_ADMIN_EMAIL: 'accounts@bidscout.test',
    GOTRUE_SMTP_SENDER_NAME: 'BidScout',
    GOTRUE_MAILER_URLPATHS_CONFIRMATION: '/confirm',
    GOTRUE_MAILER_URLPATHS_RECOVERY: '/confirm',
    GOTRUE_RATE_LIMIT_EMAIL_SENT: '100',
    GOTRUE_PASSWORD_MIN_LENGTH: '12',
    GOTRUE_LOG_LEVEL: 'error',
  },
})
server.stdout.resume()
server.stderr.resume()
function stop() {
  mail.kill()
  server.kill()
}
for (const p of [mail, server])
  p.once('exit', (code) => {
    if (code) console.error('Service exited', code)
    stop()
  })
process.once('SIGINT', stop)
console.log(
  'Local Supabase Auth and Mailpit starting. Check http://127.0.0.1:9999/health and http://127.0.0.1:8025',
)
