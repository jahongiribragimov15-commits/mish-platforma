import { gatewaySend, eskizSend, cleanPhone, supaConfig, supaFetch } from '@/lib/telegramServer'

// Телефон рақамга 5 хонали тасдиқлаш коди юборади.
// Аввал расмий Telegram Gateway, ишламаса захира Eskiz SMS.
export async function POST(req) {
  let body = {}
  try { body = await req.json() } catch {}

  const phone = cleanPhone(body.phone)
  if (!phone) return Response.json({ ok: false, error: 'phone_invalid' }, { status: 400 })

  const { ok: hasDb } = supaConfig()

  // 1) Расмий Telegram Gateway орқали (кодни Gateway ўзи яратади).
  if (process.env.TELEGRAM_GATEWAY_TOKEN) {
    const r = await gatewaySend(phone)
    const requestId = r?.result?.request_id
    if (r?.ok && requestId) {
      if (hasDb) {
        await supaFetch('/phone_otp', {
          method: 'POST',
          headers: { Prefer: 'resolution=merge-duplicates' },
          body: JSON.stringify([{ phone, request_id: requestId, code: null }]),
        }).catch(() => {})
      }
      return Response.json({ ok: true, via: 'telegram_gateway' })
    }
  }

  // 2) Захира: Eskiz SMS (кодни ўзимиз яратамиз ва текширамиз).
  const code = String(Math.floor(10000 + Math.random() * 90000))
  const e = await eskizSend(phone, code)
  if (e.ok) {
    if (hasDb) {
      await supaFetch('/phone_otp', {
        method: 'POST',
        headers: { Prefer: 'resolution=merge-duplicates' },
        body: JSON.stringify([{ phone, request_id: null, code }]),
      }).catch(() => {})
    }
    return Response.json({ ok: true, via: 'eskiz' })
  }

  return Response.json({ ok: false, error: 'send_failed' }, { status: 502 })
}
