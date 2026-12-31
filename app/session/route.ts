import { session } from '../../lib/accounts'
export async function GET() {
  return new Response(null, {
    status: (await session()) ? 204 : 401,
    headers: { 'Cache-Control': 'no-store' },
  })
}
