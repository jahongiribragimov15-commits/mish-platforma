// v1.6: Web Push (VAPID) — илова ёпиқ бўлса ҳам билдиришнома. Шифрлаш ва юбориш Vercel'да,
// Тошкент серверига фақат битта қисқа ўқиш сўрови тушади.
// Экран қулфида хабар матни чиқмайди: фақат ким ёзгани ва хабар тури.
import crypto from 'crypto'
import webpush from 'web-push'
import { supaFetch } from '@/lib/telegramServer'
import { makePushText } from './pushText'

const enc = encodeURIComponent
export const MAX_DEVICES = 5
// Шунча вақт илова очилмаган қурилмага «етиб борди» деб ишонмаймиз (Telegram ҳам юборилади).
const FRESH_MS = 14 * 86400000

export const pushNotReady = (text) => /PGRST205|PGRST204|42P01|schema cache|does not exist|Could not find/i.test(text || '')

export function vapid() {
  const publicKey = (process.env.VAPID_PUBLIC_KEY || '').trim()
  const privateKey = (process.env.VAPID_PRIVATE_KEY || '').trim()
  if (!publicKey || !privateKey) return null
  return { subject: (process.env.VAPID_SUBJECT || 'https://www.mish.uz').trim(), publicKey, privateKey }
}

// endpoint'ни мижоз беради, сўровни эса серверимиз юборади — шунинг учун фақат маълум push хизматлари (SSRF'га қарши).
const HOSTS = /^(fcm\.googleapis\.com|jmt17\.google\.com|([a-z0-9-]+\.)*push\.apple\.com|([a-z0-9-]+\.)*push\.services\.mozilla\.com|([a-z0-9-]+\.)*notify\.windows\.com)$/

export function safeEndpoint(v) {
  const s = String(v || '')
  if (!s || s.length > 1000) return ''
  try {
    const u = new URL(s)
    return u.protocol === 'https:' && !u.port && !u.username && !u.password && HOSTS.test(u.hostname) ? u.href : ''
  } catch {
    return ''
  }
}

const drop = (endpoint) => supaFetch(`/push_subscriptions?endpoint=eq.${enc(endpoint)}`, { method: 'DELETE' }).catch(() => null)

// Бир неча одамга юбориш. note(uid) → { type, name, tag, open } (null — юборилмайди).
// Қайтаради: push хизмати қабул қилган ва яқинда иловани очган uid'лар. Жадвал ёки калит йўқ бўлса — бўш.
export async function pushTo(uids, note, { ttl = 2 * 86400, urgency = 'high' } = {}) {
  const reached = new Set()
  const keys = vapid()
  const ids = [...new Set(uids)].filter((u) => /^[A-Za-z0-9_-]{1,64}$/.test(String(u || '')))
  if (!keys || !ids.length) return reached
  const r = await supaFetch(`/push_subscriptions?uid=in.(${ids.join(',')})&select=uid,endpoint,p256dh,auth,lang,updated_at&limit=250`).catch(() => null)
  const subs = r?.ok ? await r.json().catch(() => []) : []
  await Promise.all(subs.map(async (s) => {
    const n = note(s.uid)
    if (!n || !safeEndpoint(s.endpoint)) return
    const payload = JSON.stringify({ ...makePushText(n, s.lang), type: n.type, tag: n.tag, open: n.open || null })
    try {
      await webpush.sendNotification({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } }, payload, {
        vapidDetails: keys, TTL: ttl, urgency, timeout: 6000, contentEncoding: 'aes128gcm',
        // Қўнғироқ ва «жавобсиз» бир-бирининг ўрнини босади; чат хабарлари эса телефон офлайн бўлса ҳам ҳар бири алоҳида етиб боради.
        ...(n.type === 'call' || n.type === 'missed' ? { topic: crypto.createHash('sha256').update(String(n.tag)).digest('base64url').slice(0, 32) } : {}),
      })
      if (Date.now() - Date.parse(s.updated_at) < FRESH_MS) reached.add(s.uid)
    } catch (e) {
      // Обуна бекор қилинган (илова ўчирилган ёки рухсат олинган).
      if (e?.statusCode === 404 || e?.statusCode === 410) await drop(s.endpoint)
      else console.warn('push failed', e?.statusCode || e?.code || 'error')
    }
  }))
  return reached
}

// Шу чатни яширган одамлар: уларга исм ҳам, чат ҳам кўрсатилмайди. listingId берилмаса — шу одам билан ҳар қандай чат.
// Текшириб бўлмаса — ҳаммаси «яширин» деб олинади (исм чиқиб кетгандан кўра шу яхши).
export async function hiddenFor(uids, peer, listingId = '') {
  if (!uids.length) return new Set()
  const r = await supaFetch(`/hidden_chats?owner_uid=in.(${uids.map(enc).join(',')})&peer_uid=eq.${enc(peer)}${listingId ? `&listing_id=eq.${enc(listingId)}` : ''}&select=owner_uid`).catch(() => null)
  if (!r?.ok) return new Set(uids)
  return new Set((await r.json()).map((x) => x.owner_uid))
}
