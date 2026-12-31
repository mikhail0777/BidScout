import { Market } from '../market'
export const metadata = { title: 'Private jobs · BidScout', robots: { index: false } }
export default async function Page({ searchParams }: { searchParams: Promise<Record<string, string>> }) {
  return <Market view="jobs" query={await searchParams} />
}
