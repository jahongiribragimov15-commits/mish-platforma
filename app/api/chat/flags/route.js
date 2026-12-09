import { supaFetch } from '@/lib/telegramServer'
import { getIdentity, fail, secureServer, rateLimit, isId } from '@/lib/server/session'
import { rows, FLAG_TABLES, PIN_LIMIT, SAVED_ID } from '@/lib/server/chat'
import { membership, GROUP_ID } from '@/lib/server/groups'

export const dynamic = 'force-dynamic'

// v18: чатни юқорига мустаҳкамлаш ва яшириш.
// POST { listingId, peer, action: 'pin' | 'unpin' | 'hide' | 'unhide' }
// Белгилар фақат эгасига тегишли: суҳбатдош буни билмайди.

const enc = encodeURIComponent
const notReady = (text) => /PGRST205|PGRST204|42P01|schema cache|does not exist|Could not find/i.test(text || '')

async function dbFail(res) {
  const text = res ? await res.text().catch(() => '') : ''
  return notReady(text) ? fail('flags_not_ready', 503) : fail('db_error', 502)
}

export async function POST(req) {
  if (!secureServer()) return fail('not_configured', 503)
  const me = await getIdentity(req)
  if (!me) return fail('auth', 401)
  if (!(await rateLimit('chat-flags:' + me.uid, 60, 60000))) return fail('too_many', 429)
  const b = await req.json().catch(() => ({}))
  const listingId = String(b.listingId || '')
  const action = String(b.action || '')
  // v1.2: «Shaxsiy seyf»ни ҳам мустаҳкамлаш мумкин (фақат pin/unpin; белги эгасининг ўз uid'и билан сақланади).
  const saved = listingId === SAVED_ID
  const peer = saved ? me.uid : String(b.peer || '')
  if (!isId(listingId) || !isId(peer) || (!saved && peer === me.uid)) return fail('bad_input')
  if (!['pin', 'unpin', 'hide', 'unhide'].includes(action) || (saved && !['pin', 'unpin'].includes(action))) return fail('bad_input')

  const where = `owner_uid=eq.${enc(me.uid)}&listing_id=eq.${enc(listingId)}&peer_uid=eq.${enc(peer)}`
  const remove = (table) => supaFetch(`/${table}?${where}`, { method: 'DELETE' }).catch(() => null)
  const add = (table) => supaFetch(`/${table}?on_conflict=owner_uid,listing_id,peer_uid`, {
    method: 'POST',
    headers: { Prefer: 'resolution=merge-duplicates,return=minimal' },
    body: JSON.stringify({ owner_uid: me.uid, listing_id: listingId, peer_uid: peer, created_at: new Date().toISOString() }),
  }).catch(() => null)

  try {
    if ((action === 'pin' || action === 'hide') && listingId === GROUP_ID) {
      // v1.2: гуруҳ — фақат аъзоси белгилай олади.
      if (!(await membership(peer, me.uid).catch(() => null))) return fail('not_found', 404)
    } else if ((action === 'pin' || action === 'hide') && !saved) {
      // Фақат ҳақиқатан мавжуд суҳбатни белгилаш мумкин.
      const between = `or=(and(sender_uid.eq.${enc(me.uid)},receiver_uid.eq.${enc(peer)}),and(sender_uid.eq.${enc(peer)},receiver_uid.eq.${enc(me.uid)}))`
      const exists = await rows(`/messages?listing_id=eq.${enc(listingId)}&${between}&select=id&limit=1`)
      if (!exists.length) return fail('not_found', 404)
    }

    if (action === 'pin') {
      const pinned = await rows(`/${FLAG_TABLES.pin}?owner_uid=eq.${enc(me.uid)}&select=listing_id,peer_uid&limit=20`).catch(() => null)
      if (pinned === null) return fail('flags_not_ready', 503)
      const already = pinned.some((x) => x.listing_id === listingId && x.peer_uid === peer)
      if (!already && pinned.length >= PIN_LIMIT) return fail('pin_limit', 409, { limit: PIN_LIMIT })
      const r = await add(FLAG_TABLES.pin)
      if (!r?.ok) return dbFail(r)
    } else if (action === 'unpin') {
      const r = await remove(FLAG_TABLES.pin)
      if (!r?.ok) return dbFail(r)
    } else if (action === 'hide') {
      // Яширилган чат мустаҳкамланганлар орасида қолмайди.
      const r = await add(FLAG_TABLES.hide)
      if (!r?.ok) return dbFail(r)
      await remove(FLAG_TABLES.pin)
    } else {
      const r = await remove(FLAG_TABLES.hide)
      if (!r?.ok) return dbFail(r)
    }
    return Response.json({ ok: true, action })
  } catch {
    return fail('db_error', 502)
  }
}
