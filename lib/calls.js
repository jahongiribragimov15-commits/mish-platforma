'use client'
// v1.2: бепул WebRTC аудио/видео қўнғироқлар ва гуруҳдаги ommaviy ovozli suhbat.
// Сигнализация: Supabase Realtime Broadcast (шахсий канал) + /api/calls (сақланган нусха, захира polling).
// Медиа тўғридан-тўғри P2P; фақат очиқ STUN. Қатъий NAT ортида уланиш учун TURN сервер керак бўлади.
import { useSyncExternalStore } from 'react'
import { supabase } from './supabase'
import { api } from './api'

const DEFAULT_ICE = [{ urls: ['stun:stun.l.google.com:19302', 'stun:stun1.l.google.com:19302'] }, { urls: 'stun:stun.cloudflare.com:3478' }]
const RING_MS = 45000
const GATHER_MS = 2500

// ---------- ҳолат (React учун) ----------
const IDLE = { phase: 'idle', call: null, peers: [], local: null, muted: false, camOff: false, startedAt: 0, reason: '', minimized: false, invite: null, ready: false }
let snap = IDLE
const subs = new Set()
function set(patch) {
  snap = { ...snap, ...patch }
  subs.forEach((f) => f())
}
const subscribe = (f) => { subs.add(f); return () => subs.delete(f) }
export const useCall = () => useSyncExternalStore(subscribe, () => snap, () => IDLE)

// ---------- овоз: рингтон, қайтувчи гудок, гуруҳ таклифи ----------
let actx = null
let toneTimer = null
function ctx() {
  try {
    if (!actx) actx = new (window.AudioContext || window.webkitAudioContext)()
    if (actx.state === 'suspended') actx.resume().catch(() => {})
  } catch { actx = null }
  return actx
}
function note(freq, at, dur, gain = 0.18, type = 'sine') {
  const c = ctx()
  if (!c) return
  const o = c.createOscillator()
  const g = c.createGain()
  o.type = type
  o.frequency.value = freq
  g.gain.setValueAtTime(0.0001, c.currentTime + at)
  g.gain.exponentialRampToValueAtTime(gain, c.currentTime + at + 0.02)
  g.gain.exponentialRampToValueAtTime(0.0001, c.currentTime + at + dur)
  o.connect(g).connect(c.destination)
  o.start(c.currentTime + at)
  o.stop(c.currentTime + at + dur + 0.05)
}
const PATTERNS = {
  // Кирувчи қўнғироқ: ёқимли маримба-арпеджио, ҳар 2.2 сонияда.
  ring: { every: 2200, play: () => { [659, 784, 988, 784, 988, 1175].forEach((f, i) => note(f, i * 0.13, 0.32, 0.2, 'triangle')) } },
  // Чиқувчи: юмшоқ гудок (425 Гц), 1 сония бор / 3 сония йўқ.
  back: { every: 4000, play: () => { note(425, 0, 1, 0.08); note(425, 0.001, 1, 0.05, 'triangle') } },
}
function tone(name) {
  stopTone()
  const p = PATTERNS[name]
  if (!p) return
  p.play()
  toneTimer = setInterval(() => {
    p.play()
    if (name === 'ring') try { navigator.vibrate?.([300, 150, 300]) } catch {}
  }, p.every)
  if (name === 'ring') try { navigator.vibrate?.([300, 150, 300]) } catch {}
}
function stopTone() {
  if (toneTimer) clearInterval(toneTimer)
  toneTimer = null
  try { navigator.vibrate?.(0) } catch {}
}
const chime = () => { [880, 1320].forEach((f, i) => note(f, i * 0.16, 0.4, 0.16, 'triangle')) }
const endBeep = () => { [520, 390].forEach((f, i) => note(f, i * 0.18, 0.22, 0.12)) }

// ---------- сигнализация ----------
let account = null
let myUid = ''
let ice = DEFAULT_ICE
let channel = null
let rtOk = false
let lastId = 0
const seen = new Set()
let pollTimer = null
let pingTimer = null
let ringTimer = null
let endTimer = null
let local = null
const pcs = new Map() // uid → { pc, name, stream, state, video }
let gen = 0

