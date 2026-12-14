'use client'
// v1.2: бепул WebRTC аудио/видео қўнғироқлар ва гуруҳдаги ommaviy ovozli suhbat.
// Сигнализация: Supabase Realtime Broadcast (шахсий канал) + /api/calls (сақланган нусха, захира polling).
// Медиа тўғридан-тўғри P2P; фақат очиқ STUN. Қатъий NAT ортида уланиш учун TURN сервер керак бўлади.
// v1.2.1: тезкор уланиш (1–2 сония): канал илова очилиши билан обуна қилинади, Realtime ишлаши текширилади,
// offer жиринглаш пайтидаёқ юборилади, ICE номзодлари олдиндан йиғилади (iceCandidatePoolSize).
import { useSyncExternalStore } from 'react'
import { supabase } from './supabase'
import { api } from './api'

const DEFAULT_ICE = [
  { urls: 'stun:stun.l.google.com:19302' },
  { urls: 'stun:stun1.l.google.com:19302' },
  { urls: 'stun:stun.cloudflare.com:3478' },
]
// Номзодлар RTCPeerConnection яратилиши биланоқ йиғила бошлайди; битта транспорт (max-bundle) — тезроқ.
const PC_CONFIG = { iceCandidatePoolSize: 10, bundlePolicy: 'max-bundle', rtcpMuxPolicy: 'require' }
const RING_MS = 45000
// ICE номзодларини кутишнинг энг узоқ вақти (srflx келиши билан эртароқ юборилади).
const GATHER_MS = 1500
const GATHER_TURN_MS = 2500
const CH_KEY = 'mish_rt_ch'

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
let chName = ''
let rtOk = false
// Realtime ростдан хабар етказяптими (сервердан «echo» келди) — шунгача тез polling.
let rtLive = false
let echoTimer = null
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

function dropChannel() {
  clearTimeout(echoTimer)
  if (channel) { try { supabase?.removeChannel(channel) } catch {} }
  channel = null
  chName = ''
  rtOk = false
  rtLive = false
}

function teardown() {
  if (inCall()) finish('', true)
  clearTimeout(pollTimer)
  pollTimer = null
  dropChannel()
  lastId = 0
  seen.clear()
  set({ ...IDLE })
}

// Шахсий канал номи (сервер HMAC билан ҳисоблайди) шу қурилмада эсда қолади — кейинги очилишда
// сервер жавобини кутмасдан дарҳол обуна бўлинади.
function cachedChannel(uid) {
  try {
    const v = JSON.parse(localStorage.getItem(CH_KEY) || 'null')
    return v && v.uid === uid && typeof v.ch === 'string' && /^mish-rt-[0-9a-f]{40}$/.test(v.ch) ? v.ch : ''
  } catch { return '' }
}
function rememberChannel(uid, ch) {
  try { localStorage.setItem(CH_KEY, JSON.stringify({ uid, ch })) } catch {}
}

function subscribeChannel(name, g) {
  if (!supabase || !name || name === chName) return
  dropChannel()
  chName = name
  try {
    const ch = supabase.channel(name, { config: { broadcast: { self: false } } })
    ch.on('broadcast', { event: 'sig' }, ({ payload }) => { if (channel === ch) { rtLive = true; handle(payload) } })
    channel = ch
    ch.subscribe((status) => {
      if (g !== gen || channel !== ch) return
      const was = rtOk
      rtOk = status === 'SUBSCRIBED'
      if (rtOk && !was) probe(g)
      // Уланиш узилди ёки тикланди — ўтказиб юборилган сигналларни дарҳол сўраймиз.
      if (rtOk !== was) kick(true)
    })
  } catch { dropChannel() }
}

// Сервердан ўз каналимга «echo» сўраймиз: келса — Realtime ростдан ишлаяпти (polling сийраклашади),
// келмаса — тез polling'да қоламиз (қўнғироқ барибир 1–2 сонияда етиб боради).
function probe(g) {
  clearTimeout(echoTimer)
  echoTimer = setTimeout(() => {
    if (g !== gen || !snap.ready || rtLive || !rtOk) return
    api('/api/calls', { account, method: 'POST', body: { action: 'echo' } })
  }, 300)
}

async function init(g) {
  const pre = cachedChannel(myUid)
  if (pre) subscribeChannel(pre, g)
  const r = await api('/api/calls', { account })
  if (g !== gen) return
  if (!r.ok) {
    // supabase_v1_2.sql ишга туширилмаган ёки тармоқ йўқ — кейинроқ яна уриниб кўрамиз.
    set({ ready: false, notReady: r.error === 'calls_not_ready' })
    if (r.error !== 'auth') pollTimer = setTimeout(() => { if (g === gen) init(g) }, r.error === 'calls_not_ready' ? 120000 : 20000)
    else dropChannel()
    return
  }
  if (Array.isArray(r.ice) && r.ice.length) ice = r.ice
  lastId = Number(r.lastId) || 0
  set({ ready: true, notReady: false })
  ;(r.signals || []).forEach(handle)
  if (r.channel) {
    rememberChannel(myUid, r.channel)
    if (r.channel !== chName) subscribeChannel(r.channel, g)
    else if (rtOk) probe(g)
  }
  schedulePoll(g)
}

