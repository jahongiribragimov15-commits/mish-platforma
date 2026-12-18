import { supaFetch } from '@/lib/telegramServer'
import { getIdentity, fail, secureServer, rateLimit, isId, clip } from '@/lib/server/session'
import { rows, readContent, checkMedia, mediaOf, cardOf, senderLabel } from '@/lib/server/chat'
import { getListingRow, listingSummary } from '@/lib/server/publicSeo'
import { vaultState } from '@/lib/server/vault'
import { VAULT, BUCKETS, VAULT_LINK_SECONDS, isVaultRef, signVault, copyToVault, removeFiles } from '@/lib/server/storage'

export const dynamic = 'force-dynamic'

// v17: «Shaxsiy seyf» (аввалги номи «Saqlangan xabarlar») — ҳар ким фақат ўзи учун: матн, расм, видео,
// файл, овоз, бошқа чатдан узатилган хабар ёки эълон. Эгаси фақат серверда (сессиядан) аниқланади.
// v18: PIN қўйилган бўлса, ўқиш, таҳрирлаш ва ўчириш учун seyf очилган бўлиши керак (x-mish-vault).
// Seyf'га янги нарса қўшиш (узатиш) ёпиқ ҳолда ҳам мумкин — бу ичидагини очиб бермайди.

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
const notReady = (text) => /PGRST205|PGRST204|42P01|schema cache|does not exist|Could not find/i.test(text || '')
const enc = encodeURIComponent

// v1.8.5: seyf файллари ёпиқ «vault»да; базада «vault:...» белгиси. Мижозга белги эмас, 15 дақиқалик
// вақтинчалик ҳавола берилади — фақат эгасига ва seyf очиқ бўлганда (links бўш бўлса — ҳавола йўқ).
const refsOf = (m) => [m.media_url, m.media_meta?.overlay, m.voice_url].filter(isVaultRef)
const linkOf = (v, links) => (isVaultRef(v) ? links[v] || '' : v || '')
function mediaLinked(m, links) {
  const media = mediaOf(m)
  if (!media) return null
  return { ...media, url: linkOf(media.url, links), meta: media.meta?.overlay ? { ...media.meta, overlay: linkOf(media.meta.overlay, links) } : media.meta }
}

const pub = (m, links = {}) => ({
  id: m.id,
  mine: true,
  body: m.body || '',
  voiceUrl: linkOf(m.voice_url, links),
  voiceSeconds: m.voice_seconds || 0,
  voicePeaks: m.voice_peaks || '',
  media: mediaLinked(m, links),
  ...(m.media_meta?.card?.type === 'location' ? { card: cardOf(m) } : {}),
  at: m.created_at,
  read: true,
  edited: !!m.edited_at,
  fwd: m.fwd_name ? { name: m.fwd_name } : null,
  listing: m.fwd_listing_id ? { id: m.fwd_listing_id, title: m.fwd_listing_title || '', image: m.fwd_listing_image || '' } : null,
})

// Ҳаволалар фақат эгасининг ёзувларига (owner_uid сўровда) ва seyf очиқ бўлганда (open) имзоланади.
async function present(list, uid, open) {
  const links = open ? await signVault(list.flatMap(refsOf), uid) : {}
  return list.map((m) => pub(m, links))
}

// Файлларни seyf'га кўчириш. keep=false — эски мижоз юклаган ўз файли: нусхадан кейин асли ўчирилади,
// нусхалаб бўлмаса false (мижоз қайта уринади). keep=true — чатдан узатилган файл: асли чатда қолади,
// нусхалаб бўлмаса (масалан, эски тур) ўша манзил ёзилади. Қайтаради: янги нусхалар рўйхати ёки null.
async function intoVault(row, uid, keep) {
  if (row.media_meta) row.media_meta = { ...row.media_meta }
  const slots = [[row, 'media_url'], [row.media_meta || {}, 'overlay'], [row, 'voice_url']]
    .filter(([obj, k]) => obj[k] && !isVaultRef(obj[k]))
  const copied = []
  const sources = []
  for (const [obj, k] of slots) {
    const ref = await copyToVault(obj[k], uid)
    if (!ref) {
      if (keep) continue
      await removeFiles(VAULT, copied, uid)
      return null
    }
    copied.push(ref)
    sources.push(obj[k])
    obj[k] = ref
  }
  if (!keep && sources.length) await Promise.all([removeFiles(BUCKETS.chat, sources, uid), removeFiles('voices', sources, uid)])
  return copied
}

