import { supaFetch } from '@/lib/telegramServer'
import { getIdentity, fail, secureServer, rateLimit } from '@/lib/server/session'
import { verifyAdmin } from '@/lib/ownerServer'
import { SUPPORT_ID, SUPPORT_UID, SUPPORT_TITLE, AI_NAME, supportReply } from '@/lib/server/support'

export const dynamic = 'force-dynamic'
export const maxDuration = 30

const enc = encodeURIComponent
const missingColumn = (text) => /PGRST204|Could not find the|column .* does not exist/i.test(text || '')

// POST { action: 'ai', lang } — фойдаланувчининг охирги «🆘 Qo'llab-quvvatlash» хабарига AI жавоби.
// Админ яқинда жавоб берган бўлса ёки охирги хабар аллақачон жавобланган бўлса — ҳеч нарса қилинмайди.
export async function POST(req) {
  if (!secureServer()) return fail('not_configured', 503)
  const me = await getIdentity(req)
  if (!me) return fail('auth', 401)
  if (!(await rateLimit('support-ai:' + me.uid, 8, 60000))) return fail('too_many', 429)
  const b = await req.json().catch(() => ({}))
  if (b.action !== 'ai') return fail('bad_input')
  const lang = ['lat', 'cyr', 'ru', 'en'].includes(b.lang) ? b.lang : 'lat'
  try {
    const r = await supaFetch(`/messages?listing_id=eq.${SUPPORT_ID}&sender_uid=eq.${enc(me.uid)}&receiver_uid=eq.${SUPPORT_UID}&select=body,sender_name,created_at&order=created_at.desc&limit=3`)
    const mine = r?.ok ? await r.json() : []
    if (!mine.length) return Response.json({ ok: true, skipped: 'empty' })
    // Охирги 3 та хабар бирга — савол бир неча қисмга бўлиб ёзилган бўлиши мумкин.
    const question = mine.map((m) => m.body).filter(Boolean).reverse().join('\n')
    const out = await supportReply(me.uid, question, lang)
    if (out.skip) return Response.json({ ok: true, skipped: out.skip })
    const row = {
      listing_id: SUPPORT_ID,
      listing_title: SUPPORT_TITLE,
      sender_uid: SUPPORT_UID,
      receiver_uid: me.uid,
      sender_name: AI_NAME,
      receiver_name: mine[0].sender_name || '',
      body: out.reply,
      via: 'ai',
    }
    const insert = (data) => supaFetch('/messages', { method: 'POST', body: JSON.stringify(data) })
    let w = await insert(row)
    if (!w?.ok && missingColumn(await w?.text().catch(() => ''))) { delete row.via; w = await insert(row) }
    if (!w?.ok) return fail('db_error', 502)
    return Response.json({ ok: true, replied: true })
  } catch {
    return fail('db_error', 502)
  }
}

// GET — админ учун: «🆘 Qo'llab-quvvatlash» ёзишмалари рўйхати (админ панелидаги «Support» бўлими).
export async function GET(req) {
  if (!secureServer()) return fail('not_configured', 503)
  const me = await getIdentity(req)
  if (!me || !(await verifyAdmin(req, me))) return fail('forbidden', 403)
  try {
    const r = await supaFetch(`/messages?listing_id=eq.${SUPPORT_ID}&select=sender_uid,receiver_uid,sender_name,receiver_name,body,created_at,read_at,via&order=created_at.desc&limit=500`)
    if (!r?.ok) return fail('db_error', 502)
    const by = new Map()
    for (const m of await r.json()) {
      const user = m.sender_uid === SUPPORT_UID ? m.receiver_uid : m.sender_uid
      if (!by.has(user)) by.set(user, { uid: user, name: '', last: m.body, at: m.created_at, unread: 0, answered: m.sender_uid === SUPPORT_UID && m.via !== 'ai' })
      const t = by.get(user)
      if (!t.name) t.name = (m.sender_uid === SUPPORT_UID ? m.receiver_name : m.sender_name) || ''
      if (m.sender_uid !== SUPPORT_UID && !m.read_at) t.unread++
    }
    return Response.json({ ok: true, threads: [...by.values()] })
  } catch {
    return fail('db_error', 502)
  }
}
