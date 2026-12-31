import Link from 'next/link'
import { uuid } from '../../lib/filters'
import { Frame } from '../workspace'
export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ code?: string; done?: string }>
}) {
  const { code, done } = await searchParams
  return (
    <Frame>
      <section className="ac-card ac-auth">
        <h1>{done ? 'Alerts stopped' : 'Unsubscribe'}</h1>
        <p>
          {done
            ? 'You can opt back in from Alerts.'
            : 'Stop email alerts for this team, including queued reminders.'}
        </p>
        {code && uuid.test(code) && (
          <form method="post" action={'/tracking?code=' + code}>
            <button className="primary" name="action" value="unsubscribe">
              Unsubscribe
            </button>
          </form>
        )}
        <Link href="/discover">Return to Discover</Link>
      </section>
    </Frame>
  )
}
