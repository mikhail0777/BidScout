import { notFound } from 'next/navigation'
import { read } from '../../../lib/database'
import { getDetail } from '../../../lib/search'
import { filters, type Params } from '../../../lib/filters'
import { Unavailable, Header } from '../../shared'
import { Notice } from '../../notice'
export const dynamic = 'force-dynamic'
export const metadata = { title: 'Opportunity details · BidScout' }
export default async function Page({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>
  searchParams: Promise<Params>
}) {
  const { id } = await params
  const f = filters(await searchParams)
  const result = await read((db) => getDetail(db, id)).catch(() => null)
  if (!result) return <Unavailable />
  if (!result.data) notFound()
  return (
    <>
      <Header health={result.health} />
      <main id="main" className="standalone">
        <Notice item={result.data} back={f} />
      </main>
    </>
  )
}
