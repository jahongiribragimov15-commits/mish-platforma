import { supaFetch, tg } from '@/lib/telegramServer'
import { getProfile } from './profiles'
import { clip } from './session'
import { ownVoiceUrl, voiceSeconds } from './voice'
import { BUCKETS, VAULT, ownFileUrl, kindOf, checkUpload, removeFiles, isVaultRef } from './storage'

export const NOTIFY_TEXT = '📩 Сизга MIŞ платформасида янги хабар келди! Жавоб бериш учун сайтимизга киринг: https://mish.uz'

// v17: шахсий ёзишма (эълонсиз, @username орқали топилган одам билан) ва «Saqlangan xabarlar».
export const DIRECT_ID = 'dm'
export const SAVED_ID = 'saved'

export async function rows(path) {
  const r = await supaFetch(path)
  if (!r?.ok) throw new Error('db ' + r?.status)
  return r.json()
}

// Қабул қилувчининг Telegram ID'си бўлса, @mish_authbot орқали хабарнома.
export async function notifyTelegram(uid) {
  const p = await getProfile(uid)
  if (!p?.telegram_id) return false
  const r = await tg('sendMessage', { chat_id: p.telegram_id, text: NOTIFY_TEXT })
  return !!r?.ok
}

const PEAKS_RE = /^\d{1,3}(,\d{1,3}){7,63}$/

