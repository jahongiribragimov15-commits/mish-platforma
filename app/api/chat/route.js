import { supaFetch } from '@/lib/telegramServer'
import { verifiedFlags } from '@/lib/server/socialVerify'
import { getIdentity, fail, secureServer, rateLimit, isId, clip } from '@/lib/server/session'
import { getProfile } from '@/lib/server/profiles'
import { rows, notifyTelegram, readContent, pubMessage, readFlags, threadKey, readReactions, readQuotes, senderLabel, FLAG_TABLES, DIRECT_ID, SAVED_ID } from '@/lib/server/chat'
import { blockedBy, isBlockedBetween } from '@/lib/server/blocks'
import { vaultState } from '@/lib/server/vault'

export const dynamic = 'force-dynamic'

const missingColumn = (text) => /PGRST204|Could not find the|column .* does not exist/i.test(text || '')
const fullName = (p) => [p.first_name, p.last_name].filter(Boolean).join(' ') || p.name || ''

// Суҳбатдош: дўкон (мижоз дўкон билан ёзишаётган бўлса) ёки профил — аватар, тасдиқ, ижтимоий тармоқлар.
// Профил маълумоти фақат ёзишма бор, суҳбатдош эълон эгаси ёки (v17) @username'и очиқ бўлганда берилади.
async function peerInfo(listingId, peer, me, hasMessages) {
  let p = null
  if (listingId.startsWith('shop-')) {
    const id = encodeURIComponent(listingId.slice(5))
    const shop = (await rows(`/shops?id=eq.${id}&select=*&limit=1`).catch(() => []))[0]
    if (shop && shop.owner_key !== me) {
      return { kind: 'shop', name: shop.name, photo: shop.logo || '', verified: !!shop.verified, slug: shop.slug, username: shop.username || '', socials: { telegram: shop.telegram || '', instagram: shop.instagram || '', whatsapp: shop.whatsapp || '' } }
    }
  } else if (listingId === DIRECT_ID) {
    p = (await rows(`/profiles?uid=eq.${encodeURIComponent(peer)}&select=*&limit=1`).catch(() => []))[0]
    if (!p || (!hasMessages && !p.username)) return null
  } else if (!hasMessages) {
    const own = await rows(`/listings?id=eq.${listingId}&owner_key=eq.${encodeURIComponent(peer)}&select=id&limit=1`).catch(() => [])
    if (!own.length) return null
  }
  if (!p) p = (await rows(`/profiles?uid=eq.${encodeURIComponent(peer)}&select=*&limit=1`).catch(() => []))[0]
  if (!p) return null
  const photo = p.photo_url && !String(p.photo_url).includes('api.telegram.org') ? p.photo_url : ''
  return { kind: 'user', name: fullName(p), photo, verified: !!p.is_verified, username: p.username || '', socials: { telegram: p.telegram || '', instagram: p.instagram || '', whatsapp: p.whatsapp || '', verified: verifiedFlags(p) } }
}

const between = (a, b) => `or=(and(sender_uid.eq.${a},receiver_uid.eq.${b}),and(sender_uid.eq.${b},receiver_uid.eq.${a}))`

async function guard(req) {
  if (!secureServer()) return { error: fail('not_configured', 503) }
  const me = await getIdentity(req)
  return me ? { me } : { error: fail('auth', 401) }
}

// v17: «Shaxsiy seyf» охирги хабари (рўйхатнинг энг юқорисида). Жадвал йўқ бўлса — бўш.
// v18: PIN қўйилган ва seyf ёпиқ бўлса, мазмуни кўрсатилмайди (фақат вақти).
async function savedPreview(uid, vault) {
  const r = await supaFetch(`/saved_messages?owner_uid=eq.${encodeURIComponent(uid)}&select=body,voice_url,media_kind,fwd_listing_title,created_at&order=created_at.desc&limit=1`).catch(() => null)
  if (!r?.ok) return { ready: false }
  const m = (await r.json())[0]
  if (!m) return { ready: true }
  if (vault?.pin && !vault.open) return { ready: true, locked: true, at: m.created_at }
  return { ready: true, last: m.body || m.fwd_listing_title || '', lastKind: m.media_kind || (m.voice_url ? 'voice' : m.fwd_listing_title ? 'listing' : ''), at: m.created_at }
}

