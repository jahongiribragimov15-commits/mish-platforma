import { cleanupExpiredUrgent } from '@/lib/server/cleanup'
import { rateLimit } from '@/lib/server/session'

export const dynamic = 'force-dynamic'

// Ҳар бир саҳифа очилганда чақирилади — базага ортиқча юк тушмаслиги учун дақиқасига 2 марта.
export async function POST() {
  if (await rateLimit('cleanup', 2, 60000)) await cleanupExpiredUrgent()
  return Response.json({ ok: true })
}
