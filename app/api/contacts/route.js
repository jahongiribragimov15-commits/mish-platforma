import { supaFetch } from '@/lib/telegramServer'
import { getIdentity, fail, rateLimit, secureServer, isId, clip } from '@/lib/server/session'

export const dynamic = 'force-dynamic'

// v1.2.1: «Kontaktlarim» — чатдаги суҳбатдошни ўзи хоҳлаган исм билан сақлаш (supabase_v1_2_1.sql).
const enc = encodeURIComponent
const MAX_CONTACTS = 500
const notReady = (text) => /PGRST205|PGRST204|42P01|42703|schema cache|does not exist|Could not find/i.test(text || '')

async function rows(path, options) {
  const r = await supaFetch(path, options).catch(() => null)
  if (!r?.ok) {
    const text = r ? await r.text().catch(() => '') : ''
    throw new Error(notReady(text) ? 'contacts_not_ready' : 'db_error')
  }
  const text = await r.text().catch(() => '')
  try { return text ? JSON.parse(text) : [] } catch { return [] }
}

const failWith = (e) => (e?.message === 'contacts_not_ready' ? fail('contacts_not_ready', 503) : fail('db_error', 502))
const cleanName = (v) => clip(String(v || '').replace(/[\u0000-\u001f\u007f]/g, ' ').replace(/\s+/g, ' '), 64)
const fullName = (p) => [p?.first_name, p?.last_name].filter(Boolean).join(' ') || p?.name || ''
const photoOf = (v) => {
  const s = String(v || '')
  return s && !s.includes('api.telegram.org') && s.length < 150000 ? s : ''
}

async function guard(req) {
  if (!secureServer()) return { error: fail('not_configured', 503) }
  const me = await getIdentity(req)
  return me ? { me } : { error: fail('auth', 401) }
}

// Контактлар рўйхати: сақланган исм + профилдан расм, @username ва ✓ белгиси.
export async function GET(req) {
  const { me, error } = await guard(req)
  if (error) return error
  if (!(await rateLimit('contacts:' + me.uid, 60, 60000))) return fail('too_many', 429)
  try {
    const list = await rows(`/user_contacts?owner_uid=eq.${enc(me.uid)}&select=contact_uid,name,updated_at&order=name.asc&limit=${MAX_CONTACTS}`)
    if (!list.length) return Response.json({ ok: true, contacts: [] })
    const ids = list.map((c) => '"' + c.contact_uid + '"').join(',')
    const people = await rows(`/profiles?uid=in.${enc('(' + ids + ')')}&select=uid,username,first_name,last_name,name,photo_url,is_verified,blocked`).catch(() => [])
    const byUid = new Map(people.map((p) => [p.uid, p]))
    const contacts = list
      .map((c) => {
        const p = byUid.get(c.contact_uid)
        // Ўчирилган ёки блокланган профиллар кўрсатилмайди.
        if (!p || p.blocked) return null
        return { uid: c.contact_uid, name: c.name, realName: fullName(p), username: p.username || '', photo: photoOf(p.photo_url), verified: !!p.is_verified }
      })
      .filter(Boolean)
    return Response.json({ ok: true, contacts })
  } catch (e) {
    return failWith(e)
  }
}

// Сақлаш ёки исмни ўзгартириш: { uid, name }.
export async function POST(req) {
  const { me, error } = await guard(req)
  if (error) return error
  if (!(await rateLimit('contacts-w:' + me.uid, 40, 60000))) return fail('too_many', 429)
  const b = await req.json().catch(() => ({}))
  const uid = String(b.uid || '')
  const name = cleanName(b.name)
  if (!isId(uid) || uid === me.uid || !name) return fail('bad_input')
  try {
    // Фақат мавжуд (ўчирилмаган) фойдаланувчини сақлаш мумкин.
    const [peer] = await rows(`/profiles?uid=eq.${enc(uid)}&select=uid,blocked&limit=1`)
    if (!peer || peer.blocked) return fail('not_found', 404)
    const existing = await rows(`/user_contacts?owner_uid=eq.${enc(me.uid)}&contact_uid=eq.${enc(uid)}&select=contact_uid&limit=1`)
    if (!existing.length) {
      const count = await rows(`/user_contacts?owner_uid=eq.${enc(me.uid)}&select=contact_uid&limit=${MAX_CONTACTS}`)
      if (count.length >= MAX_CONTACTS) return fail('contacts_full', 409)
    }
    await rows('/user_contacts?on_conflict=owner_uid,contact_uid', {
      method: 'POST',
      headers: { Prefer: 'resolution=merge-duplicates,return=minimal' },
      body: JSON.stringify({ owner_uid: me.uid, contact_uid: uid, name, updated_at: new Date().toISOString() }),
    })
    return Response.json({ ok: true, contact: { uid, name } })
  } catch (e) {
    return failWith(e)
  }
}

// Контактдан ўчириш: ?uid=
export async function DELETE(req) {
  const { me, error } = await guard(req)
  if (error) return error
  if (!(await rateLimit('contacts-w:' + me.uid, 40, 60000))) return fail('too_many', 429)
  const uid = String(new URL(req.url).searchParams.get('uid') || '')
  if (!isId(uid)) return fail('bad_input')
  try {
    await rows(`/user_contacts?owner_uid=eq.${enc(me.uid)}&contact_uid=eq.${enc(uid)}`, { method: 'DELETE' })
    return Response.json({ ok: true })
  } catch (e) {
    return failWith(e)
  }
}
