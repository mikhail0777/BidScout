import { Market } from '../market'
export const metadata = { title: 'Post a job · BidScout', robots: { index: false } }
export default async function Page({ searchParams }: { searchParams: Promise<Record<string, string>> }) {
  return <Market view="post" query={await searchParams} />
}
