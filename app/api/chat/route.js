import { supaFetch } from '@/lib/telegramServer'
import { getIdentity, fail, secureServer, rateLimit, isId, clip } from '@/lib/server/session'
import { getProfile } from '@/lib/server/profiles'
import { rows, notifyTelegram } from '@/lib/server/chat'
import { ownVoiceUrl, voiceSeconds } from '@/lib/server/voice'
import { blockedBy, isBlockedBetween } from '@/lib/server/blocks'

export const dynamic = 'force-dynamic'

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
      return Response.json({
        ok: true,
        messages: list.reverse().map((m) => ({ id: m.id, mine: m.sender_uid === me.uid, body: m.body, voiceUrl: m.voice_url || '', voiceSeconds: m.voice_seconds || 0, at: m.created_at, read: !!m.read_at })),
      })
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
        threads.set(key, { listingId: m.listing_id, peer: other, title: m.listing_title || '', peerName: '', last: m.body, at: m.created_at, unread: 0 })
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
  if (!isId(listingId) || (b.voiceUrl && !voice) || (!text && !voice)) return fail('bad_input')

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

    const r = await supaFetch('/messages', {
      method: 'POST',
      body: JSON.stringify({
        listing_id: listingId,
        listing_title: clip(title, 120),
        sender_uid: me.uid,
        receiver_uid: receiver,
        sender_name: clip(profile?.name || b.senderName, 80) || 'MIŞ',
        receiver_name: clip(receiverName, 80),
        body: text,
        ...(voice ? { voice_url: voice, voice_seconds: voiceSeconds(b.voiceSeconds) } : {}),
      }),
    })
    if (!r?.ok) return fail(voice ? 'voice_not_ready' : 'db_error', 502)
    const notified = recent.length ? false : await notifyTelegram(receiver).catch(() => false)
    return Response.json({ ok: true, peer: receiver, notified })
  } catch {
    return fail('db_error', 502)
  }
}