const inCall = () => snap.phase !== 'idle' && snap.phase !== 'ended'

// Аккаунт ўзгарганда (кириш/чиқиш) — қайта уланиш.
export function attachCalls(acc, uid) {
  if (uid === myUid && acc === account) return
  const changed = uid !== myUid
  account = acc
  if (!changed) return
  teardown()
  myUid = uid || ''
  if (!myUid || !acc) return
  init(++gen)
}

function teardown() {
  if (inCall()) finish('', true)
  clearTimeout(pollTimer)
  pollTimer = null
  if (channel) { try { supabase?.removeChannel(channel) } catch {} channel = null }
  rtOk = false
  lastId = 0
  seen.clear()
  set({ ...IDLE })
}

async function init(g) {
  const r = await api('/api/calls', { account })
  if (g !== gen) return
  if (!r.ok) {
    // supabase_v1_2.sql ишга туширилмаган ёки тармоқ йўқ — кейинроқ яна уриниб кўрамиз.
    set({ ready: false, notReady: r.error === 'calls_not_ready' })
    if (r.error !== 'auth') pollTimer = setTimeout(() => { if (g === gen) init(g) }, r.error === 'calls_not_ready' ? 120000 : 20000)
    return
  }
  if (Array.isArray(r.ice) && r.ice.length) ice = r.ice
  lastId = Number(r.lastId) || 0
  set({ ready: true, notReady: false })
  ;(r.signals || []).forEach(handle)
  if (supabase && r.channel) {
    try {
      channel = supabase.channel(r.channel, { config: { broadcast: { self: false } } })
      channel.on('broadcast', { event: 'sig' }, ({ payload }) => handle(payload))
      channel.subscribe((status) => { rtOk = status === 'SUBSCRIBED' })
    } catch { rtOk = false }
  }
  schedulePoll(g)
}

// Realtime ишласа ҳам вақти-вақти билан текширамиз (йўқолган сигнал бўлмаслиги учун).
function schedulePoll(g) {
  clearTimeout(pollTimer)
  const busy = inCall()
  const ms = busy ? (rtOk ? 4000 : 1500) : rtOk ? 30000 : 6000
  pollTimer = setTimeout(async () => {
    if (g !== gen) return
    if (busy || document.visibilityState === 'visible') {
      const r = await api('/api/calls?since=' + lastId, { account })
      if (g !== gen) return
      if (r.ok) (r.signals || []).forEach(handle)
    }
    schedulePoll(g)
  }, ms)
}
const kick = () => { if (myUid) schedulePoll(gen) }

function handle(s) {
  if (!s || !s.kind) return
  const key = s.id ? 'i' + s.id : 'r' + s.callId
  if (seen.has(key)) return
  seen.add(key)
  if (seen.size > 500) seen.clear()
  if (s.id > lastId) lastId = s.id
  const p = s.payload || {}
  const mine = snap.call && snap.call.id === s.callId

  switch (s.kind) {
    case 'ring':
      if (p.scope === 'group') {
        if (inCall() || mine) return
        set({ invite: { callId: s.callId, groupId: p.groupId, groupName: p.groupName || '', name: p.name || '', kind: p.kind || 'audio' } })
        chime()
        setTimeout(() => { if (snap.invite?.callId === s.callId) set({ invite: null }) }, 60000)
        return
      }
      if (inCall()) { api('/api/calls', { account, method: 'POST', body: { action: 'busy', callId: s.callId } }); return }
      set({ phase: 'incoming', call: { id: s.callId, scope: 'direct', kind: p.kind === 'video' ? 'video' : 'audio', peer: { uid: s.from, name: p.name || 'MIŞ', photo: p.photo || '' } }, reason: '', minimized: false, invite: null })
      tone('ring')
      clearTimeout(ringTimer)
      ringTimer = setTimeout(() => { if (snap.phase === 'incoming' && snap.call?.id === s.callId) finish('callMissed') }, RING_MS)
      kick()
      return
    case 'accept':
      if (mine && snap.phase === 'outgoing') {
        stopTone()
        clearTimeout(ringTimer)
        set({ phase: 'connecting' })
        connectTo(s.from, snap.call.peer?.name, true)
      }
      return
    case 'decline':
    case 'busy':
      if (mine) finish(s.kind === 'busy' ? 'callBusy' : 'callDeclined')
      return
    case 'offer':
      if (mine) answerOffer(s.from, p)
      return
    case 'answer': {
      const e = pcs.get(s.from)
      if (mine && e && e.pc.signalingState === 'have-local-offer') e.pc.setRemoteDescription({ type: 'answer', sdp: p.sdp }).catch(() => {})
      return
    }
    case 'join':
      if (mine && snap.call.scope === 'group') { pcs.set(s.from, pcs.get(s.from) || { pc: null, name: p.name || 'MIŞ', stream: null, state: 'new' }); emitPeers() }
      return
    case 'leave':
      if (mine) { closePeer(s.from); emitPeers() }
      return
    case 'hangup':
      if (mine) finish(snap.phase === 'incoming' ? 'callMissed' : 'callEnded')
      return
    default:
  }
}

