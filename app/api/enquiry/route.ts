import { configured, submit } from './service.mjs'
export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

export function GET() {
  return Response.json({ enabled: configured(process.env) }, { headers: { 'Cache-Control': 'no-store' } })
}
export async function POST(request: Request) {
  return submit(request, process.env, fetch)
}