// Realtime ишласа ҳам вақти-вақти билан текширамиз (йўқолган сигнал бўлмаслиги учун).
// Realtime тасдиқланмаган бўлса — тез-тез (қўнғироқ 1–2 сонияда етиб бориши учун).
function schedulePoll(g, wait) {
  clearTimeout(pollTimer)
  const busy = inCall()
  const live = rtOk && rtLive
  const ms = wait ?? (busy ? (live ? 4000 : 1200) : live ? 25000 : 5000)
  pollTimer = setTimeout(async () => {
    if (g !== gen) return
    if (inCall() || document.visibilityState === 'visible') {
      const r = await api('/api/calls?since=' + lastId, { account })
      if (g !== gen) return
      if (r.ok) (r.signals || []).forEach(handle)
    }
    schedulePoll(g)
  }, ms)
}
// now — дарҳол текшириш (илова олдинга чиққанда, тармоқ ёки Realtime қайта уланганда).
const kick = (now = false) => { if (myUid && snap.ready) schedulePoll(gen, now ? 0 : undefined) }

function handle(s) {
  if (!s || !s.kind) return
  if (s.kind === 'echo') { rtLive = true; return }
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
        const e = pcs.get(s.from)
        if (!e?.pc) connectTo(s.from, snap.call.peer?.name, true)
        // Эски мижоз жиринглаш пайтида offer'ни қабул қилмайди — унга offer'ни қайта юборамиз.
        else if (!p.fast && e.offerSdp && e.pc.signalingState === 'have-local-offer') sendSignal(s.from, 'offer', e.offerSdp)
      }
      return
    case 'decline':
    case 'busy':
      if (mine) finish(s.kind === 'busy' ? 'callBusy' : 'callDeclined')
      return
    case 'offer':
      if (!mine) return
      // Ҳали жиринглаяпти: offer'ни олдиндан қабул қилиб қўямиз — «Qabul qilish» босилганда жавоб дарҳол кетади.
      if (snap.phase === 'incoming' && snap.call.scope === 'direct') preOffer(s.from, p)
      else answerOffer(s.from, p)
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

const hasTurn = () => ice.some((x) => [].concat(x.urls || []).some((u) => /^turns?:/.test(String(u))))

// ICE номзодлари SDP ичида юборилади. Йиғилиш тугашини кутамиз, лекин ташқи (srflx) номзод келиши
// биланоқ (TURN бўлса — relay ҳам) эртароқ тўхтаймиз. Тингловчилар setLocalDescription'дан ОЛДИН уланади.
function gathered(pc) {
  if (pc.iceGatheringState === 'complete') return Promise.resolve()
  const turn = hasTurn()
  return new Promise((res) => {
    let srflx = false
    let relay = false
    let quiet = null
    const done = () => {
      pc.removeEventListener('icegatheringstatechange', check)
      pc.removeEventListener('icecandidate', onCand)
      clearTimeout(t)
      clearTimeout(quiet)
      res()
    }
    const check = () => { if (pc.iceGatheringState === 'complete') done() }
    const onCand = (e) => {
      if (!e.candidate) { done(); return }
      const c = e.candidate.candidate || ''
      if (c.includes(' typ srflx')) srflx = true
      if (c.includes(' typ relay')) relay = true
      if (srflx && (!turn || relay)) { clearTimeout(quiet); quiet = setTimeout(done, 120) }
    }
    const t = setTimeout(done, turn ? GATHER_TURN_MS : GATHER_MS)
    pc.addEventListener('icegatheringstatechange', check)
    pc.addEventListener('icecandidate', onCand)
  })
}

// Маҳаллий SDP (offer ёки answer) — номзодлари билан бирга.
async function describe(pc, create) {
  const wait = gathered(pc)
  await pc.setLocalDescription(await create())
  await wait
  return pc.localDescription?.sdp || ''
}

function makePeer(uid, name) {
  const pc = new RTCPeerConnection({ iceServers: ice, ...PC_CONFIG })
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
      // Жавоб «accept» сигналидан олдин етиб келиши мумкин — гудок ва кутиш таймери шу ерда ҳам тўхтайди.
      stopTone()
      clearTimeout(ringTimer)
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
  const entry = makePeer(uid, name)
  const { pc } = entry
  try {
    const sdp = await describe(pc, () => pc.createOffer())
    if (pcs.get(uid)?.pc !== pc) return
    entry.offerSdp = sdp
    const r = await sendSignal(uid, 'offer', sdp)
    if (!r.ok && snap.call?.scope === 'direct') finish('callFailed')
  } catch {
    if (snap.call?.scope === 'direct') finish('callFailed')
  }
}

