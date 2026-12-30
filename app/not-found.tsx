import Link from 'next/link'
export default function Missing() {
  return (
    <main className="message">
      <h1>Notice unavailable</h1>
      <p>Check the link or look for the solicitation number in Discover.</p>
      <Link className="primary" href="/discover">
        Discover opportunities
      </Link>
    </main>
  )
}
