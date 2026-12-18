import { after } from 'next/server'
import { supaFetch } from '@/lib/telegramServer'
import { verifiedFlags } from '@/lib/server/socialVerify'
import { getIdentity, fail, secureServer, rateLimit, isId, clip } from '@/lib/server/session'
import { getProfile } from '@/lib/server/profiles'
import { formatPrice } from '@/lib/format'
import { rows, readContent, checkMedia, pubMessage, readFlags, threadKey, readReactions, readQuotes, senderLabel, FLAG_TABLES, DIRECT_ID, SAVED_ID } from '@/lib/server/chat'
import { blockedBy, isBlockedBetween } from '@/lib/server/blocks'
import { notifyMessage } from '@/lib/server/notify'
import { dropMessageFiles } from '@/lib/server/messageDelete'
import { touchPresence } from '@/lib/server/presence'
import { vaultState } from '@/lib/server/vault'
import { groupThreads, GROUP_ID } from '@/lib/server/groups'
import { verifyAdmin } from '@/lib/ownerServer'
import { SUPPORT_ID, SUPPORT_UID, SUPPORT_TITLE, SUPPORT_NAME, notifyAdmins } from '@/lib/server/support'

export const dynamic = 'force-dynamic'
// v1.2: қўллаб-қувватлаш хабарида админга Telegram билдиришномаси вақт олиши мумкин.
export const maxDuration = 30

// v1.6: хабар id'сини қурилма беради. Жавоб йўлда йўқолиб, ўша хабар қайта юборилса — янгиси яратилмайди.
const clientId = (b) => (UUID_RE.test(String(b.clientId || '')) ? String(b.clientId).toLowerCase() : '')
async function insertMessage(row) {
  const r = await supaFetch('/messages', { method: 'POST', headers: { Prefer: 'return=representation' }, body: JSON.stringify(row) })
  if (r?.ok) return { saved: (await r.json())[0] || row }
  const text = r ? await r.text().catch(() => '') : ''
  if (row.id && /23505|duplicate key/.test(text)) {
    const old = (await rows(`/messages?id=eq.${row.id}&select=*&limit=1`))[0]
    // Бегона хабар id'си бўлса — рад этилади.
    if (old && old.sender_uid === row.sender_uid && old.receiver_uid === row.receiver_uid && old.listing_id === row.listing_id) return { saved: old, repeat: true }
  }
  return { text }
}

const missingColumn = (text) => /PGRST204|Could not find the|column .* does not exist/i.test(text || '')
const fullName = (p) => [p.first_name, p.last_name].filter(Boolean).join(' ') || p.name || ''

