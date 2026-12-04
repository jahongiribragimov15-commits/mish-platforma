import { cleanupExpiredUrgent } from '@/lib/server/cleanup'

export const dynamic = 'force-dynamic'

export async function POST() {
  await cleanupExpiredUrgent()
  return Response.json({ ok: true })
}
