import crypto from 'crypto'
import { supaFetch, siteOrigin, ensureWebhook } from '@/lib/telegramServer'
import { getIdentity, fail, secureServer, rateLimit } from '@/lib/server/session'
import { verifyReady } from '@/lib/server/socialVerify'

export const dynamic = 'force-dynamic'

// v18.2: телефонни (ва Telegram @username'ни) @mish_authbot орқали тасдиқлаш — 0 сўм.
// Сайт бир марталик ҳавола беради; ботда «📱 Raqamni yuborish» босилгач, рақам шу аккаунтга ✓ билан бириктирилади.
export async function POST(req) {
  if (!secureServer()) return fail('not_configured', 503)
  const identity = await getIdentity(req)
  if (!identity) return fail('auth', 401)
  const bot = process.env.NEXT_PUBLIC_TELEGRAM_BOT_NAME || ''
  if (!bot || !process.env.TELEGRAM_BOT_TOKEN) return fail('not_configured', 503)
  if (!(await rateLimit('verify-tg:' + identity.uid, 6, 10 * 60000))) return fail('too_many', 429)
  if (!(await verifyReady())) return fail('verify_not_ready', 503)
  const code = crypto.randomBytes(12).toString('base64url')
  const r = await supaFetch('/login_sessions', { method: 'POST', body: JSON.stringify({ code, status: 'verify', uid: identity.uid }) })
  if (!r?.ok) return fail('db_error', 502)
  await ensureWebhook(siteOrigin(req))
  return Response.json({ ok: true, deepLink: `https://t.me/${bot}?start=verify_${code}`, minutes: 30 })
}
