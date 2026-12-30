import { filters, type Params } from '../../lib/filters'
import { read } from '../../lib/database'
import { search } from '../../lib/search'
import { Discovery } from '../discovery'
import { Unavailable } from '../shared'
export const dynamic = 'force-dynamic'
export default async function Page({ searchParams }: { searchParams: Promise<Params> }) {
  const f = filters(await searchParams)
  const result = await read((db) => search(db, f)).catch(() => null)
  if (!result) return <Unavailable />
  return <Discovery f={f} results={result.data} health={result.health} />
}
