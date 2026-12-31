import { notFound } from 'next/navigation'
import { Profile } from '../../workspace'
export const metadata = { title: 'Workspace · BidScout', robots: { index: false } }
export default async function Page({
  params,
  searchParams,
}: {
  params: Promise<{ section: string }>
  searchParams: Promise<Record<string, string>>
}) {
  const { section } = await params
  if (!['settings', 'team', 'today', 'bids', 'alerts'].includes(section)) notFound()
  return <Profile view={section} q={await searchParams} />
}
