import { after } from 'next/server'
import { supaFetch } from '@/lib/telegramServer'
import { getIdentity, fail, secureServer, rateLimit, clip } from '@/lib/server/session'
import { getProfile } from '@/lib/server/profiles'
import { readContent, checkMedia } from '@/lib/server/chat'
import { q, failWith, membership, groupRow, membersInfo, pubGroupMessage, groupQuotes, fullName, UUID_RE } from '@/lib/server/groups'
import { activeGroupCall } from '@/lib/server/calls'
import { dropMessageFiles } from '@/lib/server/messageDelete'
import { notifyGroup, kindOfRow } from '@/lib/server/notify'

export const dynamic = 'force-dynamic'

const enc = encodeURIComponent

async function guard(req) {
  if (!secureServer()) return { error: fail('not_configured', 503) }
  const me = await getIdentity(req)
  return me ? { me } : { error: fail('auth', 401) }
}

// ?id=<гуруҳ>&info=1 → хабарлар (охирги 200 та) ва (info бўлса) гуруҳ маълумоти. Фақат аъзолар.
export async function GET(req) {
  const { me, error } = await guard(req)
  if (error) return error
  if (!(await rateLimit('grp-read:' + me.uid, 120, 60000))) return fail('too_many', 429)
  const sp = new URL(req.url).searchParams
  const id = sp.get('id') || ''
  if (!UUID_RE.test(id)) return fail('bad_input')
  try {
    const mine = await membership(id, me.uid)
    if (!mine) return fail('not_found', 404)
    const list = await q(`/group_messages?group_id=eq.${enc(id)}&select=*&order=created_at.desc&limit=200`)
    // Ўқилди белгиси (рўйхатдаги ўқилмаганлар сони учун).
    supaFetch(`/group_members?group_id=eq.${enc(id)}&uid=eq.${enc(me.uid)}`, { method: 'PATCH', body: JSON.stringify({ last_read_at: new Date().toISOString() }) }).catch(() => null)
    const quotes = await groupQuotes(list, me.uid).catch(() => ({}))
    let info
    if (sp.get('info')) {
      const [g, members, call] = await Promise.all([groupRow(id), membersInfo(id), activeGroupCall(id)])
      info = g ? { id: g.id, name: g.name, photo: g.photo || '', ownerUid: g.owner_uid, myRole: mine.role, members, call } : null
    } else if (sp.get('call')) {
      // Ҳар сўровда эмас — фақат ovozli suhbat ҳолати керак бўлганда.
      info = { call: await activeGroupCall(id) }
    }
    return Response.json({ ok: true, messages: list.reverse().map((m) => pubGroupMessage(m, me.uid, quotes)), ...(info !== undefined ? { group: info } : {}) })
  } catch (e) {
    return failWith(e)
  }
}

// Гуруҳга хабар: { id, body, voiceUrl, voiceSeconds, voicePeaks, media, replyTo }.
export async function POST(req) {
  const { me, error } = await guard(req)
  if (error) return error
  if (!(await rateLimit('grp-send:' + me.uid, 30, 60000))) return fail('too_many', 429)
  const b = await req.json().catch(() => ({}))
  const id = String(b.id || '')
  if (!UUID_RE.test(id)) return fail('bad_input')
  const content = readContent(b, me.uid)
  if (content.bad) return fail('bad_input')
  const badFile = await checkMedia(content, me.uid)
  if (badFile) return fail(badFile, badFile === 'bad_format' ? 415 : 502)
  try {
    const [mine, profile] = await Promise.all([membership(id, me.uid), getProfile(me.uid)])
    if (!mine) return fail('not_found', 404)
    if (profile?.blocked) return fail('banned', 403)
    let replyId = null
    if (b.replyTo) {
      const rid = String(b.replyTo)
      const src = UUID_RE.test(rid) ? (await q(`/group_messages?id=eq.${rid}&select=group_id&limit=1`))[0] : null
      if (!src || src.group_id !== id) return fail('bad_input')
      replyId = rid
    }
    // v1.6: хабар id'сини қурилма беради — қайта юборилса иккита бўлиб қолмайди.
    const cid = UUID_RE.test(String(b.clientId || '')) ? String(b.clientId).toLowerCase() : ''
    const row = {
      ...(cid ? { id: cid } : {}),
      group_id: id,
      sender_uid: me.uid,
      sender_name: clip(fullName(profile) || b.senderName, 80) || 'MIŞ',
      ...content.columns,
      ...(replyId ? { reply_to_id: replyId } : {}),
    }
    let saved
    try {
      ;[saved] = await q('/group_messages', { method: 'POST', headers: { Prefer: 'return=representation' }, body: JSON.stringify(row) })
    } catch (e) {
      const old = cid ? (await q(`/group_messages?id=eq.${cid}&group_id=eq.${enc(id)}&sender_uid=eq.${enc(me.uid)}&select=*&limit=1`).catch(() => []))[0] : null
      if (!old) throw e
      return Response.json({ ok: true, message: pubGroupMessage(old, me.uid) })
    }
    after(async () => {
      await supaFetch(`/group_members?group_id=eq.${enc(id)}&uid=eq.${enc(me.uid)}`, { method: 'PATCH', body: JSON.stringify({ last_read_at: new Date().toISOString() }) }).catch(() => null)
      if (saved) await notifyMembers(id, me.uid, saved).catch(() => null)
    })
    return Response.json({ ok: true, message: saved ? pubGroupMessage(saved, me.uid) : null })
  } catch (e) {
    return failWith(e)
  }
}

// Аъзоларга билдиришнома (push, бўлмаса Telegram) — фақат шу хабаргача ҳаммасини ўқиб бўлганларга
// (кетма-кет хабарлар учун битта билдиришнома). 15 тагача, параллел.
async function notifyMembers(groupId, me, row) {
  const g = await groupRow(groupId).catch(() => null)
  if (!g) return
  const prev = (await q(`/group_messages?group_id=eq.${enc(groupId)}&created_at=lt.${enc(row.created_at)}&kind=eq.text&select=created_at&order=created_at.desc&limit=1`).catch(() => []))[0]
  const caughtUp = prev ? `&last_read_at=gte.${enc(prev.created_at)}` : ''
  const list = await q(`/group_members?group_id=eq.${enc(groupId)}&uid=neq.${enc(me)}${caughtUp}&select=uid&limit=15`).catch(() => [])
  await notifyGroup(g, list.map((m) => m.uid), row.sender_name || 'MIŞ', kindOfRow(row))
}

// v1.7: гуруҳдаги ўз хабарини ўчириш (?id=<хабар>). Тизим хабарлари ўчирилмайди.
export async function DELETE(req) {
  const { me, error } = await guard(req)
  if (error) return error
  if (!(await rateLimit('grp-del:' + me.uid, 60, 60000))) return fail('too_many', 429)
  const id = new URL(req.url).searchParams.get('id') || ''
  if (!UUID_RE.test(id)) return fail('bad_input')
  try {
    const mine = `/group_messages?id=eq.${id}&sender_uid=eq.${enc(me.uid)}&kind=eq.text`
    const m = (await q(mine + '&select=*&limit=1'))[0]
    if (!m) return Response.json({ ok: true })
    await q(mine, { method: 'DELETE' })
    after(() => dropMessageFiles(m).catch(() => null))
    return Response.json({ ok: true })
  } catch (e) {
    return failWith(e)
  }
}
