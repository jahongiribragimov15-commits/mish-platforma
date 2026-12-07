import crypto from 'crypto'
import { supaFetch, siteOrigin, ensureWebhook } from '@/lib/telegramServer'
import { getIdentity, fail, secureServer, rateLimit } from '@/lib/server/session'

// Gmail / телефон билан кирганлар хабарнома олиш учун Telegram'ини улайди.
export async function POST(req) {
  if (!secureServer()) return fail('not_configured', 503)
  const identity = await getIdentity(req)
  if (!identity) return fail('auth', 401)
  const bot = process.env.NEXT_PUBLIC_TELEGRAM_BOT_NAME || ''
  if (!bot) return fail('not_configured', 503)
  if (!(await rateLimit('link:' + identity.uid, 5, 60000))) return fail('too_many', 429)
  const code = crypto.randomBytes(12).toString('base64url')
  const r = await supaFetch('/login_sessions', { method: 'POST', body: JSON.stringify({ code, status: 'link', uid: identity.uid }) })
  if (!r?.ok) return fail('db_error', 502)
  await ensureWebhook(siteOrigin(req))
  return Response.json({ ok: true, deepLink: `https://t.me/${bot}?start=link_${code}` })
}
