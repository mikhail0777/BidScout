import { execFileSync, spawnSync } from 'node:child_process'
import { existsSync, mkdirSync, writeFileSync, readFileSync, cpSync } from 'node:fs'
import { randomBytes } from 'node:crypto'
import { connect, digest, migrate } from './db.ts'

const ctl = '.local/pg/bin/pg_ctl.exe'
const data = '.local/data'
const zip = '.local/postgis.zip'
const cmd = process.argv[2]
function run(program: string, ...args: string[]) {
  execFileSync(program, args, { windowsHide: true, stdio: 'inherit' })
}

function install() {
  mkdirSync('.local', { recursive: true })
  const sid = execFileSync('whoami.exe', ['/user', '/fo', 'csv', '/nh'], { encoding: 'utf8' }).match(
    /S-1-[0-9-]+/,
  )?.[0]
  if (!sid) throw Error('Cannot secure local directory')
  run('icacls.exe', '.local', '/inheritance:r', '/grant:r', '*' + sid + ':(OI)(CI)F')
  if (!existsSync('.local/installed-17.12-3.7')) {
    if (!existsSync(zip))
      run(
        'curl.exe',
        '--fail',
        '--silent',
        '--show-error',
        '-o',
        zip,
        'https://download.osgeo.org/postgis/windows/pg17/postgis-bundle-pg17-3.7.0x64.zip',
      )
    if (digest(readFileSync(zip)) !== '719f633cb69fc847edb8caed5bf2e90e6c2c5f41dad198272ab9e1f4aadaeb76')
      throw Error('PostGIS download checksum mismatch')
    cpSync('node_modules/@embedded-postgres/windows-x64/native', '.local/pg', { recursive: true })
    run(
      'tar.exe',
      '-xkf',
      zip,
      '--strip-components',
      '1',
      '-C',
      '.local/pg',
      '*/bin/*.dll',
      '*/lib/postgis-3.dll',
      '*/share/extension/postgis.control',
      '*/share/extension/postgis--3.7.0.sql',
    )
    writeFileSync('.local/installed-17.12-3.7', '')
  }
  for (const user of ['postgres', 'bid_operator', 'bid_reader']) {
    const file = '.local/' + user
    if (!existsSync(file)) writeFileSync(file, randomBytes(32).toString('hex') + '\n', { flag: 'wx' })
  }
  if (!existsSync(data + '/PG_VERSION')) {
    run(
      '.local/pg/bin/initdb.exe',
      '-D',
      data,
      '-U',
      'postgres',
      '--pwfile=.local/postgres',
      '-A',
      'scram-sha-256',
      '--encoding=UTF8',
      '--locale=C',
    )
  }
  if (spawnSync(ctl, ['status', '-D', data], { windowsHide: true, stdio: 'ignore' }).status !== 0)
    run(
      ctl,
      'start',
      '-D',
      data,
      '-l',
      '.local/server.log',
      '-o',
      '-h 127.0.0.1 -p 55439 -c log_statement=none -c log_min_error_statement=panic -c log_parameter_max_length_on_error=0',
      '-w',
    )
}
async function main() {
  if (cmd === 'stop') return run(ctl, 'stop', '-D', data, '-m', 'fast', '-w')
  if (cmd === 'start') install()
  const db = await connect('postgres', true)
  try {
    if (!existsSync('.local/bid_reader'))
      writeFileSync('.local/bid_reader', randomBytes(32).toString('hex'), { flag: 'wx' })
    if (!(await db.query("select 1 from pg_roles where rolname='bid_reader'")).rowCount) {
      const password = readFileSync('.local/bid_reader', 'utf8').trim()
      if (!/^[a-f0-9]{64}$/.test(password)) throw Error('Invalid local password file')
      await db.query("create role bid_reader login password '" + password + "'")
      await db.query('alter role bid_reader set default_transaction_read_only=on')
    }
    if (!(await db.query("select 1 from pg_roles where rolname='bid_operator'")).rowCount) {
      const password = readFileSync('.local/bid_operator', 'utf8').trim()
      if (!/^[a-f0-9]{64}$/.test(password)) throw Error('Invalid local password file')
      await db.query("create role bid_operator login password '" + password + "'")
    }
    if (!existsSync('.local/bid_app'))
      writeFileSync('.local/bid_app', randomBytes(32).toString('hex'), { flag: 'wx' })
    if (!(await db.query("select 1 from pg_roles where rolname='bid_app'")).rowCount) {
      const password = readFileSync('.local/bid_app', 'utf8').trim()
      if (!/^[a-f0-9]{64}$/.test(password)) throw Error('Invalid local password file')
      await db.query("create role bid_app login password '" + password + "'")
    }
    if (!existsSync('.local/bid_notify'))
      writeFileSync('.local/bid_notify', randomBytes(32).toString('hex'), { flag: 'wx' })
    if (!(await db.query("select 1 from pg_roles where rolname='bid_notify'")).rowCount) {
      const password = readFileSync('.local/bid_notify', 'utf8').trim()
      if (!/^[a-f0-9]{64}$/.test(password)) throw Error('Invalid local password file')
      await db.query("create role bid_notify login password '" + password + "'")
    }
    await migrate(db)
    console.log((await db.query('select version(),postgis_version()')).rows[0])
  } finally {
    await db.end()
  }
}
main().catch((e) => {
  console.error(e.code || 'startup', e.message.replace(/[0-9a-f]{64}/gi, '[redacted]'))
  process.exitCode = 1
})