// ?listing=..&peer=..  → суҳбат хабарлари;  параметрсиз → суҳбатлар рўйхати ва ўқилмаганлар сони.
export async function GET(req) {
  const { me, error } = await guard(req)
  if (error) return error
  const q = new URL(req.url).searchParams
  const listing = q.get('listing')
  const peer = q.get('peer')
  try {
    if (listing) {
      if (!isId(listing) || !isId(peer) || listing === SAVED_ID) return fail('bad_input')
      // Блокланган фойдаланувчи хабарлари кўрсатилмайди.
      if ((await isBlockedBetween(me.uid, peer)).mine) return Response.json({ ok: true, messages: [], blocked: true })
      const list = await rows(`/messages?listing_id=eq.${listing}&${between(me.uid, peer)}&select=*&order=created_at.desc&limit=200`)
      if (list.some((m) => m.receiver_uid === me.uid && !m.read_at)) {
        await supaFetch(`/messages?listing_id=eq.${listing}&sender_uid=eq.${peer}&receiver_uid=eq.${me.uid}&read_at=is.null`, {
          method: 'PATCH', body: JSON.stringify({ read_at: new Date().toISOString() }),
        })
      }
      const info = q.get('info') ? await peerInfo(listing, peer, me.uid, list.length > 0).catch(() => null) : undefined
      const reacts = await readReactions(list.map((m) => m.id), me.uid).catch(() => ({}))
      const quotes = await readQuotes(list, me.uid).catch(() => ({}))
      return Response.json({ ok: true, messages: list.reverse().map((m) => pubMessage(m, me.uid, reacts[m.id] || [], quotes)), ...(info !== undefined ? { peer: info } : {}) })
    }

    // v18: ?hidden=1 — фақат яширин чатлар (PIN бўлса, аввал seyf очилган бўлиши керак).
    const wantHidden = q.get('hidden') === '1'
    const [all, vault, hiddenFlags, pinnedFlags, blocked] = await Promise.all([
      rows(`/messages?or=(sender_uid.eq.${me.uid},receiver_uid.eq.${me.uid})&select=*&order=created_at.desc&limit=500`),
      vaultState(req, me.uid).catch(() => ({ ready: false, pin: false, open: true })),
      readFlags(FLAG_TABLES.hide, me.uid),
      readFlags(FLAG_TABLES.pin, me.uid),
      blockedBy(me.uid),
    ])
    if (wantHidden && !vault.open) return fail('vault_locked', 403)
    const saved = wantHidden ? null : await savedPreview(me.uid, vault)
    const skip = new Set(blocked.map((b) => b.blocked_uid))
    const threads = new Map()
    for (const m of all) {
      const mine = m.sender_uid === me.uid
      const other = mine ? m.receiver_uid : m.sender_uid
      if (skip.has(other)) continue
      const key = threadKey(m.listing_id, other)
      // Яширилган чат асосий рўйхатда умуман кўринмайди (ўқилмаганлар сонида ҳам).
      if (hiddenFlags.map.has(key) !== wantHidden) continue
      if (!threads.has(key)) {
        threads.set(key, {
          listingId: m.listing_id, peer: other, title: m.listing_title || '', peerName: '',
          last: m.body, lastKind: m.media_kind || (m.voice_url ? 'voice' : ''), at: m.created_at, unread: 0,
          pinned: pinnedFlags.map.get(key) || '', hidden: wantHidden,
        })
      }
      const t = threads.get(key)
      if (!t.peerName) t.peerName = (mine ? m.receiver_name : m.sender_name) || ''
      if (!mine && !m.read_at) t.unread++
    }
    // Мустаҳкамланганлар доим тепада (охирги мустаҳкамлангани биринчи), қолганлари — охирги хабар бўйича.
    const list = [...threads.values()].sort((a, b) => (b.pinned ? 1 : 0) - (a.pinned ? 1 : 0) || (b.pinned && a.pinned ? Date.parse(b.pinned) - Date.parse(a.pinned) : 0))
    return Response.json({
      ok: true,
      threads: list,
      unread: list.reduce((n, t) => n + t.unread, 0),
      saved,
      vault: { ready: vault.ready, pin: vault.pin, open: vault.open },
      flags: hiddenFlags.ready && pinnedFlags.ready,
    })
  } catch {
    return fail('db_error', 502)
  }
}

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

