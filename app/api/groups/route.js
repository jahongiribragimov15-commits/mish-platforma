import { supaFetch } from '@/lib/telegramServer'
import { getIdentity, fail, secureServer, rateLimit } from '@/lib/server/session'
import { getProfile } from '@/lib/server/profiles'
import { isBlockedBetween } from '@/lib/server/blocks'
import {
  q, failWith, membership, groupRow, membersInfo, resolveUsernames, systemMessage, myName,
  cleanName, cleanPhoto, fullName, UUID_RE, MAX_MEMBERS,
} from '@/lib/server/groups'
import { activeGroupCall } from '@/lib/server/calls'

export const dynamic = 'force-dynamic'

const enc = encodeURIComponent

async function guard(req, limitKey, max) {
  if (!secureServer()) return { error: fail('not_configured', 503) }
  const me = await getIdentity(req)
  if (!me) return { error: fail('auth', 401) }
  if (limitKey && !(await rateLimit(limitKey + ':' + me.uid, max, 60000))) return { error: fail('too_many', 429) }
  return { me }
}

// Қўшиладиган одамлар: блок бўлмаган, ўзи эмас, ҳали аъзо эмас.
async function addable(me, usernames, existing = new Set()) {
  const people = await resolveUsernames(usernames)
  const out = []
  for (const p of people) {
    if (p.uid === me || existing.has(p.uid)) continue
    const b = await isBlockedBetween(me, p.uid)
    if (b.mine || b.theirs) continue
    out.push({ uid: p.uid, name: fullName(p) })
  }
  return out
}

const insertMembers = (groupId, list, by) => q('/group_members', {
  method: 'POST',
  headers: { Prefer: 'resolution=ignore-duplicates,return=minimal' },
  body: JSON.stringify(list.map((m) => ({ group_id: groupId, uid: m.uid, name: m.name || null, role: m.role || 'member', added_by: by }))),
})

// ?id=<uuid> → гуруҳ маълумоти: ном, расм, аъзолар, менинг ролим ва фаол ovozli suhbat.
export async function GET(req) {
  const { me, error } = await guard(req, 'groups-read', 120)
  if (error) return error
  const id = new URL(req.url).searchParams.get('id') || ''
  if (!UUID_RE.test(id)) return fail('bad_input')
  try {
    const mine = await membership(id, me.uid)
    if (!mine) return fail('not_found', 404)
    const [g, members, call] = await Promise.all([groupRow(id), membersInfo(id), activeGroupCall(id)])
    if (!g) return fail('not_found', 404)
    return Response.json({ ok: true, group: { id: g.id, name: g.name, photo: g.photo || '', ownerUid: g.owner_uid, myRole: mine.role, members, call } })
  } catch (e) {
    return failWith(e)
  }
}

// Янги гуруҳ: { name, photo, usernames: ['ali', 'vali'] } — аъзолар @username орқали қўшилади.
export async function POST(req) {
  const { me, error } = await guard(req, 'groups-create', 6)
  if (error) return error
  const b = await req.json().catch(() => ({}))
  const name = cleanName(b.name)
  const photo = cleanPhoto(b.photo)
  if (name.length < 1 || (b.photo && !photo)) return fail('bad_input')
  try {
    const profile = await getProfile(me.uid)
    if (profile?.blocked) return fail('banned', 403)
    const owner = { uid: me.uid, name: fullName(profile), role: 'owner' }
    const people = (await addable(me.uid, b.usernames)).slice(0, MAX_MEMBERS - 1)
    const [g] = await q('/groups', {
      method: 'POST',
      headers: { Prefer: 'return=representation' },
      body: JSON.stringify({ name, photo: photo || null, owner_uid: me.uid }),
    })
    if (!g) return fail('db_error', 502)
    await insertMembers(g.id, [owner, ...people], me.uid)
    await systemMessage(g.id, me.uid, owner.name, 'created')
    return Response.json({ ok: true, group: { id: g.id, name: g.name, photo: g.photo || '' }, added: people.length })
  } catch (e) {
    return failWith(e)
  }
}

