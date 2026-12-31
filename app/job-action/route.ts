import { NextResponse } from 'next/server'
import { session, origin } from '../../lib/accounts'
import { uuid } from '../../lib/filters'
import { market, regions } from '../../lib/jobs'
import { Invalid, cleanPhoto, csvRows, validate, template, columns } from '../../lib/job-input'

const deny = () => new Response('Unavailable', { status: 403 })
const go = (path: string) => NextResponse.redirect(new URL(path, origin), 303)
export async function GET(req: Request) {
  const q = new URL(req.url).searchParams
  if (q.has('template'))
    return new Response(template, {
      headers: {
        'Content-Type': 'text/csv',
        'Content-Disposition': 'attachment; filename="bidscout-partner.csv"',
      },
    })
  const id = q.get('id') || ''
  if (!uuid.test(id)) return deny()
  const user = await session()
  return market(user, async (db) => {
    const image = (await db.query('select jobs.photo($1,$2) as image', [id, q.get('photo')])).rows[0]
      .image
    return image
      ? new Response(new Uint8Array(image), {
          headers: {
            'Content-Type': 'image/jpeg',
            'Cache-Control': 'private, no-store',
            'X-Content-Type-Options': 'nosniff',
          },
        })
      : deny()
  }).catch(deny)
}
export async function POST(req: Request) {
  if (
    req.headers.get('origin') !== origin ||
    Number(req.headers.get('content-length') ?? Infinity) > 9600000
  )
    return deny()
  const user = await session()
  if (!user) return deny()
  const data = await req.formData()
  const get = (key: string) => String(data.get(key) || '').trim()
  const action = get('action'),
    id = get('id') || null,
    version = Number(get('revision'))
  if (id && !uuid.test(id)) return deny()
  try {
    if (action === 'preview' || action === 'import') {
      const partner = action === 'import'
      const file = data.get('csv')
      let rows = [Object.fromEntries(columns.map((k) => [k, get(k)]))]
      if (partner) {
        if (id || !(file instanceof File) || file.size > 80000)
          throw new Invalid('Select a CSV up to 80 KB.')
        rows = csvRows(await file.text())
      }
      const enabled = await market(user, async (db) => {
        if (!(await db.query('select jobs.me() as active')).rows[0].active) throw Error()
        if (partner && !(await db.query('select from jobs.partners')).rowCount) throw Error()
        return regions(db)
      })
      const entries = rows.map((row, i) => {
        try {
          return validate(row, enabled)
        } catch (e) {
          if (partner && e instanceof Invalid) throw new Invalid('Row ' + (i + 2) + ' · ' + e.message)
          throw e
        }
      })
      const photos = data.getAll('photos').filter((p): p is File => p instanceof File && p.size > 0)
      if (photos.length > 3) throw new Invalid('Select up to three photos.')
      const safe: Buffer[] = []
      for (const photo of photos) safe.push(await cleanPhoto(Buffer.from(await photo.arrayBuffer())))
      return await market(user, async (db) => {
        let saved = ''
        for (const [index, entry] of entries.entries()) {
          const ref = partner
            ? rows[index].reference.toUpperCase()
            : id
              ? (
                  await db.query('select reference from jobs.posts where id=$1 and poster=jobs.me()', [
                    id,
                  ])
                ).rows[0]?.reference
              : null
          saved = (
            await db.query('select jobs.draft($1,$2,$3,$4,$5,$6) as id', [
              id,
              version,
              entry.body,
              entry.deadline,
              safe.length ? safe : get('remove') ? [] : null,
              ref,
            ])
          ).rows[0].id
        }
        return go(partner ? '/my-posts?notice=imported' : '/my-posts?id=' + saved)
      })
    }
    if (!id || (action === 'approve' && get('checked') !== 'on')) return deny()
    const result = await market(
      user,
      async (db) =>
        (
          await db.query('select jobs.act($1,$2,$3,$4,$5,$6) as id', [
            action,
            id,
            version,
            get('content'),
            get('basis'),
            get('availability'),
          ])
        ).rows[0].id,
    )
    if (result) return go('/inbox?id=' + result + '&notice=saved')
    if (action === 'report') return go('/jobs?notice=reported')
    return go(
      (['approve', 'return', 'dismiss', 'suspend', 'reinstate'].includes(action)
        ? '/review'
        : '/my-posts') + '?notice=saved',
    )
  } catch (e) {
    if (e instanceof Invalid || (e instanceof Error && 'code' in e && e.code === '23505')) {
      const msg =
        e instanceof Invalid ? e.message : 'This reference already exists. Edit the original instead.'
      return go(
        (action === 'import' ? '/my-posts?' : '/post?' + (id ? 'id=' + id + '&' : '')) +
          'error=' +
          encodeURIComponent(msg),
      )
    }
    return deny()
  }
}