export async function POST(req) {
  const { me, error } = await guard(req)
  if (error) return error
  if (!(await rateLimit('chat:' + me.uid, 30, 60000))) return fail('too_many', 429)
  const b = await req.json().catch(() => ({}))
  const listingId = String(b.listingId || '')
  // v19.1: { forward: <хабар id> } — иштирок этган суҳбатдаги хабарни шу чатга узатиш («Uzatildi: @username»).
  let content
  let fwdName = ''
  if (b.forward) {
    const fid = String(b.forward)
    if (!UUID_RE.test(fid) || !isId(listingId) || listingId === SAVED_ID) return fail('bad_input')
    const src = (await rows(`/messages?id=eq.${fid}&select=*&limit=1`).catch(() => []))[0]
    if (!src || (src.sender_uid !== me.uid && src.receiver_uid !== me.uid)) return fail('not_found', 404)
    // Мазмун базадаги тасдиқланган қийматлардан нусхаланади (файл манзили қайта текширилмайди — у аввал текширилган).
    content = {
      text: src.body || '', voice: src.voice_url || '', peaks: src.voice_peaks || '', media: src.media_url ? {} : null,
      columns: {
        body: src.body || '',
        ...(src.voice_url ? { voice_url: src.voice_url, voice_seconds: src.voice_seconds || 0 } : {}),
        ...(src.voice_peaks ? { voice_peaks: src.voice_peaks } : {}),
        ...(src.media_url ? { media_url: src.media_url, media_kind: src.media_kind, media_name: src.media_name, media_size: src.media_size, media_meta: src.media_meta || {} } : {}),
      },
    }
    fwdName = clip(await senderLabel(src), 80) || 'MIŞ'
  } else content = readContent(b, me.uid)
  if (!isId(listingId) || listingId === SAVED_ID || content.bad) return fail('bad_input')
  const { voice, media, peaks } = content

  try {
    let receiver = ''
    let title = ''
    let receiverName = ''
    if (listingId === DIRECT_ID) {
      // v17: шахсий ёзишма — @username'и очиқ одамга ёки аввал ёзишган одамга.
      const peer = String(b.peer || '')
      if (!isId(peer) || peer === me.uid) return fail('bad_input')
      const p = await getProfile(peer)
      if (!p) return fail('no_owner')
      if (!p.username) {
        const prev = await rows(`/messages?listing_id=eq.${DIRECT_ID}&${between(me.uid, peer)}&select=id&limit=1`)
        if (!prev.length) return fail('forbidden', 403)
      }
      receiver = peer
      receiverName = fullName(p) || (p.username ? '@' + p.username : '')
    } else {
      // «shop-<id>» — дўкон билан суҳбат.
      let l
      if (listingId.startsWith('shop-')) {
        const shop = (await rows(`/shops?id=eq.${encodeURIComponent(listingId.slice(5))}&select=owner_key,name&limit=1`))[0]
        l = shop && { owner_key: shop.owner_key, name: shop.name, profession: '🏪 ' + shop.name }
      } else l = (await rows(`/listings?id=eq.${listingId}&select=*&limit=1`))[0]
      const seller = l ? l.owner_key || (l.owner_auth_id ? 'sb_' + l.owner_auth_id : '') : ''

      receiver = seller
      if (!seller || seller === me.uid) {
        // Сотувчи (ёки эълон ўчирилган бўлса) фақат аввал ўзига ёзган одамга жавоб бера олади.
        const peer = String(b.peer || '')
        if (!isId(peer) || peer === me.uid) return fail(l && !seller ? 'no_owner' : 'bad_input')
        const prev = await rows(`/messages?listing_id=eq.${listingId}&sender_uid=eq.${peer}&receiver_uid=eq.${me.uid}&select=*&limit=1`)
        if (!prev.length) return fail(l && !seller ? 'no_owner' : 'forbidden', 403)
        receiver = peer
        title = prev[0].listing_title || ''
        receiverName = prev[0].sender_name || ''
      } else {
        const car = [l.car_brand, l.car_model, l.car_year].filter(Boolean).join(' ')
        title = car || l.profession || [l.rooms ? l.rooms + ' xonali uy' : '', l.district].filter(Boolean).join(' — ') || l.name
        receiverName = l.name
      }
    }

    const profile = await getProfile(me.uid)
    if (profile?.blocked) return fail('banned', 403)
    const block = await isBlockedBetween(me.uid, receiver)
    if (block.mine) return fail('you_blocked', 403)
    if (block.theirs) return fail('blocked', 403)
    // Қисқа вақтдаги кетма-кет хабарлар учун битта Telegram билдиришнома етарли.
    const since = encodeURIComponent(new Date(Date.now() - 60000).toISOString())
    const recent = await rows(`/messages?listing_id=eq.${listingId}&sender_uid=eq.${me.uid}&receiver_uid=eq.${receiver}&read_at=is.null&created_at=gt.${since}&select=id&limit=1`)

    // v19.2: жавоб — иқтибос қилинган хабар айнан шу суҳбатдан бўлиши шарт.
    let replyId = ''
    if (b.replyTo) {
      replyId = String(b.replyTo)
      const src = UUID_RE.test(replyId) ? (await rows(`/messages?id=eq.${replyId}&select=listing_id,sender_uid,receiver_uid&limit=1`).catch(() => []))[0] : null
      const pair = src && ((src.sender_uid === me.uid && src.receiver_uid === receiver) || (src.sender_uid === receiver && src.receiver_uid === me.uid))
      if (!pair || src.listing_id !== listingId) return fail('bad_input')
    }

    const row = {
      listing_id: listingId,
      listing_title: clip(title, 120),
      sender_uid: me.uid,
      receiver_uid: receiver,
      sender_name: clip(profile?.name || b.senderName, 80) || 'MIŞ',
      receiver_name: clip(receiverName, 80),
      ...content.columns,
      ...(fwdName ? { fwd_name: fwdName } : {}),
      ...(replyId ? { reply_to_id: replyId } : {}),
    }
    const insert = (data) => supaFetch('/messages', { method: 'POST', body: JSON.stringify(data) })
    let r = await insert(row)
    if (!r?.ok) {
      const errText = r ? await r.text().catch(() => '') : ''
      // supabase_v14.sql ҳали ишга туширилмаган: овоз тўлқинсиз кетади, файл эса аниқ хато қайтаради.
      // supabase_v19_1.sql ҳали ишга туширилмаган: белгисиз узатмаймиз.
      if (fwdName && missingColumn(errText)) return fail('forward_not_ready', 503)
      // supabase_v19_2.sql ҳали ишга туширилмаган: иқтибоссиз жавоб юборилмайди.
      if (replyId && missingColumn(errText)) return fail('reply_not_ready', 503)
      if (media && (missingColumn(errText) || /messages_body_check/.test(errText))) return fail('media_not_ready', 503)
      if (peaks && missingColumn(errText)) { delete row.voice_peaks; r = await insert(row) }
    }
    if (!r?.ok) return fail(media ? 'media_not_ready' : voice ? 'voice_not_ready' : 'db_error', 502)
    const notified = recent.length ? false : await notifyTelegram(receiver).catch(() => false)
    return Response.json({ ok: true, peer: receiver, notified })
  } catch {
    return fail('db_error', 502)
  }
}

