// v1.2: гуруҳ чатлари — сервер ёрдамчилари (аъзолик, хабарлар, рўйхат). Барча текширувлар серверда.
import { supaFetch } from '@/lib/telegramServer'
import { fail, clip, safeImage } from './session'
import { getProfile } from './profiles'
import { mediaOf, cardOf } from './chat'

export const GROUP_ID = 'group'
export const MAX_MEMBERS = 50
export const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

const enc = encodeURIComponent
// supabase_v1_2.sql ҳали ишга туширилмаган (жадвал ёки устун йўқ).
export const notReady = (text) => /PGRST205|PGRST204|PGRST200|42P01|42703|schema cache|does not exist|Could not find/i.test(text || '')

// Базадан ўқиш: хатода — Error('groups_not_ready' | 'db_error').
export async function q(path, options) {
  const r = await supaFetch(path, options).catch(() => null)
  if (!r?.ok) {
    const text = r ? await r.text().catch(() => '') : ''
    throw new Error(notReady(text) ? 'groups_not_ready' : 'db_error')
  }
  const text = await r.text().catch(() => '')
  try { return text ? JSON.parse(text) : [] } catch { return [] }
}

export const failWith = (e) => (e?.message === 'groups_not_ready' ? fail('groups_not_ready', 503) : fail('db_error', 502))

export const fullName = (p) => [p?.first_name, p?.last_name].filter(Boolean).join(' ') || p?.name || (p?.username ? '@' + p.username : '')
const photoOf = (v) => {
  const s = String(v || '')
  return s && !s.includes('api.telegram.org') && s.length < 150000 ? s : ''
}

export const cleanName = (v) => clip(String(v || '').replace(/\s+/g, ' '), 64)
// Гуруҳ расми: браузерда сиқилган кичик data:image (≈30 КБ) ёки https манзил.
export const cleanPhoto = (v) => (v ? safeImage(v, 200000) : '')

// Аъзолик: { role } ёки null.
export async function membership(groupId, uid) {
  const list = await q(`/group_members?group_id=eq.${enc(groupId)}&uid=eq.${enc(uid)}&select=role,last_read_at&limit=1`)
  return list[0] || null
}

export async function groupRow(groupId) {
  return (await q(`/groups?id=eq.${enc(groupId)}&select=*&limit=1`))[0] || null
}

export async function memberUids(groupId) {
  return (await q(`/group_members?group_id=eq.${enc(groupId)}&select=uid&limit=${MAX_MEMBERS + 5}`)).map((m) => m.uid)
}

// @username рўйхатини профилларга айлантиради (фақат мавжуд, блокланмаган одамлар).
export async function resolveUsernames(list) {
  const names = [...new Set((Array.isArray(list) ? list : []).map((v) => String(v || '').trim().replace(/^@+/, '').toLowerCase()).filter((v) => /^[a-z0-9_]{3,32}$/.test(v)))].slice(0, MAX_MEMBERS)
  if (!names.length) return []
  const inList = enc('(' + names.map((n) => '"' + n + '"').join(',') + ')')
  return q(`/profiles?username=in.${inList}&blocked=eq.false&select=uid,username,first_name,last_name,name,photo_url&limit=${MAX_MEMBERS}`)
}

// Тизим хабари (масалан «Ali guruhga qo'shildi») — хато бўлса ҳам асосий амал тўхтамайди.
export async function systemMessage(groupId, uid, name, body) {
  await supaFetch('/group_messages', {
    method: 'POST',
    headers: { Prefer: 'return=minimal' },
    body: JSON.stringify({ group_id: groupId, sender_uid: uid, sender_name: clip(name, 80) || 'MIŞ', kind: 'system', body: clip(body, 300) }),
  }).catch(() => null)
}

export async function myName(uid, fallback = '') {
  const p = await getProfile(uid).catch(() => null)
  return clip(fullName(p) || fallback, 80) || 'MIŞ'
}