async function guard(req) {
  if (!secureServer()) return { error: fail('not_configured', 503) }
  const me = await getIdentity(req)
  return me ? { me } : { error: fail('auth', 401) }
}

// PIN бор ва seyf ёпиқ бўлса — 403 vault_locked.
async function locked(req, uid) {
  const v = await vaultState(req, uid).catch(() => ({ open: false, pin: true }))
  return v.open ? null : fail('vault_locked', 403)
}

async function dbFail(res) {
  const text = res ? await res.text().catch(() => '') : ''
  return notReady(text) ? fail('saved_not_ready', 503) : fail('db_error', 502)
}

export async function GET(req) {
  const { me, error } = await guard(req)
  if (error) return error
  const closed = await locked(req, me.uid)
  if (closed) return closed
  const res = await supaFetch(`/saved_messages?owner_uid=eq.${enc(me.uid)}&select=*&order=created_at.desc&limit=300`).catch(() => null)
  if (!res?.ok) return dbFail(res)
  const list = await res.json()
  // Бу ерга фақат seyf очиқ бўлганда етиб келинади (locked() юқорида).
  return Response.json({ ok: true, messages: await present(list.reverse(), me.uid, true), linkSeconds: VAULT_LINK_SECONDS })
}

// { body, voiceUrl, media } — ўзи ёзган;  { fromMessage } — чатдаги хабарни узатиш;  { fromListing } — эълонни узатиш.
export async function POST(req) {
  const { me, error } = await guard(req)
  if (error) return error
  if (!(await rateLimit('saved:' + me.uid, 40, 60000))) return fail('too_many', 429)
  const b = await req.json().catch(() => ({}))
  // v1.6: хабар id'сини қурилма беради — қайта юборилса иккита бўлиб қолмайди.
  const cid = UUID_RE.test(String(b.clientId || '')) ? String(b.clientId).toLowerCase() : ''
  let row
  let copies = []
  // Ҳавола фақат seyf очиқ бўлса берилади (ёпиқ seyf'га ҳам қўшиш мумкин, лекин ичини кўриш — йўқ).
  const answer = async (m) => {
    const v = await vaultState(req, me.uid).catch(() => ({ open: false }))
    return Response.json({ ok: true, message: (await present([m], me.uid, !!v.open))[0] })
  }
  // Қайта юборилган (аввал ёзилган) хабар — файлларни қайта кўчирмасдан ўшани қайтарамиз.
  if (cid) {
    const old = (await rows(`/saved_messages?id=eq.${cid}&owner_uid=eq.${enc(me.uid)}&select=*&limit=1`).catch(() => []))[0]
    if (old) return answer(old)
  }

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
        fwd_name: clip(await senderLabel(m), 80) || 'MIŞ',
      }
      // v1.8.5: файл seyf'га нусхаланади — чатдаги хабар ўчирилса ҳам seyf'да қолади.
      copies = (await intoVault(row, me.uid, true)) || []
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
      const content = readContent(b, me.uid, 'saved')
      if (content.bad) return fail('bad_input')
      const badFile = await checkMedia(content, me.uid)
      if (badFile) return fail(badFile, badFile === 'bad_format' ? 415 : 502)
      row = content.columns
      // Эски мижоз файлни очиқ chat-media/voices'га юклаган бўлса — seyf'га кўчирилади.
      const moved = await intoVault(row, me.uid, false)
      if (!moved) return fail('upload_failed', 502)
      copies = moved
    }
  } catch {
    return fail('db_error', 502)
  }

  const res = await supaFetch('/saved_messages', {
    method: 'POST',
    headers: { Prefer: 'return=representation' },
    body: JSON.stringify({ ...row, ...(cid ? { id: cid } : {}), owner_uid: me.uid }),
  }).catch(() => null)
  if (res?.status === 409 && cid) {
    const old = (await rows(`/saved_messages?id=eq.${cid}&owner_uid=eq.${enc(me.uid)}&select=*&limit=1`).catch(() => []))[0]
    await removeFiles(VAULT, copies, me.uid)
    return old ? answer(old) : fail('bad_input', 409)
  }
  if (!res?.ok) {
    // Ёзиб бўлмади — шу сўровда қилинган нусхалар ўчирилади (мижоз юклаган файл қолади, қайта уринилади).
    await removeFiles(VAULT, copies, me.uid)
    return dbFail(res)
  }
  return answer((await res.json())[0])
}

