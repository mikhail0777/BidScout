import { TrackingProvider } from './bid-controls'
import '@fontsource-variable/source-sans-3'
import './styles.css'
import './responsive.css'
import './accounts.css'
import './bids.css'
import './jobs.css'
export const metadata = {
  referrer: 'same-origin' as const,
  title: 'BidScout · Discover opportunities',
  description: 'Search federal tender notices across Canada.',
}
export default function Root({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>
        <TrackingProvider>{children}</TrackingProvider>
      </body>
    </html>
  )
}