// v18: ўзи юборган хабарни таҳрирлаш (48 соат ичида). { id, body } → «tahrirlangan» белгиси.
const EDIT_HOURS = 48

export async function PATCH(req) {
  const { me, error } = await guard(req)
  if (error) return error
  if (!(await rateLimit('chat-edit:' + me.uid, 30, 60000))) return fail('too_many', 429)
  const b = await req.json().catch(() => ({}))
  const id = String(b.id || '')
  const body = clip(b.body, 1500)
  if (!UUID_RE.test(id)) return fail('bad_input')
  try {
    const m = (await rows(`/messages?id=eq.${id}&select=*&limit=1`))[0]
    // Фақат юборувчининг ўзи; овозли хабар матнсиз — таҳрирланмайди.
    if (!m || m.sender_uid !== me.uid) return fail('not_found', 404)
    if (!body && !m.media_url) return fail('bad_input')
    if (m.voice_url && !m.body) return fail('bad_input')
    if (Date.now() - Date.parse(m.created_at) > EDIT_HOURS * 3600000) return fail('edit_expired', 403)
    if (body === (m.body || '')) return Response.json({ ok: true, message: pubMessage(m, me.uid) })
    const block = await isBlockedBetween(me.uid, m.receiver_uid)
    if (block.mine) return fail('you_blocked', 403)
    if (block.theirs) return fail('blocked', 403)
    const r = await supaFetch(`/messages?id=eq.${id}&sender_uid=eq.${encodeURIComponent(me.uid)}`, {
      method: 'PATCH',
      headers: { Prefer: 'return=representation' },
      body: JSON.stringify({ body, edited_at: new Date().toISOString() }),
    })
    if (!r?.ok) {
      const text = r ? await r.text().catch(() => '') : ''
      return missingColumn(text) ? fail('edit_not_ready', 503) : fail('db_error', 502)
    }
    const row = (await r.json())[0]
    return row ? Response.json({ ok: true, message: pubMessage(row, me.uid) }) : fail('not_found', 404)
  } catch {
    return fail('db_error', 502)
  }
}
