import { gatewayCheck, cleanPhone, supaConfig, supaFetch } from '@/lib/telegramServer'
import { issueOwnerPhoneProof } from '@/lib/ownerServer'
import { uidFor, issueSession, safeImage, rateLimit, sessionResponse, clientIp } from '@/lib/server/session'
import { upsertProfile } from '@/lib/server/profiles'
import { claimPhone } from '@/lib/server/socialVerify'
import { otpMatches } from '@/lib/server/verifyway'

export const dynamic = 'force-dynamic'

const MAX_ATTEMPTS = 5

// Киритилган 5 хонали кодни тасдиқлайди, профилни яратади ва рақамни автоматик ✓ (phone_verified) қилади.
export async function POST(req) {
  let body = {}
  try { body = await req.json() } catch {}

  const phone = cleanPhone(body.phone)
  const code = String(body.code || '').trim()
  if (!phone || !/^\d{5}$/.test(code)) {
    return Response.json({ ok: false, error: 'bad_input' }, { status: 400 })
  }

  // 5 хонали кодни танлаб топишга қарши: рақам, IP бўйича ва ҳар бир код учун 5 та уриниш.
  if (!(await rateLimit('code:' + phone, 8, 10 * 60000))) return Response.json({ ok: false, error: 'too_many' }, { status: 429 })
  if (!(await rateLimit('code-ip:' + clientIp(req), 30, 10 * 60000))) return Response.json({ ok: false, error: 'too_many' }, { status: 429 })

  const { ok: hasDb } = supaConfig()
  if (!hasDb) return Response.json({ ok: false, error: 'not_configured' }, { status: 503 })

  const enc = encodeURIComponent
  const r = await supaFetch(`/phone_verifications?phone=eq.${enc(phone)}&select=*&limit=1`)
  const rows = r?.ok ? await r.json().catch(() => []) : []
  const row = Array.isArray(rows) ? rows[0] : null
  if (!row) return Response.json({ ok: false, error: 'not_found' }, { status: 404 })

  const remove = () => supaFetch(`/phone_verifications?phone=eq.${enc(phone)}`, { method: 'DELETE' }).catch(() => null)
  if (row.expires_at && new Date(row.expires_at).getTime() < Date.now()) {
    await remove()
    return Response.json({ ok: false, error: 'expired' }, { status: 400 })
  }
  if (Number(row.attempts || 0) >= MAX_ATTEMPTS) {
    await remove()
    return Response.json({ ok: false, error: 'too_many_attempts' }, { status: 429 })
  }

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
  } else if (row.code_hash) {
    // VerifyWay / Eskiz: хешланган код билан солиштирамиз.
    valid = otpMatches(phone, code, row.code_hash)
  } else if (row.code) {
    // v19'гача юборилган эски (хешланмаган) код.
    valid = row.code === code
  }

  if (!valid) {
    await supaFetch(`/phone_verifications?phone=eq.${enc(phone)}`, {
      method: 'PATCH', headers: { Prefer: 'return=minimal' }, body: JSON.stringify({ attempts: Number(row.attempts || 0) + 1 }),
    }).catch(() => null)
    return Response.json({ ok: false, error: 'code_invalid' }, { status: 400 })
  }

  // Бир марталик — тасдиқланган заҳоти ўчирилади.
  await remove()

  // Фойдаланувчи профили (uid бўйича) ва рақамнинг автоматик тасдиғи: код шу рақамга бориб, ўша одам киритди.
  const uid = uidFor('ph', phone.replace(/\D/g, ''))
  const saved = await upsertProfile({ uid, provider: 'phone' }).catch(() => null)
  const claim = await claimPhone(uid, phone).catch(() => null)
  const profile = { name: saved?.name || '', phone, photo_url: safeImage(saved?.photo_url), authId: '' }
  const session = issueSession({ uid, phone, provider: 'phone' })

  const ownerProof = phoneProven ? issueOwnerPhoneProof(phone) : ''
  return sessionResponse({ ok: true, phone, profile, ownerProof, uid, session, verified: Boolean(claim?.ok) })
}
