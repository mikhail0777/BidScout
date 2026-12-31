import { Market } from '../market'
export const metadata = { title: 'My posts · BidScout', robots: { index: false } }
export default async function Page({ searchParams }: { searchParams: Promise<Record<string, string>> }) {
  return <Market view="my-posts" query={await searchParams} />
}