async function answerOffer(uid, p) {
  if (!p?.sdp || !local) return
  const existing = pcs.get(uid)
  if (existing?.pc) {
    // Шу offer аллақачон қабул қилинган (қайта юборилган нусха) — эътиборсиз.
    if (existing.remoteSdp === p.sdp) return
    // Икки томон бир вақтда offer юборса: uid'и кичиги ўз offer'ини сақлайди.
    if (existing.pc.signalingState === 'have-local-offer' && myUid < uid) return
    closePeer(uid)
  }
  const entry = makePeer(uid, existing?.name)
  const { pc } = entry
  entry.remoteSdp = p.sdp
  try {
    await pc.setRemoteDescription({ type: 'offer', sdp: p.sdp })
    const sdp = await describe(pc, () => pc.createAnswer())
    if (pcs.get(uid)?.pc !== pc) return
    await sendSignal(uid, 'answer', sdp)
  } catch {
    if (snap.call?.scope === 'direct') finish('callFailed')
  }
}

// Кирувчи 1:1 қўнғироқ: offer жиринглаш пайтида келади — уланишни олдиндан тайёрлаймиз
// (медиа ҳали йўқ; ICE номзодлари шу вақтда йиғилади).
function preOffer(uid, p) {
  if (!p?.sdp) return
  if (pcs.get(uid)?.remoteSdp === p.sdp) return
  closePeer(uid)
  const entry = makePeer(uid, snap.call?.peer?.name)
  entry.remoteSdp = p.sdp
  entry.ready = entry.pc.setRemoteDescription({ type: 'offer', sdp: p.sdp }).then(() => true, () => {
    if (pcs.get(uid) === entry) { closePeer(uid); emitPeers() }
    return false
  })
}

// «Qabul qilish»: олдиндан қабул қилинган offer'га медиа қўшиб, дарҳол жавоб юборамиз.
async function answerPrepared(uid, entry) {
  const { pc } = entry
  try {
    local.getTracks().forEach((t) => pc.addTrack(t, local))
    const sdp = await describe(pc, () => pc.createAnswer())
    if (pcs.get(uid)?.pc !== pc) return
    const r = await sendSignal(uid, 'answer', sdp)
    if (!r.ok) finish('callFailed')
  } catch {
    if (pcs.get(uid)?.pc === pc) finish('callFailed')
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
  // Сервер қўнғироқни яратаётган пайтда offer тайёрланади (ICE номзодлари параллел йиғилади).
  const entry = makePeer(peer, name)
  const offer = describe(entry.pc, () => entry.pc.createOffer()).catch(() => '')
  const r = await post({ action: 'start', peer, kind })
  if (snap.phase !== 'outgoing') return
  if (!r.ok) { finish(ERR[r.error] || 'callFailed'); return }
  set({ call: { ...snap.call, id: r.callId, peer: { ...snap.call.peer, ...(r.peer?.photo ? { photo: r.peer.photo } : {}) } } })
  tone('back')
  startPing()
  clearTimeout(ringTimer)
  ringTimer = setTimeout(() => { if (snap.phase === 'outgoing') hangup('callNoAnswer') }, RING_MS)
  kick()
  // Offer суҳбатдош ҳали жиринглаётганда юборилади: у «Qabul qilish»ни босиши билан жавоб қайтаради.
  const sdp = await offer
  if (snap.call?.id !== r.callId || pcs.get(peer) !== entry) return
  if (!sdp) { hangup('callFailed'); return }
  entry.offerSdp = sdp
  sendSignal(peer, 'offer', sdp)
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
  // Offer жиринглаш пайтида келган бўлса — «accept» ва жавоб параллел юборилади (энг тез йўл).
  const uid = call.peer?.uid
  const entry = pcs.get(uid)
  const fast = !!(entry?.ready && (await entry.ready) && pcs.get(uid) === entry)
  if (snap.call?.id !== call.id || snap.phase !== 'connecting') return
  const sent = post({ action: 'accept', callId: call.id, fast })
  if (fast) answerPrepared(uid, entry)
  const r = await sent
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
  // Илова олдинга чиқса ёки тармоқ қайтса — кирувчи қўнғироқларни дарҳол текширамиз.
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') kick(true) })
  window.addEventListener('online', () => kick(true))
  // v1.6: push келди ёки қўнғироқ билдиришномаси босилди.
  window.addEventListener('mish-push', () => kick(true))
}