// Суҳбатдош: дўкон (мижоз дўкон билан ёзишаётган бўлса) ёки профил — аватар, тасдиқ, ижтимоий тармоқлар.
// Профил маълумоти фақат ёзишма бор, суҳбатдош эълон эгаси ёки (v17) @username'и очиқ бўлганда берилади.
async function peerInfo(listingId, peer, me, hasMessages) {
  let p = null
  // v1.2: фойдаланувчи учун суҳбатдош — «MIŞ Support» (расмий, тасдиқланган).
  if (peer === SUPPORT_UID) return { kind: 'support', name: SUPPORT_NAME, photo: '', verified: true, username: '', socials: null }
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

// v1.4: эълон чати учун — нарх таклифи қилиш мумкинми ва сотувчининг манзили (юбориш учун тайёр).
async function dealInfo(listingId, me) {
  if (listingId === DIRECT_ID || listingId === SUPPORT_ID || listingId.startsWith('shop-')) return null
  const l = (await rows(`/listings?id=eq.${listingId}&select=*&limit=1`))[0]
  if (!l) return null
  const seller = l.owner_key || (l.owner_auth_id ? 'sb_' + l.owner_auth_id : '')
  if (!seller) return null
  const mine = seller === me
  return {
    mine,
    price: Number(l.price) || 0,
    currency: l.currency === '$' ? '$' : "so'm",
    point: mine && l.latitude != null ? { lat: Number(l.latitude), lng: Number(l.longitude), landmark: String(l.attrs?.landmark || '') } : null,
  }
}

// v1.4: нарх таклифи. { offer: { amount, replyTo? } } — таклиф ёки «бошқа нарх»; { accept: id } — розилик.
// Ҳамма қоида серверда: ким таклиф қила олади, ким жавоб бера олади, бир таклифга бир жавоб.
async function buildDeal(b, { me, listingId, listing, receiver }) {
  if (!listing) return { error: fail('offer_unavailable', 409) }
  const seller = listing.owner_key || (listing.owner_auth_id ? 'sb_' + listing.owner_auth_id : '')
  if (!seller) return { error: fail('offer_unavailable', 409) }
  const ref = String((b.accept ? b.accept : b.offer?.replyTo) || '')
  let src = null
  if (ref) {
    if (!UUID_RE.test(ref)) return { error: fail('bad_input') }
    src = (await rows(`/messages?id=eq.${ref}&select=*&limit=1`))[0]
    if (!src || src.listing_id !== listingId || src.receiver_uid !== me || src.sender_uid !== receiver || src.media_meta?.card?.type !== 'offer') return { error: fail('not_found', 404) }
    const done = await rows(`/messages?listing_id=eq.${listingId}&media_meta->card->>ref=eq.${ref}&select=id&limit=1`)
    if (done.length) return { error: fail('offer_closed', 409) }
  } else if (b.accept || me === seller) return { error: fail('bad_input') }
  const amount = b.accept ? Number(src.media_meta.card.amount) : Math.round(Number(b.offer?.amount))
  if (!(amount > 0 && amount <= 1e13)) return { error: fail('bad_input') }
  const currency = src ? src.media_meta.card.currency : listing.currency === '$' ? '$' : "so'm"
  const type = b.accept ? 'offer_ok' : 'offer'
  const head = b.accept ? '✅ Roziman' : ref ? '💰 Boshqa narx' : '💰 Narx taklifi'
  return {
    columns: {
      body: `${head}: ${formatPrice(amount, currency)}`,
      media_meta: { card: { type, amount, currency, seller: src ? src.media_meta.card.seller : seller, ...(ref ? { ref } : {}) } },
    },
  }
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
      if (!isId(listing) || !isId(peer) || listing === SAVED_ID || listing === GROUP_ID) return fail('bad_input')
      // v1.2: қўллаб-қувватлаш — фойдаланувчи фақат «MIŞ Support» билан; админ эса исталган фойдаланувчи ёзишмасини
      // «MIŞ Support» номидан кўради (админ имзоси ва эга шахси серверда текширилади).
      let viewer = me.uid
      if (listing === SUPPORT_ID && peer !== SUPPORT_UID) {
        if (!(await verifyAdmin(req, me))) return fail('forbidden', 403)
        viewer = SUPPORT_UID
      } else if (listing === SUPPORT_ID || peer === SUPPORT_UID) {
        if (listing !== SUPPORT_ID || peer !== SUPPORT_UID) return fail('bad_input')
      } else if ((await isBlockedBetween(me.uid, peer)).mine) {
        // Блокланган фойдаланувчи хабарлари кўрсатилмайди.
        return Response.json({ ok: true, messages: [], blocked: true })
      }
      const list = await rows(`/messages?listing_id=eq.${listing}&${between(viewer, peer)}&select=*&order=created_at.desc&limit=200`)
      if (list.some((m) => m.receiver_uid === viewer && !m.read_at)) {
        await supaFetch(`/messages?listing_id=eq.${listing}&sender_uid=eq.${peer}&receiver_uid=eq.${viewer}&read_at=is.null`, {
          method: 'PATCH', body: JSON.stringify({ read_at: new Date().toISOString() }),
        })
      }
      const info = q.get('info') ? await peerInfo(listing, peer, me.uid, list.length > 0).catch(() => null) : undefined
      const deal = q.get('info') ? await dealInfo(listing, me.uid).catch(() => null) : undefined
      const reacts = listing === SUPPORT_ID ? {} : await readReactions(list.map((m) => m.id), viewer).catch(() => ({}))
      const quotes = await readQuotes(list, viewer).catch(() => ({}))
      return Response.json({ ok: true, messages: list.reverse().map((m) => pubMessage(m, viewer, reacts[m.id] || [], quotes)), ...(info !== undefined ? { peer: info } : {}), ...(deal !== undefined ? { deal } : {}) })
    }

    // v18: ?hidden=1 — фақат яширин чатлар (PIN бўлса, аввал seyf очилган бўлиши керак).
    const wantHidden = q.get('hidden') === '1'
    after(() => touchPresence(me.uid))
    const [all, vault, hiddenFlags, pinnedFlags, blocked, groups, admin] = await Promise.all([
      rows(`/messages?or=(sender_uid.eq.${me.uid},receiver_uid.eq.${me.uid})&select=*&order=created_at.desc&limit=500`),
      vaultState(req, me.uid).catch(() => ({ ready: false, pin: false, open: true })),
      readFlags(FLAG_TABLES.hide, me.uid),
      readFlags(FLAG_TABLES.pin, me.uid),
      blockedBy(me.uid),
      // v1.2: гуруҳлар ҳам шу рўйхатда (SQL ишга туширилмаган бўлса — бўш).
      groupThreads(me.uid).catch(() => []),
      req.headers.get('x-mish-admin') ? verifyAdmin(req, me).catch(() => false) : false,
    ])
    if (wantHidden && !vault.open) return fail('vault_locked', 403)
    let saved = wantHidden ? null : await savedPreview(me.uid, vault)
    // v1.2: «Shaxsiy seyf» энди доим 1-ўринда эмас — бошқа чатлар каби тартибланади ва уни ўзи «Pin» қилиш мумкин.
    if (saved) saved = { ...saved, pinned: pinnedFlags.map.get(threadKey(SAVED_ID, me.uid)) || '' }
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
      if (m.listing_id === SUPPORT_ID) t.support = true
    }
    for (const g of groups) {
      const key = threadKey(GROUP_ID, g.peer)
      if (hiddenFlags.map.has(key) !== wantHidden) continue
      threads.set(key, { ...g, pinned: pinnedFlags.map.get(key) || '', hidden: wantHidden })
    }
    // Админ: фойдаланувчилардан келган «🆘 Qo'llab-quvvatlash» ёзишмалари (MIŞ Support номидан).
    if (admin && !wantHidden) {
      for (const t of await supportThreads().catch(() => [])) threads.set(threadKey(SUPPORT_ID, t.peer) + '|admin', t)
    }
    // Мустаҳкамланганлар доим тепада (охирги мустаҳкамлангани биринчи), қолганлари — охирги хабар бўйича.
    const list = [...threads.values()].sort((a, b) => (b.pinned ? 1 : 0) - (a.pinned ? 1 : 0) || (b.pinned && a.pinned ? Date.parse(b.pinned) - Date.parse(a.pinned) : Date.parse(b.at) - Date.parse(a.at)))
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
        // Локация узатилса карточкаси билан кетади; нарх таклифи эса фақат матн бўлиб.
        ...(src.media_meta?.card?.type === 'location' ? { media_meta: { card: src.media_meta.card } } : {}),
      },
    }
    fwdName = clip(await senderLabel(src), 80) || 'MIŞ'
  } else if (b.offer || b.accept) {
    // Мазмун қабул қилувчи ва эълон аниқлангач ясалади (buildDeal).
    if (listingId === DIRECT_ID || listingId.startsWith('shop-') || listingId === SUPPORT_ID) return fail('bad_input')
    content = { text: '', voice: '', peaks: '', media: null, columns: {} }
  } else content = readContent(b, me.uid)
  if (!isId(listingId) || listingId === SAVED_ID || listingId === GROUP_ID || content.bad) return fail('bad_input')
  // v1.8.3: файл ичи бўйича текширилади (узатилган хабардаги файл аввал текширилган).
  const badFile = await checkMedia(content, me.uid)
  if (badFile) return fail(badFile, badFile === 'bad_format' ? 415 : 502)
  if (listingId === SUPPORT_ID) {
    if (b.forward || b.location) return fail('bad_input')
    return supportPost(req, me, b, content)
  }
  const { voice, media, peaks } = content

  try {
    let receiver = ''
    let title = ''
    let receiverName = ''
    let listing = null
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
      } else l = listing = (await rows(`/listings?id=eq.${listingId}&select=*&limit=1`))[0]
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

    // v1.6: текширувлар параллел — хабар тезроқ ёзилади.
    const replyId = b.replyTo ? String(b.replyTo) : ''
    const [profile, block, quoted] = await Promise.all([
      getProfile(me.uid),
      isBlockedBetween(me.uid, receiver),
      UUID_RE.test(replyId) ? rows(`/messages?id=eq.${replyId}&select=listing_id,sender_uid,receiver_uid&limit=1`).catch(() => []) : [],
    ])
    if (profile?.blocked) return fail('banned', 403)
    if (block.mine) return fail('you_blocked', 403)
    if (block.theirs) return fail('blocked', 403)

    // v19.2: жавоб — иқтибос қилинган хабар айнан шу суҳбатдан бўлиши шарт.
    if (replyId) {
      const src = quoted[0]
      const pair = src && ((src.sender_uid === me.uid && src.receiver_uid === receiver) || (src.sender_uid === receiver && src.receiver_uid === me.uid))
      if (!pair || src.listing_id !== listingId) return fail('bad_input')
    }

    if (b.offer || b.accept) {
      const deal = await buildDeal(b, { me: me.uid, listingId, listing, receiver })
      if (deal.error) return deal.error
      content.columns = deal.columns
    }

    const id = clientId(b)
    const row = {
      ...(id ? { id } : {}),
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
    let r = await insertMessage(row)
    if (!r.saved) {
      const errText = r.text
      // supabase_v14.sql ҳали ишга туширилмаган: овоз тўлқинсиз кетади, файл эса аниқ хато қайтаради.
      // supabase_v19_1.sql ҳали ишга туширилмаган: белгисиз узатмаймиз.
      if (fwdName && missingColumn(errText)) return fail('forward_not_ready', 503)
      // supabase_v19_2.sql ҳали ишга туширилмаган: иқтибоссиз жавоб юборилмайди.
      if (replyId && missingColumn(errText)) return fail('reply_not_ready', 503)
      if (media && (missingColumn(errText) || /messages_body_check/.test(errText))) return fail('media_not_ready', 503)
      if (peaks && missingColumn(errText)) { delete row.voice_peaks; r = await insertMessage(row) }
    }
    if (!r.saved) return fail('db_error', 502)
    // Билдиришнома жавобдан кейин юборилади — юборувчи уни кутмайди.
    if (!r.repeat) after(() => notifyOnce(r.saved, !!(b.offer || b.accept)).catch(() => null))
    return Response.json({ ok: true, peer: receiver, message: pubMessage(r.saved, me.uid) })
  } catch {
    return fail('db_error', 502)
  }
}

