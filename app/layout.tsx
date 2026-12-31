import '@fontsource-variable/source-sans-3'
import './styles.css'
import './responsive.css'
import './accounts.css'
export const metadata = {
  referrer: 'same-origin' as const,
  title: 'BidScout · Discover opportunities',
  description: 'Search federal tender notices across Canada.',
}
export default function Root({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  )
}
