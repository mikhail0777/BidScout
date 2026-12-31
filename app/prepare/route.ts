import { NextResponse } from 'next/server'
import { createHash } from 'node:crypto'
import { origin, session } from '../../lib/accounts'
import { access, loadPreparation, addDocument, analyze } from '../../lib/prepare-store'
import {
  categories,
  company,
  costs,
  estimate,
  fingerprint,
  states,
  type Sheet,
} from '../../lib/preparation'
import { processFile } from '../../lib/document-process'
import { finish, keyFor, modelName } from '../../lib/tender-model'
import { uuid } from '../../lib/filters'

const deny = () => new Response('Access unavailable.', { status: 403 })
export async function POST(req: Request) {
  if (
    req.headers.get('origin') !== origin ||
    Number(req.headers.get('content-length') ?? Infinity) > 5300000
  )
    return deny()
  const user = await session()
  if (!user) return deny()
  const form = await req.formData().catch(() => null)
  if (!form) return deny()
  const get = (name: string) =>
    String(form.get(name) ?? '')
      .replaceAll('\r\n', '\n')
      .trim()
  const org = get('org'),
    id = get('id'),
    action = get('action')
  const target = { user, org, id }
  const initial = await access(target, (db) => loadPreparation(db, target)).catch(() => null)
  if (!initial) return deny()
  const back = (anchor = '', error = '') =>
    NextResponse.redirect(
      new URL(
        '/app/prepare?org=' +
          org +
          '&id=' +
          id +
          (error ? '&error=' + error : '&saved=1') +
          (anchor ? '#' + anchor : ''),
        origin,
      ),
      303,
    )
  if (get('token') !== initial.token) return back('', 'changed')
  try {
    if (action === 'model' || action === 'cancel') {
      const doc = initial.docs.find((d) => d.version === Number(get('version')))
      if (!doc || !modelName()) return deny()
      if (action === 'cancel') {
        await access(target, (db) =>
          finish(
            db,
            [org, id, doc.version, keyFor(doc, modelName())],
            Number(get('attempt')),
            'Cancelled',
            0,
          ),
        )
      } else {
        if (!form.has('consent')) return deny()
        await analyze(target, doc, req.signal)
      }
      return back('sources')
    }
    let bytes: Buffer | undefined,
      pages: Sheet[] = []
    if (action === 'upload') {
      const file = form.get('file')
      if (
        !form.has('permission') ||
        !(file instanceof File) ||
        file.type !== 'application/pdf' ||
        !file.name.toLowerCase().endsWith('.pdf') ||
        file.size > 5242880 ||
        !file.size
      )
        return back('', 'upload')
      bytes = Buffer.from(await file.arrayBuffer())
      pages = JSON.parse((await processFile('read', bytes, req.signal)).toString())
    }
    return await access(target, async (db) => {
      const { notice, docs, draft, basis, revision, generated, token, stale, conflicts } =
        await loadPreparation(db, target)
      if (get('token') !== token) return back('', 'changed')
      if (action === 'upload' || action === 'notice') {
        if (docs.length >= 12) return back('', 'limit')
        const digest = bytes
          ? createHash('sha256').update(bytes).digest('hex')
          : fingerprint([notice.body, revision])
        if (docs.some((d) => d.digest === digest)) return back('', 'duplicate')
        const label = bytes ? get('label') : 'CanadaBuys · revision ' + revision
        if (!label || label.length > 80) return back('', 'upload')
        if (!bytes) {
          if (notice.source !== 'canadabuys' || !notice.body.trim()) return deny()
          pages = [
            {
              text: notice.body.slice(0, 240000),
              status: notice.body.length > 240000 ? 'Truncated' : 'Notice text',
            },
          ]
        }
        await addDocument(
          db,
          target,
          {
            version: docs.length + 1,
            revision,
            label,
            amendment: bytes
              ? form.has('amendment')
              : docs.some((d) => d.label.startsWith('CanadaBuys · revision')),
            digest,
            pages,
          },
          bytes,
        )
        return back('checklist')
      }
      if (action === 'manual' || action === 'review') {
        const entry = get('entry'),
          state = get('state'),
          category = get('category')
        if (!entry || entry.length > 700 || !states.includes(state)) return deny()
        if (action === 'manual') {
          if (![...categories, ...company].includes(category)) return deny()
          await db.query(
            "insert into team.requirements(org,notice,category,entry,method,state,reviewed_revision) values($1,$2,$3,$4,'Manual',$5,$6)",
            [org, id, category, entry, state, revision],
          )
        } else if (
          !uuid.test(get('fact')) ||
          !(
            await db.query(
              'update team.requirements set entry=$4,state=$5,reviewed_revision=$6 where org=$1 and notice=$2 and id=$3',
              [org, id, get('fact'), entry, state, revision],
            )
          ).rowCount
        )
          return deny()
        return back(action === 'manual' ? 'manual' : 'fact-' + get('fact'))
      }
      if (action === 'estimate') {
        const { inputs, cost, price } = estimate(costs.map((_, i) => get('cost' + i)))
        await db.query(
          'insert into team.estimates(org,notice,inputs,cost,price,approved) values($1,$2,$3,$4,$5,$6) on conflict(org,notice) do update set inputs=$3,cost=$4,price=$5,approved=$6,updated=now()',
          [org, id, JSON.stringify(inputs), cost, price, form.has('approved')],
        )
        return back('estimate')
      }
      if (stale || conflicts.length) return back('', 'review')
      if (action === 'draft') {
        if (!form.has('checked')) return deny()
        const sections = Object.fromEntries(
          Object.keys(generated).map((k) => {
            const value = get(k) || '[INPUT REQUIRED]'
            if (value.length > 3000 || /[\p{Cc}]/u.test(value.replace(/[\r\n\t]/g, '')))
              throw Error()
            return [k, value]
          }),
        )
        await db.query(
          'insert into team.proposals(org,notice,number,basis,sections) values($1,$2,$3,$4,$5)',
          [org, id, (draft?.number ?? 0) + 1, basis, sections],
        )
        return back('draft')
      }
      if (action === 'pdf' || action === 'docx') {
        if (
          !draft ||
          draft.basis !== basis ||
          !form.has('checked') ||
          Object.entries(draft.sections).some(([k, v]) => get(k) !== v)
        )
          return back('', 'draft')
        const ordered = Object.fromEntries(
          Object.keys(generated).map((k) => [k, draft.sections[k as keyof typeof generated]]),
        )
        const result = await processFile(action, Buffer.from(JSON.stringify(ordered)), req.signal)
        return new Response(new Uint8Array(result), {
          headers: {
            'Content-Type':
              action === 'pdf'
                ? 'application/pdf'
                : 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
            'Content-Disposition':
              'attachment; filename="proposal-v' + draft.number + '.' + action + '"',
            'Cache-Control': 'private, no-store',
            'X-Content-Type-Options': 'nosniff',
          },
        })
      }
      return deny()
    })
  } catch {
    return back('', ['upload', 'model', 'estimate'].includes(action) ? action : 'failed')
  }
}
