import { gatewayCheck, cleanPhone, supaConfig, supaFetch } from '@/lib/telegramServer'

// Киритилган 5 хонали кодни тасдиқлайди.
export async function POST(req) {
  let body = {}
  try { body = await req.json() } catch {}

  const phone = cleanPhone(body.phone)
  const code = String(body.code || '').trim()
  if (!phone || code.length !== 5) {
    return Response.json({ ok: false, error: 'bad_input' }, { status: 400 })
  }

  const { ok: hasDb } = supaConfig()
  if (!hasDb) return Response.json({ ok: false, error: 'supabase_yoq' }, { status: 500 })

  const r = await supaFetch(`/phone_otp?phone=eq.${encodeURIComponent(phone)}&select=*&limit=1`)
  const rows = r ? await r.json().catch(() => []) : []
  const row = Array.isArray(rows) ? rows[0] : null
  if (!row) return Response.json({ ok: false, error: 'not_found' }, { status: 404 })

  let valid = false
  if (row.request_id) {
    // Telegram Gateway: кодни Gateway орқали текширамиз.
    const g = await gatewayCheck(row.request_id, code)
    const st = g?.result?.verification_status?.status || g?.result?.status
    valid = Boolean(g?.ok) && st === 'code_valid'
  } else if (row.code) {
    // Захира Eskiz: сақланган код билан солиштирамиз.
    valid = row.code === code
  }

  if (!valid) return Response.json({ ok: false, error: 'code_invalid' }, { status: 400 })

  // Бир марталик — тасдиқлангач ёзувни ўчирамиз.
  supaFetch(`/phone_otp?phone=eq.${encodeURIComponent(phone)}`, { method: 'DELETE' }).catch(() => {})
  return Response.json({ ok: true, phone })
}