// Хабар мазмуни: матн, овоз ва файл (фақат ўз папкасидан). Чат ва «Saqlangan xabarlar» учун умумий.
// Қайтаради: { text, voice, peaks, media, bad }
// v1.8.5: purpose 'saved' — seyf: файл ва овоз ёпиқ «vault»да («vault:...» белгиси). Эски мижоз очиқ
// chat-media/voices манзилини юборса ҳам қабул қилинади (сервер уни seyf'га кўчиради).
const VAULT_VOICE_RE = /\.(m4a|webm|ogg|mp3|aac)$/
export function readContent(b, uid, purpose = 'chat') {
  const text = clip(b.body, 1500)
  const toVault = purpose === 'saved'
  const voice = !b.voiceUrl ? ''
    : toVault && isVaultRef(b.voiceUrl) ? (VAULT_VOICE_RE.test(String(b.voiceUrl)) ? ownFileUrl(VAULT, b.voiceUrl, uid) : '')
    : ownVoiceUrl(b.voiceUrl, uid)
  const peaks = voice && PEAKS_RE.test(String(b.voicePeaks || '')) ? String(b.voicePeaks) : ''
  // v14: расм, видео ёки исталган файл.
  let media = null
  if (b.media) {
    const bucket = toVault && isVaultRef(b.media.url) ? VAULT : BUCKETS.chat
    const url = ownFileUrl(bucket, b.media.url, uid)
    const overlay = b.media.overlay ? ownFileUrl(bucket, b.media.overlay, uid) : ''
    if (!url || (b.media.overlay && !overlay)) return { bad: true }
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
  // v1.4: локация — матнни ва карточкани сервер ўзи ясайди (эски мижозларда ҳам ҳавола кўринади).
  if (b.location) {
    const lat = Number(b.location.lat)
    const lng = Number(b.location.lng)
    if (b.location.lat == null || b.location.lng == null || !(Math.abs(lat) <= 90) || !(Math.abs(lng) <= 180) || voice || media) return { bad: true }
    const label = clip(b.location.label, 120)
    const card = { type: 'location', lat, lng, ...(label ? { label } : {}) }
    const body = `📍 Lokatsiya: https://maps.google.com/?q=${lat},${lng}` + (label ? `\n🧭 ${label}` : '')
    return { text: body, voice: '', peaks: '', media: null, columns: { body, media_meta: { card } } }
  }
  if ((b.voiceUrl && !voice) || (!text && !voice && !media)) return { bad: true }
  return {
    text,
    voice,
    peaks,
    media,
    // Базага ёзиладиган устунлар.
    columns: {
      body: text,
      ...(voice ? { voice_url: voice, voice_seconds: voiceSeconds(b.voiceSeconds) } : {}),
      ...(peaks ? { voice_peaks: peaks } : {}),
      ...(media || {}),
    },
  }
}

// v1.8.3: readContent() дан кейин — бириктирилган файл ва унинг устидаги расм (overlay) ичи бўйича текширилади.
// Тур ва тоифа мижоз айтганидан эмас, текширилган турдан ёзилади. Қайтаради: null — ҳаммаси жойида,
// ёки хато коди ('bad_format' — файл рад этилди ва ўчирилди; 'upload_failed' — қайта уриниш керак).
export async function checkMedia(content, uid) {
  const media = content?.media
  if (!media?.media_url) return null // узатилган хабар ёки файлсиз хабар
  const overlay = media.media_meta?.overlay || ''
  const purpose = isVaultRef(media.media_url) ? 'saved' : 'chat'
  // v1.8.4: бирор файл рад этилса — шу хабарнинг иккала файли ҳам ўчирилади (чизма қолиб кетмасин).
  const reject = async () => { await removeFiles(BUCKETS[purpose], [media.media_url, overlay], uid); return 'bad_format' }
  const main = await checkUpload(purpose, media.media_url, uid)
  if (main.error === 'bad_format') return reject()
  if (main.error) return main.error
  if (overlay) {
    const over = await checkUpload(purpose, overlay, uid)
    if (over.error === 'bad_format' || (!over.error && kindOf(over.type) !== 'image')) return reject()
    if (over.error) return over.error
  }
  const real = kindOf(main.type)
  media.media_kind = media.media_kind === real ? real : 'file'
  media.media_meta.mime = main.type
  return null
}

// Хабардаги махсус карточка (локация ёки нарх таклифи). media_meta.card'ни фақат сервер ёзади.
// Сотувчи uid'и мижозга берилмайди — фақат «мен сотувчиман» белгиси.
export function cardOf(m, me) {
  const c = m.media_meta?.card
  if (!c) return null
  if (c.type === 'location') return { type: c.type, lat: c.lat, lng: c.lng, label: c.label || '' }
  return { type: c.type, amount: c.amount, currency: c.currency, ref: c.ref || '', iSell: c.seller === me }
}

export const mediaOf = (m) => (m.media_url ? { url: m.media_url, kind: m.media_kind || 'file', name: m.media_name || '', size: m.media_size || 0, meta: m.media_meta || {} } : null)

// Узатилган хабар кимдан: дўкон чатида дўкон эгаси ёзган бўлса — дўкон номи, бўлмаса @username ёки исм.
export async function senderLabel(m) {
  const enc = encodeURIComponent
  if (String(m.listing_id || '').startsWith('shop-')) {
    const shop = (await rows(`/shops?id=eq.${enc(m.listing_id.slice(5))}&select=name,owner_key&limit=1`).catch(() => []))[0]
    if (shop && shop.owner_key === m.sender_uid && shop.name) return shop.name
  }
  const p = (await rows(`/profiles?uid=eq.${enc(m.sender_uid)}&select=username&limit=1`).catch(() => []))[0]
  return p?.username ? '@' + p.username : m.sender_name || 'MIŞ'
}

// v19.1: реакциялар — [{ emoji, count, mine }] (кўп босилгани биринчи). Жадвал йўқ бўлса — бўш.
export function summarizeReactions(list, me) {
  const by = new Map()
  for (const r of list) {
    const x = by.get(r.emoji) || { emoji: r.emoji, count: 0, mine: false }
    x.count++
    if (r.uid === me) x.mine = true
    by.set(r.emoji, x)
  }
  return [...by.values()].sort((a, b) => b.count - a.count)
}

// Берилган хабарларнинг реакциялари: { [messageId]: [...] }. URL узун бўлмаслиги учун 100 тадан.
export async function readReactions(ids, me) {
  const out = {}
  const chunks = []
  for (let i = 0; i < ids.length; i += 100) chunks.push(ids.slice(i, i + 100))
  const res = await Promise.all(chunks.map((c) => supaFetch(`/message_reactions?message_id=in.(${c.join(',')})&select=message_id,uid,emoji&limit=2000`).catch(() => null)))
  const by = {}
  for (const r of res) {
    if (!r?.ok) return {}
    for (const x of await r.json()) (by[x.message_id] ||= []).push(x)
  }
  for (const [id, list] of Object.entries(by)) out[id] = summarizeReactions(list, me)
  return out
}

// v19.2: жавоб берилган хабарлар иқтибоси: { [reply_to_id]: { id, mine, body, kind } }. Ўчирилган бўлса — йўқ.
export async function readQuotes(list, me) {
  const ids = [...new Set(list.map((m) => m.reply_to_id).filter(Boolean))]
  if (!ids.length) return {}
  const known = new Map(list.map((m) => [m.id, m]))
  const missing = ids.filter((id) => !known.has(id))
  if (missing.length) {
    const r = await supaFetch(`/messages?id=in.(${missing.join(',')})&select=id,sender_uid,body,media_kind,media_url,voice_url`).catch(() => null)
    if (r?.ok) for (const m of await r.json()) known.set(m.id, m)
  }
  const out = {}
  for (const id of ids) {
    const m = known.get(id)
    if (!m) continue
    out[id] = { id, mine: m.sender_uid === me, body: clip(m.body, 140), kind: m.media_kind || (m.voice_url ? 'voice' : m.media_url ? 'file' : '') }
  }
  return out
}

export const pubMessage = (m, me, reactions, quote) => ({
  id: m.id,
  mine: m.sender_uid === me,
  body: m.body,
  voiceUrl: m.voice_url || '',
  voiceSeconds: m.voice_seconds || 0,
  voicePeaks: m.voice_peaks || '',
  media: mediaOf(m),
  ...(m.media_meta?.card ? { card: cardOf(m, me) } : {}),
  at: m.created_at,
  read: !!m.read_at,
  // v18: таҳрирланган хабар («tahrirlangan» белгиси).
  edited: !!m.edited_at,
  // v19.1: бошқа чатдан узатилган хабар («Uzatildi: @username») ва реакциялар.
  fwd: m.fwd_name ? { name: m.fwd_name } : null,
  ...(reactions ? { reactions } : {}),
  // v19.2: жавоб иқтибоси.
  reply: (quote && quote[m.reply_to_id]) || null,
  // v1.2: қўллаб-қувватлашда жавобни ким ёзгани: 'ai' (MIŞ AI) ёки 'admin' (оператор).
  ...(m.via ? { via: m.via } : {}),
})

// v18: суҳбат белгилари — яширилган ва юқорига мустаҳкамланган чатлар (фақат эгаси учун).
// Жадваллар ҳали яратилмаган бўлса (supabase_v18.sql) — бўш рўйхат ва ready:false.
export const FLAG_TABLES = { hide: 'hidden_chats', pin: 'pinned_chats' }
export const PIN_LIMIT = 5
export const threadKey = (listingId, peer) => listingId + '|' + peer

export async function readFlags(table, uid) {
  const r = await supaFetch(`/${table}?owner_uid=eq.${encodeURIComponent(uid)}&select=listing_id,peer_uid,created_at&order=created_at.desc&limit=200`).catch(() => null)
  if (!r?.ok) return { ready: false, map: new Map() }
  const list = await r.json()
  return { ready: true, map: new Map(list.map((x) => [threadKey(x.listing_id, x.peer_uid), x.created_at])) }
}