// Қисқа вақтдаги (1 дақиқа) кетма-кет ўқилмаган хабарлар учун битта билдиришнома етарли.
// Нарх таклифи ва розилик эса ҳар доим билдирилади.
async function notifyOnce(m, always) {
  if (!always) {
    const since = encodeURIComponent(new Date(Date.parse(m.created_at) - 60000).toISOString())
    const recent = await rows(`/messages?listing_id=eq.${m.listing_id}&sender_uid=eq.${m.sender_uid}&receiver_uid=eq.${m.receiver_uid}&id=neq.${m.id}&read_at=is.null&created_at=gt.${since}&created_at=lte.${encodeURIComponent(m.created_at)}&select=id&limit=1`)
    if (recent.length) return
  }
  // Дўкон эгаси ёзса — дўкон номи билан.
  await notifyMessage(m, await senderName(m))
}
async function senderName(m) {
  if (!m.listing_id.startsWith('shop-')) return m.sender_name
  const shop = (await rows(`/shops?id=eq.${encodeURIComponent(m.listing_id.slice(5))}&select=name,owner_key&limit=1`).catch(() => []))[0]
  return shop?.owner_key === m.sender_uid ? shop.name : m.sender_name
}

// v1.2: админ учун — фойдаланувчилардан келган қўллаб-қувватлаш ёзишмалари (ҳар фойдаланувчи — битта қатор).
async function supportThreads() {
  const list = await rows(`/messages?listing_id=eq.${SUPPORT_ID}&select=sender_uid,receiver_uid,sender_name,receiver_name,body,media_kind,voice_url,created_at,read_at,via&order=created_at.desc&limit=500`)
  const by = new Map()
  for (const m of list) {
    const user = m.sender_uid === SUPPORT_UID ? m.receiver_uid : m.sender_uid
    if (!by.has(user)) {
      by.set(user, {
        listingId: SUPPORT_ID, peer: user, title: SUPPORT_TITLE, peerName: '', support: true, admin: true,
        last: m.body, lastKind: m.media_kind || (m.voice_url ? 'voice' : ''), at: m.created_at, unread: 0, pinned: '', hidden: false,
      })
    }
    const t = by.get(user)
    if (!t.peerName && m.sender_uid !== SUPPORT_UID) t.peerName = m.sender_name || ''
    if (!t.peerName && m.sender_uid === SUPPORT_UID) t.peerName = m.receiver_name || ''
    if (m.sender_uid !== SUPPORT_UID && !m.read_at) t.unread++
  }
  return [...by.values()]
}

