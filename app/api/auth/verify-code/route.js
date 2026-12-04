import { gatewayCheck, cleanPhone, supaConfig, supaFetch } from '@/lib/telegramServer'
import { issueOwnerPhoneProof } from '@/lib/ownerServer'

// Киритилган 5 хонали кодни тасдиқлайди, сўнг фойдаланувчи профилини яратади.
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

  const r = await supaFetch(
    `/phone_verifications?phone=eq.${encodeURIComponent(phone)}&select=*&limit=1`
  )
  const rows = r ? await r.json().catch(() => []) : []
  const row = Array.isArray(rows) ? rows[0] : null
  if (!row) return Response.json({ ok: false, error: 'not_found' }, { status: 404 })

  let valid = false
  let phoneProven = false // Gateway код айнан шу рақамга юборилганини тасдиқлади
  if (row.request_id) {
    // Telegram Gateway: кодни Gateway орқали текширамиз.
    const g = await gatewayCheck(row.request_id, code)
    const st = g?.result?.verification_status?.status || g?.result?.status
    const sentTo = String(g?.result?.phone_number || '').replace(/\D/g, '')
    const samePhone = sentTo === phone.replace(/\D/g, '')
    // Бошқа рақамнинг request_id'си билан кириб бўлмайди.
    valid = Boolean(g?.ok) && st === 'code_valid' && (!sentTo || samePhone)
    phoneProven = valid && samePhone
  } else if (row.code) {
    // Захира Eskiz: сақланган код билан солиштирамиз.
    valid = row.code === code
  }

  if (!valid) return Response.json({ ok: false, error: 'code_invalid' }, { status: 400 })

  // Бир марталик — тасдиқлангач ёзувни ўчирамиз.
  supaFetch(`/phone_verifications?phone=eq.${encodeURIComponent(phone)}`, { method: 'DELETE' }).catch(() => {})

  // Фойдаланувчи профилини яратамиз/янгилаймиз (phone бўйича).
  let profile = { name: '', phone, photo_url: '' }
  const up = await supaFetch('/profiles?on_conflict=phone&select=*', {
    method: 'POST',
    headers: { Prefer: 'resolution=merge-duplicates,return=representation' },
    body: JSON.stringify([{ phone, provider: 'phone' }]),
  }).catch(() => null)
  if (up) {
    const saved = await up.json().catch(() => [])
    const p = Array.isArray(saved) ? saved[0] : saved
    if (p) profile = { name: p.name || '', phone: p.phone || phone, photo_url: p.photo_url || '', authId: p.auth_id || '' }
  }

  const ownerProof = phoneProven ? issueOwnerPhoneProof(phone) : ''
  return Response.json({ ok: true, phone, profile, ownerProof })
}
