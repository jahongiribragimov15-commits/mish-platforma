import { supaFetch } from '@/lib/telegramServer'
import { getIdentity, fail, secureServer, rateLimit } from '@/lib/server/session'
import { rows, summarizeReactions } from '@/lib/server/chat'
import { isBlockedBetween } from '@/lib/server/blocks'
import { REACTIONS, isSingleEmoji } from '@/lib/reactions'

export const dynamic = 'force-dynamic'

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
const notReady = (text) => /PGRST205|PGRST204|42P01|schema cache|does not exist|Could not find/i.test(text || '')

// v19.1: хабарга реакция — { id, emoji }. Ҳар одам ҳар хабарга биттадан: бошқасини босса — алмашади,
// ўшанинг ўзини яна босса — олиб ташланади. Фақат суҳбат иштирокчилари.
export async function POST(req) {
  if (!secureServer()) return fail('not_configured', 503)
  const me = await getIdentity(req)
  if (!me) return fail('auth', 401)
  if (!(await rateLimit('react:' + me.uid, 60, 60000))) return fail('too_many', 429)
  const b = await req.json().catch(() => ({}))
  const id = String(b.id || '')
  const emoji = String(b.emoji || '')
  if (!UUID_RE.test(id) || !(REACTIONS.includes(emoji) || isSingleEmoji(emoji))) return fail('bad_input')
  const enc = encodeURIComponent

  try {
    const m = (await rows(`/messages?id=eq.${id}&select=id,sender_uid,receiver_uid&limit=1`))[0]
    if (!m || (m.sender_uid !== me.uid && m.receiver_uid !== me.uid)) return fail('not_found', 404)
    const other = m.sender_uid === me.uid ? m.receiver_uid : m.sender_uid
    const block = await isBlockedBetween(me.uid, other)
    if (block.mine) return fail('you_blocked', 403)
    if (block.theirs) return fail('blocked', 403)

    const cur = await supaFetch(`/message_reactions?message_id=eq.${id}&uid=eq.${enc(me.uid)}&select=emoji&limit=1`)
    if (!cur?.ok) {
      const text = cur ? await cur.text().catch(() => '') : ''
      return notReady(text) ? fail('react_not_ready', 503) : fail('db_error', 502)
    }
    const had = (await cur.json())[0]?.emoji
    const write = had === emoji
      ? await supaFetch(`/message_reactions?message_id=eq.${id}&uid=eq.${enc(me.uid)}`, { method: 'DELETE' })
      : await supaFetch('/message_reactions?on_conflict=message_id,uid', {
          method: 'POST',
          headers: { Prefer: 'resolution=merge-duplicates,return=minimal' },
          body: JSON.stringify([{ message_id: id, uid: me.uid, emoji, created_at: new Date().toISOString() }]),
        })
    if (!write?.ok) return fail('db_error', 502)
    const all = await rows(`/message_reactions?message_id=eq.${id}&select=uid,emoji&limit=500`)
    return Response.json({ ok: true, reactions: summarizeReactions(all, me.uid) })
  } catch {
    return fail('db_error', 502)
  }
}