// v1.2: «🆘 Qo'llab-quvvatlash»га хабар. Фойдаланувчи → MIŞ Support (админга Telegram билдиришномаси);
// админ → фойдаланувчи («MIŞ Support» номидан, via='admin'). Устун йўқ бўлса (SQL ишга туширилмаган) — via'сиз.
async function supportPost(req, me, b, content) {
  const peer = String(b.peer || SUPPORT_UID)
  const isAdminReply = peer !== SUPPORT_UID
  if (isAdminReply && (!isId(peer) || !(await verifyAdmin(req, me)))) return fail('forbidden', 403)
  if (!isAdminReply && !(await rateLimit('support:' + me.uid, 10, 60000))) return fail('too_many', 429)
  try {
    const profile = isAdminReply ? null : await getProfile(me.uid)
    if (profile?.blocked) return fail('banned', 403)
    let userName = ''
    if (isAdminReply) {
      const last = (await rows(`/messages?listing_id=eq.${SUPPORT_ID}&sender_uid=eq.${encodeURIComponent(peer)}&receiver_uid=eq.${SUPPORT_UID}&select=sender_name&order=created_at.desc&limit=1`))[0]
      if (!last) return fail('not_found', 404)
      userName = last.sender_name || ''
    }
    const senderName = isAdminReply ? SUPPORT_NAME : clip((profile && fullName(profile)) || b.senderName, 80) || 'MIŞ'
    const id = clientId(b)
    const row = {
      ...(id ? { id } : {}),
      listing_id: SUPPORT_ID,
      listing_title: SUPPORT_TITLE,
      sender_uid: isAdminReply ? SUPPORT_UID : me.uid,
      receiver_uid: isAdminReply ? peer : SUPPORT_UID,
      sender_name: senderName,
      receiver_name: isAdminReply ? clip(userName, 80) : SUPPORT_NAME,
      ...content.columns,
      ...(isAdminReply ? { via: 'admin' } : {}),
    }
    let r = await insertMessage(row)
    if (!r.saved && row.via && missingColumn(r.text)) { delete row.via; r = await insertMessage(row) }
    if (!r.saved) return fail('db_error', 502)
    if (!r.repeat) {
      after(async () => {
        if (isAdminReply) return notifyMessage(r.saved, SUPPORT_NAME).catch(() => null)
        // Кетма-кет хабарлар учун битта билдиришнома (2 дақиқа ичида ўқилмагани бўлса — юбормаймиз).
        const since = encodeURIComponent(new Date(Date.now() - 120000).toISOString())
        const recent = await rows(`/messages?listing_id=eq.${SUPPORT_ID}&sender_uid=eq.${encodeURIComponent(me.uid)}&id=neq.${r.saved.id}&read_at=is.null&created_at=gt.${since}&select=id&limit=1`).catch(() => [])
        if (!recent.length) await notifyAdmins(senderName, content.text || (content.voice ? '🎤' : '📎')).catch(() => null)
      })
    }
    return Response.json({ ok: true, peer: isAdminReply ? peer : SUPPORT_UID, message: pubMessage(r.saved, row.sender_uid), ai: !isAdminReply && !r.repeat })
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
    // Локация ва нарх карточкалари таҳрирланмайди.
    if (m.media_meta?.card) return fail('bad_input')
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

// v1.7: ўзи юборган хабарни икки томондан ўчириш. Жавобларда фақат иқтибос йўқолади.
// Нарх таклифи ва розилик ўчирилмайди (келишув тарихи), қўллаб-қувватлаш ёзишмаси ҳам қолади.
export async function DELETE(req) {
  const { me, error } = await guard(req)
  if (error) return error
  if (!(await rateLimit('chat-del:' + me.uid, 60, 60000))) return fail('too_many', 429)
  const id = new URL(req.url).searchParams.get('id') || ''
  if (!UUID_RE.test(id)) return fail('bad_input')
  try {
    const mine = `/messages?id=eq.${id}&sender_uid=eq.${encodeURIComponent(me.uid)}`
    const m = (await rows(mine + '&select=*&limit=1'))[0]
    // Аллақачон ўчирилган бўлса ҳам — натижа ўша (қайта уриниш хавфсиз).
    if (!m) return Response.json({ ok: true })
    if (m.listing_id === SUPPORT_ID || (m.media_meta?.card && m.media_meta.card.type !== 'location')) return fail('bad_input')
    const r = await supaFetch(mine, { method: 'DELETE' })
    if (!r?.ok) return fail('db_error', 502)
    after(() => dropMessageFiles(m).catch(() => null))
    return Response.json({ ok: true })
  } catch {
    return fail('db_error', 502)
  }
}
