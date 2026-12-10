// v1.2: WebRTC қўнғироқлари — сигнализация (Supabase Realtime Broadcast + call_signals жадвали).
// Медиа (овоз/видео) серверимиз орқали ЎТМАЙДИ: тўғридан-тўғри P2P, фақат очиқ STUN серверлари билан.
import crypto from 'crypto'
import { supaConfig, supaFetch } from '@/lib/telegramServer'
import { appSecret } from './appSecret'

const enc = encodeURIComponent
export const RING_SECONDS = 45
// Ҳаёт белгиси шунчадан эски бўлса — иштирокчи чиқиб кетган ҳисобланади.
export const STALE_SECONDS = 70

function secret() {
  const s = appSecret()
  return s ? 'mish-rt|' + s : ''
}

// Ҳар фойдаланувчининг шахсий Realtime канали: номини фақат сервер ҳисоблай олади (HMAC),
// шунинг учун бошқа одам uid'ни билса ҳам бу каналга уланиб бўлмайди.
export function channelFor(uid) {
  const key = secret()
  if (!key) return ''
  return 'mish-rt-' + crypto.createHmac('sha256', key).update('u|' + uid).digest('hex').slice(0, 40)
}

// Очиқ STUN (бепул, тезкор). TURN фақат серверда созланган бўлса қўшилади (TURN_URLS, TURN_USERNAME, TURN_CREDENTIAL).
export function iceServers() {
  const list = [
    { urls: 'stun:stun.l.google.com:19302' },
    { urls: 'stun:stun1.l.google.com:19302' },
    { urls: 'stun:stun.cloudflare.com:3478' },
  ]
  const turn = String(process.env.TURN_URLS || '').split(',').map((s) => s.trim()).filter((s) => /^turns?:/.test(s))
  if (turn.length && process.env.TURN_USERNAME && process.env.TURN_CREDENTIAL) {
    list.push({ urls: turn, username: process.env.TURN_USERNAME, credential: process.env.TURN_CREDENTIAL })
  }
  return list
}

// Supabase Realtime Broadcast (REST): хабар фақат қабул қилувчининг шахсий каналига кетади.
export async function broadcast(uid, event, payload) {
  const { url } = supaConfig()
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY
  const topic = channelFor(uid)
  if (!url || !key || !topic) return false
  try {
    const r = await fetch(url + '/realtime/v1/api/broadcast', {
      method: 'POST',
      cache: 'no-store',
      signal: AbortSignal.timeout(4000),
      headers: { apikey: key, Authorization: 'Bearer ' + key, 'Content-Type': 'application/json' },
      body: JSON.stringify({ messages: [{ topic, event, payload }] }),
    })
    return r.ok
  } catch {
    return false
  }
}

export const notReady = (text) => /PGRST205|PGRST204|42P01|42703|schema cache|does not exist|Could not find/i.test(text || '')

export async function q(path, options) {
  const r = await supaFetch(path, options).catch(() => null)
  if (!r?.ok) {
    const text = r ? await r.text().catch(() => '') : ''
    throw new Error(notReady(text) ? 'calls_not_ready' : 'db_error')
  }
  const text = await r.text().catch(() => '')
  try { return text ? JSON.parse(text) : [] } catch { return [] }
}

export const pubSignal = (s) => ({ id: Number(s.id), callId: s.call_id, from: s.from_uid, kind: s.kind, payload: s.payload || {}, at: s.created_at })

// Сигнални сақлаб, дарҳол қабул қилувчига Realtime орқали юборади (сақланган нусха — polling учун захира).
export async function pushSignal(callId, from, to, kind, payload = {}) {
  const [row] = await q('/call_signals', {
    method: 'POST',
    headers: { Prefer: 'return=representation' },
    body: JSON.stringify({ call_id: callId, from_uid: from, to_uid: to, kind, payload }),
  })
  if (row) await broadcast(to, 'sig', pubSignal(row))
  // Вақти-вақти билан эски сигналларни тозалаймиз (2 соатдан эски).
  if (Math.random() < 0.03) {
    const old = enc(new Date(Date.now() - 2 * 3600000).toISOString())
    supaFetch(`/call_signals?created_at=lt.${old}`, { method: 'DELETE' }).catch(() => null)
  }
  return row
}

export async function callRow(id) {
  return (await q(`/calls?id=eq.${enc(id)}&select=*&limit=1`))[0] || null
}

// Фаол иштирокчилар (чиқиб кетмаган ва яқинда ҳаёт белгиси берган).
export async function liveParticipants(callId) {
  const since = enc(new Date(Date.now() - STALE_SECONDS * 1000).toISOString())
  return q(`/call_participants?call_id=eq.${enc(callId)}&left_at=is.null&last_seen=gt.${since}&select=uid,name,joined_at&order=joined_at.asc&limit=60`)
}

// Гуруҳдаги давом этаётган ommaviy ovozli suhbat: { id, kind, count, names } ёки null.
export async function activeGroupCall(groupId) {
  const list = await q(`/calls?group_id=eq.${enc(groupId)}&status=eq.active&select=id,kind,created_at&order=created_at.desc&limit=3`).catch(() => [])
  for (const c of list) {
    const people = await liveParticipants(c.id).catch(() => [])
    if (people.length) return { id: c.id, kind: c.kind, count: people.length, names: people.slice(0, 4).map((p) => p.name || 'MIŞ') }
    // Ҳеч ким қолмаган — тугаган деб белгилаймиз.
    await supaFetch(`/calls?id=eq.${enc(c.id)}&status=eq.active`, { method: 'PATCH', body: JSON.stringify({ status: 'ended', ended_at: new Date().toISOString() }) }).catch(() => null)
  }
  return null
}
