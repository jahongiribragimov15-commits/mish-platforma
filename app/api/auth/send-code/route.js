import { gatewaySend, eskizSend, cleanPhone, supaConfig, supaFetch } from '@/lib/telegramServer'
import { rateLimit, clientIp } from '@/lib/server/session'
import { notReadyText } from '@/lib/server/usernames'
import { verifywayEnabled, verifywaySend, newOtpCode, otpHash } from '@/lib/server/verifyway'

export const dynamic = 'force-dynamic'

const COOLDOWN = 45 // сония: қайта код юбориш таймери (сервер ҳам текширади)
const TTL = 5 * 60000

const json = (body, status = 200) => Response.json(body, { status })

// Телефон рақамга 5 хонали тасдиқлаш коди юборади.
// Тартиб: 1) VerifyWay (Telegram, бормаса WhatsApp) → 2) расмий Telegram Gateway → 3) захира Eskiz SMS.
// Код базада ХЕШЛАНГАН ҳолда, 5 дақиқага сақланади (VerifyWay ва Eskiz). Gateway кодни ўзи текширади.
export async function POST(req) {
  let body = {}
  try { body = await req.json() } catch {}

  const phone = cleanPhone(body.phone)
  if (!phone) return json({ ok: false, error: 'phone_invalid' }, 400)

  const { ok: hasDb } = supaConfig()
  if (!hasDb) return json({ ok: false, error: 'not_configured' }, 503)

  if (!(await rateLimit('send:' + phone, 3, 10 * 60000))) return json({ ok: false, error: 'too_many' }, 429)
  if (!(await rateLimit('send-ip:' + clientIp(req), 12, 10 * 60000))) return json({ ok: false, error: 'too_many' }, 429)
  if (!(await rateLimit('send-all', 300, 60000))) return json({ ok: false, error: 'too_many' }, 429)

  const enc = encodeURIComponent
  // 45 сониялик таймер: аввалги код яқинда юборилган бўлса, янгисини юбормаймиз (пулни ҳам, одамни ҳам асраймиз).
  const prev = await supaFetch(`/phone_verifications?phone=eq.${enc(phone)}&select=created_at&limit=1`).catch(() => null)
  const prevRow = prev?.ok ? (await prev.json().catch(() => []))[0] : null
  if (prevRow?.created_at) {
    const wait = Math.ceil(COOLDOWN - (Date.now() - new Date(prevRow.created_at).getTime()) / 1000)
    if (wait > 0) return json({ ok: false, error: 'wait', wait }, 429)
  }

  const upsert = (row) =>
    supaFetch('/phone_verifications', {
      method: 'POST',
      headers: { Prefer: 'resolution=merge-duplicates,return=minimal' },
      body: JSON.stringify([row]),
    }).catch(() => null)

  // Хешланган код билан ёзув — юборишдан ОЛДИН сақланади (ёзилмаса, пуллик SMS/хабар кетмайди).
  const code = newOtpCode()
  const now = new Date()
  const full = await upsert({
    phone, request_id: null, code: null, code_hash: otpHash(phone, code), attempts: 0, via: '',
    expires_at: new Date(now.getTime() + TTL).toISOString(), created_at: now.toISOString(),
  })
  let ready = Boolean(full?.ok)
  if (!ready) {
    const text = full ? await full.text().catch(() => '') : ''
    // supabase_v19.sql ишга туширилмаган бўлса, фақат Gateway (эски шакл) ишлайди.
    if (!notReadyText(text)) return json({ ok: false, error: 'send_failed' }, 502)
  }
  const drop = () => supaFetch(`/phone_verifications?phone=eq.${enc(phone)}`, { method: 'DELETE' }).catch(() => null)
  const lang = body.lang === 'en' ? 'en' : 'ru'
  let gatewayError = ''
  let vwError = ''

  // 1) VerifyWay: Telegram, Telegram'га бормаса автоматик WhatsApp.
  if (ready && verifywayEnabled()) {
    const r = await verifywaySend(phone, code, lang)
    if (r.ok) {
      await upsert({ phone, via: 'verifyway' })
      return json({ ok: true, via: 'verifyway', cooldown: COOLDOWN })
    }
    vwError = r.error
  }

  // 2) Расмий Telegram Gateway (кодни Gateway ўзи яратади ва текширади).
  if (process.env.TELEGRAM_GATEWAY_TOKEN) {
    const r = await gatewaySend(phone)
    const requestId = r?.result?.request_id
    if (r?.ok && requestId) {
      await upsert(ready ? { phone, request_id: requestId, code: null, code_hash: null, via: 'gateway' } : { phone, request_id: requestId, code: null, created_at: now.toISOString() })
      return json({ ok: true, via: 'telegram_gateway', cooldown: COOLDOWN })
    }
    gatewayError = String(r?.error || r?.description || 'gateway_failed')
  }

  // 3) Захира: Eskiz SMS (код хешланиб сақланган).
  if (ready) {
    const e = await eskizSend(phone, code)
    if (e.ok) {
      await upsert({ phone, via: 'eskiz' })
      return json({ ok: true, via: 'eskiz', cooldown: COOLDOWN })
    }
  }

  await drop()
  if (!ready) return json({ ok: false, error: 'otp_not_ready' }, 503)
  const noBalance = vwError === 'no_balance' || /balance|fund|credit|insufficient|not_enough/i.test(gatewayError)
  return json({ ok: false, error: noBalance ? 'gateway_no_balance' : 'send_failed' }, 502)
}