export const pubGroupMessage = (m, me, quotes) => ({
  ...(m.media_meta?.card?.type === 'location' ? { card: cardOf(m) } : {}),
  id: m.id,
  mine: m.sender_uid === me,
  system: m.kind === 'system',
  sender: m.sender_uid,
  senderName: m.sender_name || '',
  body: m.body,
  voiceUrl: m.voice_url || '',
  voiceSeconds: m.voice_seconds || 0,
  voicePeaks: m.voice_peaks || '',
  media: mediaOf(m),
  at: m.created_at,
  edited: !!m.edited_at,
  reply: (quotes && quotes[m.reply_to_id]) || null,
})

// Жавоб иқтибослари (шу гуруҳ ичидан).
export async function groupQuotes(list, me) {
  const ids = [...new Set(list.map((m) => m.reply_to_id).filter(Boolean))]
  if (!ids.length) return {}
  const known = new Map(list.map((m) => [m.id, m]))
  const missing = ids.filter((id) => !known.has(id))
  if (missing.length) {
    const more = await q(`/group_messages?id=in.(${missing.join(',')})&select=id,sender_uid,sender_name,body,media_kind,media_url,voice_url`).catch(() => [])
    for (const m of more) known.set(m.id, m)
  }
  const out = {}
  for (const id of ids) {
    const m = known.get(id)
    if (m) out[id] = { id, mine: m.sender_uid === me, name: m.sender_name || '', body: clip(m.body, 140), kind: m.media_kind || (m.voice_url ? 'voice' : m.media_url ? 'file' : '') }
  }
  return out
}

// Аъзолар рўйхати (исм, @username, расм, роль).
export async function membersInfo(groupId) {
  const list = await q(`/group_members?group_id=eq.${enc(groupId)}&select=uid,name,role,joined_at&order=joined_at.asc&limit=${MAX_MEMBERS + 5}`)
  if (!list.length) return []
  const inList = enc('(' + list.map((m) => '"' + m.uid + '"').join(',') + ')')
  const profiles = await q(`/profiles?uid=in.${inList}&select=uid,username,first_name,last_name,name,photo_url,is_verified`).catch(() => [])
  const by = new Map(profiles.map((p) => [p.uid, p]))
  return list.map((m) => {
    const p = by.get(m.uid)
    return { uid: m.uid, name: fullName(p) || m.name || 'MIŞ', username: p?.username || '', photo: photoOf(p?.photo_url), verified: !!p?.is_verified, role: m.role }
  })
}

// Чатлар рўйхати учун гуруҳ қаторлари: охирги хабар ва ўқилмаганлар сони.
// Жадвал йўқ бўлса (SQL ҳали ишга туширилмаган) — бўш рўйхат.
export async function groupThreads(uid) {
  const mem = await q(`/group_members?uid=eq.${enc(uid)}&select=group_id,last_read_at,joined_at,groups(id,name,photo,created_at)&limit=200`).catch(() => [])
  const live = mem.filter((m) => m.groups)
  if (!live.length) return []
  const ids = live.map((m) => m.group_id)
  const msgs = await q(`/group_messages?group_id=in.(${ids.join(',')})&select=group_id,sender_uid,sender_name,kind,body,media_kind,voice_url,created_at&order=created_at.desc&limit=500`).catch(() => [])
  const by = new Map()
  for (const m of msgs) (by.get(m.group_id) || by.set(m.group_id, []).get(m.group_id)).push(m)
  return live.map((m) => {
    const list = by.get(m.group_id) || []
    const last = list[0]
    const read = Date.parse(m.last_read_at || 0)
    const unread = list.filter((x) => x.sender_uid !== uid && x.kind !== 'system' && Date.parse(x.created_at) > read).length
    const who = last && last.kind !== 'system' && last.sender_uid !== uid ? String(last.sender_name || '').split(' ')[0] : ''
    return {
      listingId: GROUP_ID,
      peer: m.group_id,
      kind: 'group',
      title: '',
      peerName: m.groups.name,
      photo: photoOf(m.groups.photo),
      last: last ? (who ? who + ': ' : '') + (last.body || '') : '',
      lastKind: last ? last.media_kind || (last.voice_url ? 'voice' : '') : '',
      at: last?.created_at || m.joined_at || m.groups.created_at,
      unread,
    }
  })
}
