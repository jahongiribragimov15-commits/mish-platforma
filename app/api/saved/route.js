import { supaFetch } from '@/lib/telegramServer'
import { getIdentity, fail, secureServer, rateLimit, isId, clip } from '@/lib/server/session'
import { rows, readContent, mediaOf } from '@/lib/server/chat'
import { getListingRow, listingSummary } from '@/lib/server/publicSeo'

export const dynamic = 'force-dynamic'

// v17: «Saqlangan xabarlar» — ҳар ким фақат ўзи учун: матн, расм, видео, файл, овоз,
// бошқа чатдан узатилган хабар ёки эълон. Эгаси фақат серверда (сессиядан) аниқланади.

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
const notReady = (text) => /PGRST205|PGRST204|42P01|schema cache|does not exist|Could not find/i.test(text || '')
const enc = encodeURIComponent

const pub = (m) => ({
  id: m.id,
  mine: true,
  body: m.body || '',
  voiceUrl: m.voice_url || '',
  voiceSeconds: m.voice_seconds || 0,
  voicePeaks: m.voice_peaks || '',
  media: mediaOf(m),
  at: m.created_at,
  read: true,
  fwd: m.fwd_name ? { name: m.fwd_name } : null,
  listing: m.fwd_listing_id ? { id: m.fwd_listing_id, title: m.fwd_listing_title || '', image: m.fwd_listing_image || '' } : null,
})

async function guard(req) {
  if (!secureServer()) return { error: fail('not_configured', 503) }
  const me = await getIdentity(req)
  return me ? { me } : { error: fail('auth', 401) }
}

async function dbFail(res) {
  const text = res ? await res.text().catch(() => '') : ''
  return notReady(text) ? fail('saved_not_ready', 503) : fail('db_error', 502)
}

export async function GET(req) {
  const { me, error } = await guard(req)
  if (error) return error
  const res = await supaFetch(`/saved_messages?owner_uid=eq.${enc(me.uid)}&select=*&order=created_at.desc&limit=300`).catch(() => null)
  if (!res?.ok) return dbFail(res)
  const list = await res.json()
  return Response.json({ ok: true, messages: list.reverse().map(pub) })
}

// { body, voiceUrl, media } — ўзи ёзган;  { fromMessage } — чатдаги хабарни узатиш;  { fromListing } — эълонни узатиш.
export async function POST(req) {
  const { me, error } = await guard(req)
  if (error) return error
  if (!(await rateLimit('saved:' + me.uid, 40, 60000))) return fail('too_many', 429)
  const b = await req.json().catch(() => ({}))
  let row

  try {
    if (b.fromMessage) {
      const id = String(b.fromMessage)
      if (!UUID_RE.test(id)) return fail('bad_input')
      const m = (await rows(`/messages?id=eq.${id}&select=*&limit=1`))[0]
      // Фақат ўзи иштирок этган суҳбатдаги хабар.
      if (!m || (m.sender_uid !== me.uid && m.receiver_uid !== me.uid)) return fail('not_found', 404)
      row = {
        body: m.body || '',
        voice_url: m.voice_url || null,
        voice_seconds: m.voice_seconds || null,
        voice_peaks: m.voice_peaks || null,
        media_url: m.media_url || null,
        media_kind: m.media_kind || null,
        media_name: m.media_name || null,
        media_size: m.media_size || null,
        media_meta: m.media_meta || {},
        fwd_name: clip(m.sender_name, 80) || 'MIŞ',
      }
    } else if (b.fromListing) {
      const id = String(b.fromListing)
      if (!isId(id)) return fail('bad_input')
      const l = await getListingRow(id)
      if (l === undefined) return fail('db_error', 502)
      if (!l) return fail('not_found', 404)
      const s = listingSummary(l)
      const image = (Array.isArray(l.images) ? l.images : []).find((u) => /^https:\/\//.test(String(u || '')) && String(u).length <= 600) || null
      row = { body: clip(b.body, 1500), fwd_listing_id: id, fwd_listing_title: clip(s.headline || s.title, 160), fwd_listing_image: image }
    } else {
      const content = readContent(b, me.uid)
      if (content.bad) return fail('bad_input')
      row = content.columns
    }
  } catch {
    return fail('db_error', 502)
  }

  const res = await supaFetch('/saved_messages', {
    method: 'POST',
    headers: { Prefer: 'return=representation' },
    body: JSON.stringify({ ...row, owner_uid: me.uid }),
  }).catch(() => null)
  if (!res?.ok) return dbFail(res)
  return Response.json({ ok: true, message: pub((await res.json())[0]) })
}

export async function DELETE(req) {
  const { me, error } = await guard(req)
  if (error) return error
  if (!(await rateLimit('saved-del:' + me.uid, 60, 60000))) return fail('too_many', 429)
  const id = new URL(req.url).searchParams.get('id') || ''
  if (!UUID_RE.test(id)) return fail('bad_input')
  const res = await supaFetch(`/saved_messages?id=eq.${id}&owner_uid=eq.${enc(me.uid)}`, { method: 'DELETE' }).catch(() => null)
  if (!res?.ok) return dbFail(res)
  return Response.json({ ok: true })
}
