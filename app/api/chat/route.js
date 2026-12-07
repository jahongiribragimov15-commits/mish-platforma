import { supaFetch } from '@/lib/telegramServer'
import { getIdentity, fail, secureServer, rateLimit, isId, clip } from '@/lib/server/session'
import { getProfile } from '@/lib/server/profiles'
import { rows, notifyTelegram } from '@/lib/server/chat'
import { ownVoiceUrl, voiceSeconds } from '@/lib/server/voice'
import { blockedBy, isBlockedBetween } from '@/lib/server/blocks'
import { BUCKETS, ownFileUrl, kindOf } from '@/lib/server/storage'

export const dynamic = 'force-dynamic'

const PEAKS_RE = /^\d{1,3}(,\d{1,3}){7,63}$/
const missingColumn = (text) => /PGRST204|Could not find the|column .* does not exist/i.test(text || '')

const pubMessage = (m, me) => ({
  id: m.id,
  mine: m.sender_uid === me,
  body: m.body,
  voiceUrl: m.voice_url || '',
  voiceSeconds: m.voice_seconds || 0,
  voicePeaks: m.voice_peaks || '',
  media: m.media_url ? { url: m.media_url, kind: m.media_kind || 'file', name: m.media_name || '', size: m.media_size || 0, meta: m.media_meta || {} } : null,
  at: m.created_at,
  read: !!m.read_at,
})

// Суҳбатдош: дўкон (мижоз дўкон билан ёзишаётган бўлса) ёки профил — аватар, тасдиқ, ижтимоий тармоқлар.
// Профил маълумоти фақат ёзишма бор ёки суҳбатдош эълон эгаси бўлганда берилади.
async function peerInfo(listingId, peer, me, hasMessages) {
  if (listingId.startsWith('shop-')) {
    const id = encodeURIComponent(listingId.slice(5))
    const shop = (await rows(`/shops?id=eq.${id}&select=*&limit=1`).catch(() => []))[0]
    if (shop && shop.owner_key !== me) {
      return { kind: 'shop', name: shop.name, photo: shop.logo || '', verified: !!shop.verified, slug: shop.slug, socials: { telegram: shop.telegram || '', instagram: shop.instagram || '', whatsapp: shop.whatsapp || '' } }
    }
  } else if (!hasMessages) {
    const own = await rows(`/listings?id=eq.${listingId}&owner_key=eq.${encodeURIComponent(peer)}&select=id&limit=1`).catch(() => [])
    if (!own.length) return null
  }
  const p = (await rows(`/profiles?uid=eq.${encodeURIComponent(peer)}&select=*&limit=1`).catch(() => []))[0]
  if (!p) return null
  const photo = p.photo_url && !String(p.photo_url).includes('api.telegram.org') ? p.photo_url : ''
  return { kind: 'user', name: [p.first_name, p.last_name].filter(Boolean).join(' ') || p.name || '', photo, verified: !!p.is_verified, socials: { telegram: p.telegram || '', instagram: p.instagram || '', whatsapp: p.whatsapp || '' } }
}

const between = (a, b) => `or=(and(sender_uid.eq.${a},receiver_uid.eq.${b}),and(sender_uid.eq.${b},receiver_uid.eq.${a}))`

async function guard(req) {
  if (!secureServer()) return { error: fail('not_configured', 503) }
  const me = await getIdentity(req)
  return me ? { me } : { error: fail('auth', 401) }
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
      if (!isId(listing) || !isId(peer)) return fail('bad_input')
      // Блокланган фойдаланувчи хабарлари кўрсатилмайди.
      if ((await isBlockedBetween(me.uid, peer)).mine) return Response.json({ ok: true, messages: [], blocked: true })
      const list = await rows(`/messages?listing_id=eq.${listing}&${between(me.uid, peer)}&select=*&order=created_at.desc&limit=200`)
      if (list.some((m) => m.receiver_uid === me.uid && !m.read_at)) {
        await supaFetch(`/messages?listing_id=eq.${listing}&sender_uid=eq.${peer}&receiver_uid=eq.${me.uid}&read_at=is.null`, {
          method: 'PATCH', body: JSON.stringify({ read_at: new Date().toISOString() }),
        })
      }
      const info = q.get('info') ? await peerInfo(listing, peer, me.uid, list.length > 0).catch(() => null) : undefined
      return Response.json({ ok: true, messages: list.reverse().map((m) => pubMessage(m, me.uid)), ...(info !== undefined ? { peer: info } : {}) })
    }

    const all = await rows(`/messages?or=(sender_uid.eq.${me.uid},receiver_uid.eq.${me.uid})&select=*&order=created_at.desc&limit=500`)
    const hidden = new Set((await blockedBy(me.uid)).map((b) => b.blocked_uid))
    const threads = new Map()
    for (const m of all) {
      const mine = m.sender_uid === me.uid
      const other = mine ? m.receiver_uid : m.sender_uid
      if (hidden.has(other)) continue
      const key = m.listing_id + '|' + other
      if (!threads.has(key)) {
        threads.set(key, { listingId: m.listing_id, peer: other, title: m.listing_title || '', peerName: '', last: m.body, lastKind: m.media_kind || (m.voice_url ? 'voice' : ''), at: m.created_at, unread: 0 })
      }
      const t = threads.get(key)
      if (!t.peerName) t.peerName = (mine ? m.receiver_name : m.sender_name) || ''
      if (!mine && !m.read_at) t.unread++
    }
    const list = [...threads.values()]
    return Response.json({ ok: true, threads: list, unread: list.reduce((n, t) => n + t.unread, 0) })
  } catch {
    return fail('db_error', 502)
  }
}

