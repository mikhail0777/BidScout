import '@fontsource-variable/source-sans-3'
import './styles.css'
import './responsive.css'
export const metadata = {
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