// ---------- медиа ва P2P ----------
async function getMedia(kind) {
  if (!navigator.mediaDevices?.getUserMedia) throw new Error('callUnsupported')
  try {
    return await navigator.mediaDevices.getUserMedia({
      audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true },
      video: kind === 'video' ? { facingMode: 'user', width: { ideal: 640 }, height: { ideal: 480 }, frameRate: { ideal: 24, max: 30 } } : false,
    })
  } catch (e) {
    throw new Error(kind === 'video' ? 'callNoCam' : 'callNoMic')
  }
}

function emitPeers() {
  set({ peers: [...pcs.entries()].map(([uid, e]) => ({ uid, name: e.name || 'MIŞ', stream: e.stream, state: e.state })) })
}

function closePeer(uid) {
  const e = pcs.get(uid)
  if (!e) return
  try { e.pc?.close() } catch {}
  pcs.delete(uid)
}

// ICE номзодлари SDP ичида юборилади (тўлиқ йиғилишини кутамиз, кўпи билан 2.5 сония).
function gathered(pc) {
  if (pc.iceGatheringState === 'complete') return Promise.resolve()
  return new Promise((res) => {
    const done = () => { pc.removeEventListener('icegatheringstatechange', check); clearTimeout(t); res() }
    const check = () => { if (pc.iceGatheringState === 'complete') done() }
    const t = setTimeout(done, GATHER_MS)
    pc.addEventListener('icegatheringstatechange', check)
  })
}

function makePeer(uid, name) {
  const pc = new RTCPeerConnection({ iceServers: ice })
  const entry = { pc, name: name || pcs.get(uid)?.name || 'MIŞ', stream: null, state: 'connecting' }
  pcs.set(uid, entry)
  local?.getTracks().forEach((t) => pc.addTrack(t, local))
  pc.ontrack = (e) => {
    entry.stream = e.streams[0] || new MediaStream([e.track])
    emitPeers()
  }
  let lost = null
  pc.onconnectionstatechange = () => {
    if (pcs.get(uid) !== entry) return
    entry.state = pc.connectionState
    if (pc.connectionState === 'connected') {
      clearTimeout(lost)
      if (snap.phase !== 'active') set({ phase: 'active', startedAt: snap.startedAt || Date.now() })
    } else if (pc.connectionState === 'failed') {
      if (snap.call?.scope === 'direct') finish('callFailed')
      else closePeer(uid)
    } else if (pc.connectionState === 'disconnected') {
      clearTimeout(lost)
      lost = setTimeout(() => {
        if (pcs.get(uid) !== entry || pc.connectionState === 'connected') return
        if (snap.call?.scope === 'direct') finish('callLost')
        else { closePeer(uid); emitPeers() }
      }, 9000)
    }
    emitPeers()
  }
  emitPeers()
  return entry
}