// { id, action: 'add' | 'remove' | 'leave' | 'rename', usernames?, uid?, name?, photo? }
// Ҳар бир аъзо одам қўша олади; номни ўзгартириш ва одамни чиқариш — фақат эгаси.
export async function PATCH(req) {
  const { me, error } = await guard(req, 'groups-edit', 30)
  if (error) return error
  const b = await req.json().catch(() => ({}))
  const id = String(b.id || '')
  const action = String(b.action || '')
  if (!UUID_RE.test(id) || !['add', 'remove', 'leave', 'rename'].includes(action)) return fail('bad_input')
  try {
    const mine = await membership(id, me.uid)
    if (!mine) return fail('not_found', 404)
    const owner = mine.role === 'owner'
    const where = (uid) => `/group_members?group_id=eq.${enc(id)}&uid=eq.${enc(uid)}`

    if (action === 'add') {
      const current = new Set((await q(`/group_members?group_id=eq.${enc(id)}&select=uid&limit=${MAX_MEMBERS + 5}`)).map((m) => m.uid))
      const room = MAX_MEMBERS - current.size
      if (room <= 0) return fail('group_full', 409, { limit: MAX_MEMBERS })
      const people = (await addable(me.uid, b.usernames, current)).slice(0, room)
      if (!people.length) return fail('nobody_added', 404)
      await insertMembers(id, people, me.uid)
      const by = await myName(me.uid)
      await systemMessage(id, me.uid, by, 'added:' + people.map((p) => p.name || 'MIŞ').join(', '))
      return Response.json({ ok: true, added: people.length })
    }

    if (action === 'rename') {
      if (!owner) return fail('forbidden', 403)
      const patch = {}
      if (b.name !== undefined) {
        const name = cleanName(b.name)
        if (!name) return fail('bad_input')
        patch.name = name
      }
      if (b.photo !== undefined) {
        const photo = cleanPhoto(b.photo)
        if (b.photo && !photo) return fail('bad_input')
        patch.photo = photo || null
      }
      if (!Object.keys(patch).length) return fail('bad_input')
      await q(`/groups?id=eq.${enc(id)}`, { method: 'PATCH', body: JSON.stringify({ ...patch, updated_at: new Date().toISOString() }) })
      return Response.json({ ok: true })
    }

    if (action === 'remove') {
      const uid = String(b.uid || '')
      if (!owner || !uid || uid === me.uid) return fail('forbidden', 403)
      await q(where(uid), { method: 'DELETE' })
      return Response.json({ ok: true })
    }

    // leave: эгаси чиқса — эгалик энг эски аъзога ўтади; ҳеч ким қолмаса гуруҳ ўчирилади.
    await q(where(me.uid), { method: 'DELETE' })
    const rest = await q(`/group_members?group_id=eq.${enc(id)}&select=uid,role&order=joined_at.asc&limit=1`)
    if (!rest.length) {
      await supaFetch(`/groups?id=eq.${enc(id)}`, { method: 'DELETE' }).catch(() => null)
    } else {
      if (owner) {
        await q(where(rest[0].uid), { method: 'PATCH', body: JSON.stringify({ role: 'owner' }) })
        await q(`/groups?id=eq.${enc(id)}`, { method: 'PATCH', body: JSON.stringify({ owner_uid: rest[0].uid, updated_at: new Date().toISOString() }) })
      }
      await systemMessage(id, me.uid, await myName(me.uid), 'left')
    }
    // Чатлар рўйхатидаги белгилар ҳам тозаланади.
    supaFetch(`/pinned_chats?owner_uid=eq.${enc(me.uid)}&listing_id=eq.group&peer_uid=eq.${enc(id)}`, { method: 'DELETE' }).catch(() => null)
    return Response.json({ ok: true })
  } catch (e) {
    return failWith(e)
  }
}