export async function DELETE(req) {
  const { me, error } = await guard(req)
  if (error) return error
  if (!(await rateLimit('saved-del:' + me.uid, 60, 60000))) return fail('too_many', 429)
  const id = new URL(req.url).searchParams.get('id') || ''
  if (!UUID_RE.test(id)) return fail('bad_input')
  const closed = await locked(req, me.uid)
  if (closed) return closed
  const old = (await rows(`/saved_messages?id=eq.${id}&owner_uid=eq.${enc(me.uid)}&select=media_url,media_meta,voice_url&limit=1`).catch(() => []))[0]
  const res = await supaFetch(`/saved_messages?id=eq.${id}&owner_uid=eq.${enc(me.uid)}`, { method: 'DELETE' }).catch(() => null)
  if (!res?.ok) return dbFail(res)
  // v1.8.5: seyf'даги файллари ҳам ўчирилади (чатдаги асл файлга тегилмайди).
  if (old) await removeFiles(VAULT, refsOf(old), me.uid)
  return Response.json({ ok: true })
}

// v18: seyf'даги ўз хабарини таҳрирлаш { id, body }. Бошқадан узатилган хабар ўзгартирилмайди.
export async function PATCH(req) {
  const { me, error } = await guard(req)
  if (error) return error
  if (!(await rateLimit('saved-edit:' + me.uid, 40, 60000))) return fail('too_many', 429)
  const b = await req.json().catch(() => ({}))
  const id = String(b.id || '')
  const body = clip(b.body, 1500)
  if (!UUID_RE.test(id)) return fail('bad_input')
  const closed = await locked(req, me.uid)
  if (closed) return closed
  const cur = await supaFetch(`/saved_messages?id=eq.${id}&owner_uid=eq.${enc(me.uid)}&select=*&limit=1`).catch(() => null)
  if (!cur?.ok) return dbFail(cur)
  const m = (await cur.json())[0]
  if (!m || m.fwd_name) return fail('not_found', 404)
  if (m.media_meta?.card) return fail('bad_input')
  if (!body && !m.media_url && !m.voice_url && !m.fwd_listing_id) return fail('bad_input')
  const res = await supaFetch(`/saved_messages?id=eq.${id}&owner_uid=eq.${enc(me.uid)}`, {
    method: 'PATCH',
    headers: { Prefer: 'return=representation' },
    body: JSON.stringify({ body, edited_at: new Date().toISOString() }),
  }).catch(() => null)
  if (!res?.ok) {
    const text = res ? await res.text().catch(() => '') : ''
    return /PGRST204|Could not find the|edited_at/i.test(text) ? fail('edit_not_ready', 503) : fail('db_error', 502)
  }
  const row = (await res.json())[0]
  return row ? Response.json({ ok: true, message: (await present([row], me.uid, true))[0] }) : fail('not_found', 404)
}
