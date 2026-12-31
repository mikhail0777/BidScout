import { Market } from '../market'
export const metadata = { title: 'Inbox · BidScout', robots: { index: false } }
export default async function Page({ searchParams }: { searchParams: Promise<Record<string, string>> }) {
  return <Market view="inbox" query={await searchParams} />
}