const sendSignal = (to, kind, sdp) => api('/api/calls', { account, method: 'POST', body: { action: 'signal', callId: snap.call?.id, to, kind, payload: { sdp, video: snap.call?.kind === 'video' } } })

async function connectTo(uid, name, initiator) {
  if (!initiator) return
  const { pc } = makePeer(uid, name)
  try {
    await pc.setLocalDescription(await pc.createOffer())
    await gathered(pc)
    if (pcs.get(uid)?.pc !== pc) return
    const r = await sendSignal(uid, 'offer', pc.localDescription.sdp)
    if (!r.ok && snap.call?.scope === 'direct') finish('callFailed')
  } catch {
    if (snap.call?.scope === 'direct') finish('callFailed')
  }
}

async function answerOffer(uid, p) {
  if (!p?.sdp || !local) return
  const existing = pcs.get(uid)
  if (existing?.pc) {
    // Икки томон бир вақтда offer юборса: uid'и кичиги ўз offer'ини сақлайди.
    if (existing.pc.signalingState === 'have-local-offer' && myUid < uid) return
    closePeer(uid)
  }
  const { pc } = makePeer(uid, existing?.name)
  try {
    await pc.setRemoteDescription({ type: 'offer', sdp: p.sdp })
    await pc.setLocalDescription(await pc.createAnswer())
    await gathered(pc)
    if (pcs.get(uid)?.pc !== pc) return
    await sendSignal(uid, 'answer', pc.localDescription.sdp)
  } catch {
    if (snap.call?.scope === 'direct') finish('callFailed')
  }
}

function startPing() {
  clearInterval(pingTimer)
  pingTimer = setInterval(async () => {
    if (!snap.call?.id) return
    const r = await api('/api/calls', { account, method: 'POST', body: { action: 'ping', callId: snap.call.id } })
    if (r.ok && r.over && snap.call?.scope === 'direct') finish('callEnded')
  }, 20000)
}

// Қўнғироқни тугатиш (сервер хабардор қилинади, агар notify бўлса).
function finish(reason, silent = false) {
  stopTone()
  clearTimeout(ringTimer)
  clearInterval(pingTimer)
  for (const uid of [...pcs.keys()]) closePeer(uid)
  local?.getTracks().forEach((t) => t.stop())
  local = null
  if (silent) { set({ ...IDLE, ready: snap.ready }); return }
  if (reason) endBeep()
  set({ phase: 'ended', reason, peers: [], local: null, invite: null })
  clearTimeout(endTimer)
  endTimer = setTimeout(() => { if (snap.phase === 'ended') set({ ...IDLE, ready: snap.ready }) }, 1800)
  kick()
}

const post = (body) => api('/api/calls', { account, method: 'POST', body })

const ERR = { busy: 'callBusy', calls_not_ready: 'callsNotReady', groups_not_ready: 'callsNotReady', forbidden: 'callForbidden', blocked: 'chatBlocked', you_blocked: 'chatYouBlocked', too_many: 'errTooMany', banned: 'errBanned', not_found: 'callForbidden', call_over: 'callEnded' }

// ---------- оммавий амаллар ----------
// 1:1 қўнғироқ: { peer, name, photo, kind: 'audio' | 'video' }.
export async function startCall({ peer, name, photo, kind }) {
  if (inCall() || !myUid) return
  clearTimeout(endTimer)
  set({ phase: 'outgoing', call: { id: '', scope: 'direct', kind, peer: { uid: peer, name: name || 'MIŞ', photo: photo || '' } }, reason: '', minimized: false, muted: false, camOff: false, startedAt: 0, invite: null })
  ctx()
  try {
    local = await getMedia(kind)
  } catch (e) {
    finish(e.message)
    return
  }
  set({ local })
  const r = await post({ action: 'start', peer, kind })
  if (snap.phase !== 'outgoing') return
  if (!r.ok) { finish(ERR[r.error] || 'callFailed'); return }
  set({ call: { ...snap.call, id: r.callId, peer: { ...snap.call.peer, ...(r.peer?.photo ? { photo: r.peer.photo } : {}) } } })
  tone('back')
  startPing()
  clearTimeout(ringTimer)
  ringTimer = setTimeout(() => { if (snap.phase === 'outgoing') hangup('callNoAnswer') }, RING_MS)
  kick()
}

