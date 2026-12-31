import { Market } from '../market'
export const metadata = { title: 'Review queue · BidScout', robots: { index: false } }
export default async function Page({ searchParams }: { searchParams: Promise<Record<string, string>> }) {
  return <Market view="review" query={await searchParams} />
}
