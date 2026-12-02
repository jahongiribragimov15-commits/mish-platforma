import crypto from 'crypto'
import { supaFetch, supaConfig, siteOrigin, ensureWebhook } from '@/lib/telegramServer'

// Тезкор Telegram кириш учун махсус код яратади ва ботга йўналтириш ҳаволасини қайтаради.
export async function POST(req) {
  const { ok } = supaConfig()
  if (!ok) {
    return Response.json({ ok: false, error: 'supabase_yoq' }, { status: 500 })
  }

  const code = crypto.randomBytes(9).toString('base64url')

  // Эски (тасдиқланмаган) сессияларни тозалаймиз — жадвал чекловсиз ўсмаслиги учун.
  const old = new Date(Date.now() - 30 * 60 * 1000).toISOString()
  supaFetch(`/login_sessions?status=eq.pending&created_at=lt.${encodeURIComponent(old)}`, { method: 'DELETE' }).catch(() => {})

  const saved = await supaFetch('/login_sessions', {
    method: 'POST',
    headers: { Prefer: 'return=minimal' },
    body: JSON.stringify({ code, status: 'pending' }),
  })
  if (!saved || !saved.ok) {
    return Response.json({ ok: false, error: 'saqlanmadi' }, { status: 500 })
  }

  // Webhook'ни автоматик рўйхатдан ўтказамиз (публик серверда).
  await ensureWebhook(siteOrigin(req))

  const bot = process.env.NEXT_PUBLIC_TELEGRAM_BOT_NAME || ''
  const deepLink = bot ? `https://t.me/${bot}?start=login_${code}` : ''

  return Response.json({ ok: true, code, bot, deepLink })
}
