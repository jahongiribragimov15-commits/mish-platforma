import { after } from 'next/server'
import { tg } from '@/lib/telegramServer'
import { getIdentity, fail, secureServer, rateLimit, isId, clip } from '@/lib/server/session'
import { getProfile } from '@/lib/server/profiles'
import { isBlockedBetween } from '@/lib/server/blocks'
import { membership, groupRow, memberUids, fullName, systemMessage, UUID_RE } from '@/lib/server/groups'
import {
  q, channelFor, iceServers, broadcast, pushSignal, pubSignal, callRow, liveParticipants, activeGroupCall, RING_SECONDS, STALE_SECONDS,
} from '@/lib/server/calls'
import { pushCall, pushGroupCall } from '@/lib/server/notify'

export const dynamic = 'force-dynamic'

const enc = encodeURIComponent
const now = () => new Date().toISOString()
const ago = (s) => enc(new Date(Date.now() - s * 1000).toISOString())
const failWith = (e) => (e?.message === 'calls_not_ready' || e?.message === 'groups_not_ready' ? fail('calls_not_ready', 503) : fail('db_error', 502))
const smallPhoto = (v) => (/^https:\/\//.test(String(v || '')) && String(v).length < 1000 ? String(v) : '')

async function guard(req) {
  if (!secureServer()) return { error: fail('not_configured', 503) }
  const me = await getIdentity(req)
  return me ? { me } : { error: fail('auth', 401) }
}

// Иштирокчини қўшиш ёки «қайта қўшилиш» (left_at тозаланади).
const upsertParticipant = (callId, uid, name) => q('/call_participants?on_conflict=call_id,uid', {
  method: 'POST',
  headers: { Prefer: 'resolution=merge-duplicates,return=minimal' },
  body: JSON.stringify({ call_id: callId, uid, name: clip(name, 80) || null, joined_at: now(), last_seen: now(), left_at: null }),
})

const setStatus = (id, patch) => q(`/calls?id=eq.${enc(id)}`, { method: 'PATCH', body: JSON.stringify(patch) })

// Шу одам ҳозир бошқа суҳбатдами (банд).
async function isBusy(uid) {
  const list = await q(`/call_participants?uid=eq.${enc(uid)}&left_at=is.null&last_seen=gt.${ago(STALE_SECONDS)}&select=call_id&limit=5`).catch(() => [])
  if (!list.length) return false
  const calls = await q(`/calls?id=in.(${list.map((x) => x.call_id).join(',')})&status=in.(ringing,active)&scope=eq.direct&select=id&limit=1`).catch(() => [])
  return calls.length > 0
}

// Икки одам орасида қўнғироқ мумкинми: ёзишма бўлган ёки суҳбатдошнинг @username'и очиқ.
async function canCall(me, peer) {
  const between = `or=(and(sender_uid.eq.${enc(me)},receiver_uid.eq.${enc(peer)}),and(sender_uid.eq.${enc(peer)},receiver_uid.eq.${enc(me)}))`
  const prev = await q(`/messages?${between}&select=id&limit=1`).catch(() => [])
  if (prev.length) return true
  const p = await getProfile(peer).catch(() => null)
  return !!p?.username
}

// ?since=<id> → менга келган янги сигналлар (Realtime ишламаса — захира). Биринчи сўровда канал номи,
// ICE серверлари ва ҳозир жиринглаётган қўнғироқлар ҳам қайтади.
export async function GET(req) {
  const { me, error } = await guard(req)
  if (error) return error
  if (!(await rateLimit('call-poll:' + me.uid, 90, 60000))) return fail('too_many', 429)
  const since = Math.max(0, Math.floor(Number(new URL(req.url).searchParams.get('since')) || 0))
  try {
    if (!since) {
      const last = (await q(`/call_signals?to_uid=eq.${enc(me.uid)}&select=id&order=id.desc&limit=1`))[0]
      const ringing = await q(`/calls?callee_uid=eq.${enc(me.uid)}&status=eq.ringing&created_at=gt.${ago(RING_SECONDS)}&select=*&order=created_at.desc&limit=1`)
      const rings = []
      for (const c of ringing) {
        const p = await getProfile(c.caller_uid).catch(() => null)
        rings.push({ id: 0, callId: c.id, from: c.caller_uid, kind: 'ring', payload: { kind: c.kind, scope: 'direct', name: c.caller_name || fullName(p) || 'MIŞ', photo: smallPhoto(p?.photo_url) }, at: c.created_at })
      }
      return Response.json({ ok: true, channel: channelFor(me.uid), ice: iceServers(), lastId: Number(last?.id || 0), signals: rings })
    }
    const list = await q(`/call_signals?to_uid=eq.${enc(me.uid)}&id=gt.${since}&created_at=gt.${ago(180)}&select=*&order=id.asc&limit=100`)
    return Response.json({ ok: true, signals: list.map(pubSignal) })
  } catch (e) {
    return failWith(e)
  }
}

export async function POST(req) {
  const { me, error } = await guard(req)
  if (error) return error
  const b = await req.json().catch(() => ({}))
  const action = String(b.action || '')
  const heavy = action === 'start'
  if (!(await rateLimit((heavy ? 'call-start:' : 'call-sig:') + me.uid, heavy ? 12 : 240, heavy ? 5 * 60000 : 60000))) return fail('too_many', 429)
  try {
    if (action === 'start') return await start(me, b)
    // v1.2.1: Realtime текшируви — ўз шахсий каналимга бир марта «echo» (етиб келса, мижоз polling'ни сийраклаштиради).
    if (action === 'echo') {
      if (!(await rateLimit('call-echo:' + me.uid, 10, 60000))) return fail('too_many', 429)
      return Response.json({ ok: true, rt: await broadcast(me.uid, 'sig', { kind: 'echo', at: Date.now() }) })
    }
    const callId = String(b.callId || '')
    if (!UUID_RE.test(callId)) return fail('bad_input')
    const call = await callRow(callId)
    if (!call) return fail('not_found', 404)
    const direct = call.scope === 'direct'
    const party = direct ? call.caller_uid === me.uid || call.callee_uid === me.uid : !!(await membership(call.group_id, me.uid))
    if (!party) return fail('not_found', 404)
    const other = direct ? (call.caller_uid === me.uid ? call.callee_uid : call.caller_uid) : ''

    if (action === 'accept' || action === 'decline' || action === 'busy') {
      if (!direct || call.callee_uid !== me.uid) return fail('forbidden', 403)
      if (call.status !== 'ringing') return fail('call_over', 409)
      // v1.2.1: ёзувлар параллел — чақирувчи «accept»ни тезроқ олади. fast: жавоб (answer) ҳам йўлда,
      // offer'ни қайта юбориш шарт эмас.
      if (action === 'accept') {
        await Promise.all([
          setStatus(callId, { status: 'active', answered_at: now() }),
          nameOf(me.uid).then((name) => upsertParticipant(callId, me.uid, name)),
          pushSignal(callId, me.uid, other, action, { fast: b.fast === true }),
        ])
      } else {
        await Promise.all([
          setStatus(callId, { status: action === 'busy' ? 'busy' : 'declined', ended_at: now() }),
          pushSignal(callId, me.uid, other, action),
        ])
      }
      return Response.json({ ok: true })
    }

    if (action === 'signal') {
      // WebRTC offer/answer (ICE номзодлари SDP ичида — алоҳида сигнал шарт эмас).
      const kind = String(b.kind || '')
      const to = String(b.to || '')
      const sdp = String(b.payload?.sdp || '')
      if (!['offer', 'answer'].includes(kind) || !isId(to) || to === me.uid || !sdp || sdp.length > 60000) return fail('bad_input')
      if (['ended', 'missed', 'declined', 'busy'].includes(call.status)) return fail('call_over', 409)
      if (direct ? to !== other : !(await membership(call.group_id, to))) return fail('forbidden', 403)
      await pushSignal(callId, me.uid, to, kind, { type: kind, sdp, video: !!b.payload?.video })
      return Response.json({ ok: true })
    }

    if (action === 'ping') {
      await q(`/call_participants?call_id=eq.${enc(callId)}&uid=eq.${enc(me.uid)}`, { method: 'PATCH', body: JSON.stringify({ last_seen: now() }) })
      return Response.json({ ok: true, over: ['ended', 'missed', 'declined', 'busy'].includes(call.status) })
    }

    if (action === 'join') {
      // Гуруҳ ovozli suhbatiga қайта қўшилиш (ёки бошқа қурилмадан).
      if (direct || call.status !== 'active') return fail('call_over', 409)
      return await joinGroupCall(me, call)
    }

    if (action === 'hangup') {
      if (direct) {
        const missed = call.status === 'ringing' && call.caller_uid === me.uid
        if (!['ended', 'missed', 'declined', 'busy'].includes(call.status)) {
          await setStatus(callId, { status: missed ? 'missed' : 'ended', ended_at: now() })
        }
        await q(`/call_participants?call_id=eq.${enc(callId)}&uid=eq.${enc(me.uid)}`, { method: 'PATCH', body: JSON.stringify({ left_at: now() }) }).catch(() => null)
        await pushSignal(callId, me.uid, other, 'hangup', { missed })
        if (missed) after(() => Promise.all([missedNote(other, call).catch(() => null), pushCall(other, call, true).catch(() => null)]))
        return Response.json({ ok: true })
      }
      await q(`/call_participants?call_id=eq.${enc(callId)}&uid=eq.${enc(me.uid)}`, { method: 'PATCH', body: JSON.stringify({ left_at: now() }) })
      const rest = (await liveParticipants(callId)).filter((p) => p.uid !== me.uid)
      await Promise.all(rest.map((p) => pushSignal(callId, me.uid, p.uid, 'leave').catch(() => null)))
      if (!rest.length) await setStatus(callId, { status: 'ended', ended_at: now() })
      return Response.json({ ok: true })
    }
    return fail('bad_input')
  } catch (e) {
    return failWith(e)
  }
}

async function nameOf(uid) {
  const p = await getProfile(uid).catch(() => null)
  return clip(fullName(p), 80) || 'MIŞ'
}

// { kind: 'audio'|'video', peer } — 1:1;  { kind, groupId } — гуруҳдаги ommaviy suhbat.
async function start(me, b) {
  const kind = b.kind === 'video' ? 'video' : 'audio'

  if (b.groupId) {
    const profile = await getProfile(me.uid)
    if (profile?.blocked) return fail('banned', 403)
    const myName = clip(fullName(profile), 80) || 'MIŞ'
    const groupId = String(b.groupId)
    if (!UUID_RE.test(groupId) || !(await membership(groupId, me.uid))) return fail('not_found', 404)
    const active = await activeGroupCall(groupId)
    if (active) return joinGroupCall(me, await callRow(active.id), myName)
    const g = await groupRow(groupId)
    if (!g) return fail('not_found', 404)
    const [call] = await q('/calls', {
      method: 'POST',
      headers: { Prefer: 'return=representation' },
      body: JSON.stringify({ kind, scope: 'group', group_id: groupId, caller_uid: me.uid, caller_name: myName, status: 'active', answered_at: now() }),
    })
    await upsertParticipant(call.id, me.uid, myName)
    await systemMessage(groupId, me.uid, myName, 'voice:' + kind)
    const members = (await memberUids(groupId)).filter((u) => u !== me.uid)
    await Promise.all(members.map((u) => pushSignal(call.id, me.uid, u, 'ring', { kind, scope: 'group', groupId, groupName: g.name, name: myName }).catch(() => null)))
    after(() => pushGroupCall(members, g, call).catch(() => null))
    return Response.json({ ok: true, callId: call.id, scope: 'group', kind, participants: [] })
  }

  const peer = String(b.peer || '')
  if (!isId(peer) || peer === me.uid) return fail('bad_input')
  // v1.2.1: барча текширувлар параллел — жиринглаш суҳбатдошга тезроқ етиб боради.
  const [profile, block, target, allowed, busy] = await Promise.all([
    getProfile(me.uid), isBlockedBetween(me.uid, peer), getProfile(peer), canCall(me.uid, peer), isBusy(peer),
  ])
  if (profile?.blocked) return fail('banned', 403)
  const myName = clip(fullName(profile), 80) || 'MIŞ'
  if (block.mine) return fail('you_blocked', 403)
  if (block.theirs) return fail('blocked', 403)
  if (!target || target.blocked || !allowed) return fail('forbidden', 403)
  if (busy) return fail('busy', 409)
  const [call] = await q('/calls', {
    method: 'POST',
    headers: { Prefer: 'return=representation' },
    body: JSON.stringify({ kind, scope: 'direct', caller_uid: me.uid, caller_name: myName, callee_uid: peer, status: 'ringing' }),
  })
  await Promise.all([
    upsertParticipant(call.id, me.uid, myName),
    pushSignal(call.id, me.uid, peer, 'ring', { kind, scope: 'direct', name: myName, photo: smallPhoto(profile?.photo_url) }),
  ])
  // v1.6: илова ёпиқ бўлса ҳам телефон сигнал беради.
  after(() => pushCall(peer, call).catch(() => null))
  return Response.json({ ok: true, callId: call.id, scope: 'direct', kind, peer: { uid: peer, name: clip(fullName(target), 80) || 'MIŞ', photo: smallPhoto(target.photo_url) } })
}

// Мавжуд гуруҳ суҳбатига қўшилиш: қолганларга «join», қўшилувчига эса иштирокчилар рўйхати
// (у ҳар бирига offer юборади).
async function joinGroupCall(me, call, name) {
  const myName = name || (await nameOf(me.uid))
  await upsertParticipant(call.id, me.uid, myName)
  const people = (await liveParticipants(call.id)).filter((p) => p.uid !== me.uid)
  await Promise.all(people.map((p) => pushSignal(call.id, me.uid, p.uid, 'join', { name: myName }).catch(() => null)))
  return Response.json({ ok: true, callId: call.id, scope: 'group', kind: call.kind, participants: people.map((p) => ({ uid: p.uid, name: p.name || 'MIŞ' })) })
}

// Жавобсиз қолган қўнғироқ ҳақида Telegram'да қисқа хабар (ботга уланган бўлса).
async function missedNote(uid, call) {
  const p = await getProfile(uid)
  if (!p?.telegram_id) return
  const icon = call.kind === 'video' ? '📹' : '📞'
  await tg('sendMessage', { chat_id: p.telegram_id, text: `${icon} Жавобсиз қўнғироқ: ${call.caller_name || 'MIŞ'}. Қайта қўнғироқ қилиш учун: https://mish.uz` })
}
