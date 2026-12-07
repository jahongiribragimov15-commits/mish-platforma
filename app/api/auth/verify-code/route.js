import { gatewayCheck, cleanPhone, supaConfig, supaFetch } from '@/lib/telegramServer'
import { issueOwnerPhoneProof } from '@/lib/ownerServer'
import { uidFor, issueSession, safeImage, rateLimit, sessionResponse } from '@/lib/server/session'
import { upsertProfile } from '@/lib/server/profiles'

// Киритилган 5 хонали кодни тасдиқлайди, сўнг фойдаланувчи профилини яратади.
export async function POST(req) {
  let body = {}
  try { body = await req.json() } catch {}

  const phone = cleanPhone(body.phone)
  const code = String(body.code || '').trim()
  if (!phone || code.length !== 5) {
    return Response.json({ ok: false, error: 'bad_input' }, { status: 400 })
  }

  // 5 хонали кодни танлаб топишга қарши.
  if (!(await rateLimit('code:' + phone, 6, 10 * 60000))) return Response.json({ ok: false, error: 'too_many' }, { status: 429 })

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

  // Фойдаланувчи профили (uid бўйича).
  const uid = uidFor('ph', phone.replace(/\D/g, ''))
  const saved = await upsertProfile({ uid, provider: 'phone' }).catch(() => null)
  const profile = { name: saved?.name || '', phone, photo_url: safeImage(saved?.photo_url), authId: '' }
  const session = issueSession({ uid, phone, provider: 'phone' })

  const ownerProof = phoneProven ? issueOwnerPhoneProof(phone) : ''
  return sessionResponse({ ok: true, phone, profile, ownerProof, uid, session })
}