// Гуруҳдаги ommaviy ovozli (ёки видео) suhbat: бошлаш ёки давом этаётганига қўшилиш.
export async function startGroupCall({ groupId, groupName, kind = 'audio' }) {
  if (inCall() || !myUid) return
  clearTimeout(endTimer)
  set({ phase: 'connecting', call: { id: '', scope: 'group', kind, groupId, groupName: groupName || '' }, reason: '', minimized: false, muted: false, camOff: false, startedAt: 0, invite: null })
  ctx()
  try {
    local = await getMedia(kind)
  } catch (e) {
    finish(e.message)
    return
  }
  set({ local })
  const r = await post({ action: 'start', groupId, kind })
  if (snap.phase !== 'connecting') return
  if (!r.ok) { finish(ERR[r.error] || 'callFailed'); return }
  set({ phase: 'active', startedAt: Date.now(), call: { ...snap.call, id: r.callId, kind: r.kind || kind } })
  for (const p of r.participants || []) connectTo(p.uid, p.name, true)
  emitPeers()
  startPing()
  kick()
}

export function joinInvite() {
  const inv = snap.invite
  if (!inv) return
  set({ invite: null })
  startGroupCall({ groupId: inv.groupId, groupName: inv.groupName, kind: inv.kind })
}
export const dismissInvite = () => set({ invite: null })

export async function accept() {
  if (snap.phase !== 'incoming') return
  stopTone()
  clearTimeout(ringTimer)
  const call = snap.call
  set({ phase: 'connecting' })
  try {
    local = await getMedia(call.kind)
  } catch (e) {
    post({ action: 'decline', callId: call.id })
    finish(e.message)
    return
  }
  set({ local })
  const r = await post({ action: 'accept', callId: call.id })
  if (!r.ok) { finish(ERR[r.error] || 'callFailed'); return }
  startPing()
  kick()
}

export async function decline() {
  if (snap.phase !== 'incoming') return
  const id = snap.call.id
  finish('')
  post({ action: 'decline', callId: id })
}

export async function hangup(reason = 'callEnded') {
  const id = snap.call?.id
  finish(reason)
  if (id) post({ action: 'hangup', callId: id })
}

export function toggleMute() {
  const muted = !snap.muted
  local?.getAudioTracks().forEach((t) => { t.enabled = !muted })
  set({ muted })
}

export function toggleCam() {
  const camOff = !snap.camOff
  local?.getVideoTracks().forEach((t) => { t.enabled = !camOff })
  set({ camOff })
}

// Олд ва орқа камера алмашинуви.
let facing = 'user'
export async function switchCam() {
  if (!local?.getVideoTracks().length) return
  facing = facing === 'user' ? 'environment' : 'user'
  try {
    const s = await navigator.mediaDevices.getUserMedia({ video: { facingMode: facing, width: { ideal: 640 }, height: { ideal: 480 } } })
    const track = s.getVideoTracks()[0]
    for (const e of pcs.values()) {
      const sender = e.pc?.getSenders().find((x) => x.track?.kind === 'video')
      if (sender) await sender.replaceTrack(track)
    }
    local.getVideoTracks().forEach((t) => { local.removeTrack(t); t.stop() })
    local.addTrack(track)
    track.enabled = !snap.camOff
    set({ local: new MediaStream(local.getTracks()) })
  } catch {
    facing = facing === 'user' ? 'environment' : 'user'
  }
}

export const setMinimized = (minimized) => set({ minimized })

// Биринчи босишда AudioContext «очилади» (браузерлар рухсатсиз овоз чиқармайди).
if (typeof window !== 'undefined') {
  const unlock = () => { if (!myUid) return; ctx(); window.removeEventListener('pointerdown', unlock) }
  window.addEventListener('pointerdown', unlock)
}