export async function POST(req) {
  const { me, error } = await guard(req)
  if (error) return error
  if (!(await rateLimit('chat:' + me.uid, 30, 60000))) return fail('too_many', 429)
  const b = await req.json().catch(() => ({}))
  const listingId = String(b.listingId || '')
  const text = clip(b.body, 1500)
  const voice = b.voiceUrl ? ownVoiceUrl(b.voiceUrl, me.uid) : ''
  const peaks = voice && PEAKS_RE.test(String(b.voicePeaks || '')) ? String(b.voicePeaks) : ''
  // v14: расм, видео ёки исталган файл (фақат ўз папкасидан).
  let media = null
  if (b.media) {
    const url = ownFileUrl(BUCKETS.chat, b.media.url, me.uid)
    const overlay = b.media.overlay ? ownFileUrl(BUCKETS.chat, b.media.overlay, me.uid) : ''
    if (!url || (b.media.overlay && !overlay)) return fail('bad_input')
    const kind = ['image', 'video'].includes(b.media.kind) && kindOf(b.media.mime) === b.media.kind ? b.media.kind : 'file'
    const trim = Array.isArray(b.media.trim) && b.media.trim.length === 2 && b.media.trim.every((n) => Number.isFinite(Number(n)) && Number(n) >= 0) ? b.media.trim.map(Number) : null
    const w = Math.round(Number(b.media.w) || 0)
    const h = Math.round(Number(b.media.h) || 0)
    media = {
      media_url: url,
      media_kind: kind,
      media_name: clip(b.media.name, 120) || null,
      media_size: Math.max(0, Math.min(26214400, Math.round(Number(b.media.size) || 0))),
      media_meta: {
        ...(overlay ? { overlay } : {}),
        ...(trim && trim[1] > trim[0] ? { trim } : {}),
        ...(w > 0 && h > 0 && w < 20000 && h < 20000 ? { w, h } : {}),
        mime: clip(b.media.mime, 100),
      },
    }
  }
  if (!isId(listingId) || (b.voiceUrl && !voice) || (!text && !voice && !media)) return fail('bad_input')

  try {
    // «shop-<id>» — дўкон билан суҳбат.
    let l
    if (listingId.startsWith('shop-')) {
      const shop = (await rows(`/shops?id=eq.${encodeURIComponent(listingId.slice(5))}&select=owner_key,name&limit=1`))[0]
      l = shop && { owner_key: shop.owner_key, name: shop.name, profession: '🏪 ' + shop.name }
    } else l = (await rows(`/listings?id=eq.${listingId}&select=*&limit=1`))[0]
    const seller = l ? l.owner_key || (l.owner_auth_id ? 'sb_' + l.owner_auth_id : '') : ''

    let receiver = seller
    let title = ''
    let receiverName = ''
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

    const profile = await getProfile(me.uid)
    if (profile?.blocked) return fail('banned', 403)
    const block = await isBlockedBetween(me.uid, receiver)
    if (block.mine) return fail('you_blocked', 403)
    if (block.theirs) return fail('blocked', 403)
    // Қисқа вақтдаги кетма-кет хабарлар учун битта Telegram билдиришнома етарли.
    const since = encodeURIComponent(new Date(Date.now() - 60000).toISOString())
    const recent = await rows(`/messages?listing_id=eq.${listingId}&sender_uid=eq.${me.uid}&receiver_uid=eq.${receiver}&read_at=is.null&created_at=gt.${since}&select=id&limit=1`)

    const row = {
      listing_id: listingId,
      listing_title: clip(title, 120),
      sender_uid: me.uid,
      receiver_uid: receiver,
      sender_name: clip(profile?.name || b.senderName, 80) || 'MIŞ',
      receiver_name: clip(receiverName, 80),
      body: text,
      ...(voice ? { voice_url: voice, voice_seconds: voiceSeconds(b.voiceSeconds) } : {}),
      ...(peaks ? { voice_peaks: peaks } : {}),
      ...(media || {}),
    }
    const insert = (data) => supaFetch('/messages', { method: 'POST', body: JSON.stringify(data) })
    let r = await insert(row)
    if (!r?.ok) {
      const errText = r ? await r.text().catch(() => '') : ''
      // supabase_v14.sql ҳали ишга туширилмаган: овоз тўлқинсиз кетади, файл эса аниқ хато қайтаради.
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
