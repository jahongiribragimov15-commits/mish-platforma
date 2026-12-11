import { cleanupExpiredUrgent } from '@/lib/server/cleanup'
import { rateLimit } from '@/lib/server/session'

export const dynamic = 'force-dynamic'

// Тошкент серверидаги cron ҳар 10 дақиқада чақиради (/etc/cron.d/mish-cleanup); дақиқасига кўпи билан 2 марта.
export async function POST() {
  if (await rateLimit('cleanup', 2, 60000)) await cleanupExpiredUrgent()
  return Response.json({ ok: true })
}
