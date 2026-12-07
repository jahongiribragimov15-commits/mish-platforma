import { supaFetch, supaConfig, siteOrigin, ensureWebhook } from '@/lib/telegramServer'
import { rateLimit, fail } from '@/lib/server/session'
import { newToken } from '@/lib/server/telegramLogin'

// Асосий браузер учун ноёб session_token яратади ва ботга йўналтириш ҳаволасини қайтаради.
export async function POST(req) {
  const { ok } = supaConfig()
  if (!ok) {
    return Response.json({ ok: false, error: 'supabase_yoq' }, { status: 500 })
  }
  const ip = (req.headers.get('x-forwarded-for') || 'local').split(',')[0].trim()
  if (!(await rateLimit('tg-start:' + ip, 10, 10 * 60000))) return fail('too_many', 429)

  const token = newToken()

  // Эски сессияларни тозалаймиз — жадвал чекловсиз ўсмаслиги учун.
  const old = new Date(Date.now() - 30 * 60 * 1000).toISOString()
  supaFetch(`/login_sessions?created_at=lt.${encodeURIComponent(old)}`, { method: 'DELETE' }).catch(() => {})

  const saved = await supaFetch('/login_sessions', {
    method: 'POST',
    headers: { Prefer: 'return=minimal' },
    body: JSON.stringify({ code: token, status: 'pending' }),
  })
  if (!saved || !saved.ok) {
    return Response.json({ ok: false, error: 'saqlanmadi' }, { status: 500 })
  }

  // Webhook'ни автоматик рўйхатдан ўтказамиз (публик серверда).
  await ensureWebhook(siteOrigin(req))

  const bot = process.env.NEXT_PUBLIC_TELEGRAM_BOT_NAME || ''
  const deepLink = bot ? `https://t.me/${bot}?start=login_${token}` : ''

  return Response.json({ ok: true, token, bot, deepLink })
}
