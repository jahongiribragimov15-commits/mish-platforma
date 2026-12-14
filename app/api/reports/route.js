import crypto from 'crypto'
import { supaFetch } from '@/lib/telegramServer'
import { getIdentity, fail, secureServer, rateLimit, isId, clip, clientIp } from '@/lib/server/session'

export const dynamic = 'force-dynamic'

const REASONS = ['spam', 'fraud', 'offensive', 'prohibited', 'wrong', 'other']
const TYPES = ['listing', 'shop', 'message', 'user', 'ai']
const AI_PLACES = ['chat', 'fill', 'support']

const one = async (path) => {
  const r = await supaFetch(path)
  return r?.ok ? (await r.json())[0] || null : null
}

// 🚩 Шикоят: эълон, дўкон, чат хабари, фойдаланувчи ёки AI жавоби. Админ панелида кўриб чиқилади.
// { type, id, reason, details };  AI учун id ўрнига context: { place, question, answer }
export async function POST(req) {
  if (!secureServer()) return fail('not_configured', 503)
  const me = await getIdentity(req)
  const who = me?.uid || 'ip:' + crypto.createHash('sha256').update(clientIp(req)).digest('hex').slice(0, 16)
  if (!(await rateLimit('report:' + who, 20, 3600000))) return fail('too_many', 429)
  const b = await req.json().catch(() => ({}))
  const type = String(b.type || '')
  const ai = type === 'ai' ? { place: AI_PLACES.includes(b.context?.place) ? b.context.place : 'chat', question: clip(b.context?.question, 500), answer: clip(b.context?.answer, 3000) } : null
  if (ai && !ai.answer) return fail('bad_input')
  // AI жавоби базада сақланмайди: нишон — жавоб матнининг изи (бир хил жавобга шикоятлар битта гуруҳ бўлади).
  const target = ai ? 'ai-' + crypto.createHash('sha256').update(ai.question + '\n' + ai.answer).digest('hex').slice(0, 24) : String(b.id || '')
  const reason = REASONS.includes(b.reason) ? b.reason : 'other'
  if (!TYPES.includes(type) || !isId(target.replace(/[.:]/g, '_'))) return fail('bad_input')
  if (!(await rateLimit(`report:${who}:${type}:${target}`, 1, 86400000))) return Response.json({ ok: true, duplicate: true })

  try {
    let targetUid = ''
    let listingId = null
    if (type === 'listing') {
      const l = await one(`/listings?id=eq.${encodeURIComponent(target)}&select=id,owner_key,owner_auth_id&limit=1`)
      if (!l) return fail('not_found', 404)
      listingId = l.id
      targetUid = l.owner_key || (l.owner_auth_id ? 'sb_' + l.owner_auth_id : '')
    } else if (type === 'shop') {
      const s = await one(`/shops?id=eq.${encodeURIComponent(target)}&select=owner_key&limit=1`)
      if (!s) return fail('not_found', 404)
      targetUid = s.owner_key
    } else if (type === 'message') {
      // Фақат ўзига келган хабар устидан шикоят қилиш мумкин.
      if (!me) return fail('auth', 401)
      if (!/^[0-9a-f-]{36}$/i.test(target)) return fail('bad_input')
      const m = await one(`/messages?id=eq.${target}&receiver_uid=eq.${encodeURIComponent(me.uid)}&select=*&limit=1`)
      if (!m) return fail('not_found', 404)
      targetUid = m.sender_uid
      // Хабар кейин ўчирилса ҳам, файли ва манзили далил сифатида қолади (lib/server/messageDelete.js).
      b.details = [m.media_url || m.voice_url, clip(m.body, 300), b.details].filter(Boolean).join(' | ')
    } else if (type === 'user') {
      targetUid = target
    }
    if (me && targetUid === me.uid) return fail('self')

    const r = await supaFetch('/reports', {
      method: 'POST',
      body: JSON.stringify({
        listing_id: listingId,
        // Жадвал 'ai' турини билмайди: 'message' деб ёзилади, «ai-» нишони билан ажратилади (хабарларники — uuid).
        target_type: ai ? 'message' : type,
        target_id: target,
        target_uid: targetUid || null,
        reporter_uid: me?.uid || null,
        reason,
        details: (ai
          ? [clip(b.details, 500), `[${ai.place}]`, ai.question && '❓ ' + ai.question, '🤖 ' + ai.answer].filter(Boolean).join('\n')
          : clip(b.details, 500)) || null,
      }),
    })
    if (!r?.ok) return fail('db_error', 502)
    return Response.json({ ok: true })
  } catch {
    return fail('db_error', 502)
  }
}
