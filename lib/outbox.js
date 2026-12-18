'use client'
// v1.6: чат навбати. Хабар дарҳол экранга чиқади (🕒), файл юклаш ва серверга ёзиш эса орқа фонда кетади (✓).
//   • Ҳар хабарнинг id'сини қурилма ўзи беради (UUID): қайта юборилса ҳам базада иккита бўлиб қолмайди.
//   • Ҳар чатда икки йўл бор: матн/локация ва овоз/файл. Катта видео юкланаётганда матн кутиб қолмайди.
//   • Чатдан чиқилса ҳам юбориш давом этади. Юборилмаган матн илова ёпилса ҳам сақланиб қолади.
import { useSyncExternalStore } from 'react'
import { api, uploadVoice } from './api'
import { uploadFile } from './upload'
import { pcmToMp3 } from './audio'
import { toWav } from './recorder'

const KEY = 'mish_outbox_v1'
const KEEP_MS = 3600000 // сақланган матн шундан эски бўлса, ўзи юборилмайди («Qayta yuborish» кўринади)
const RETRY_MS = [1500, 4000, 10000]
// Вақтинчалик хатолар: ўзи қайта уринади.
const RETRY = ['network', 'db_error', 'upload_failed', 'voice_failed', 'too_many']

let items = []
let owner = { uid: '', account: null }
const listeners = new Set()
const lanes = new Set() // ҳозир ишлаётган йўллар
const previews = new Map() // id → қурилмадаги файл (серверники юкланиб, расм «милтиллаб» кетмаслиги учун)

const emit = (next) => { items = next; listeners.forEach((f) => f()) }
const patch = (id, part) => emit(items.map((x) => (x.id === id ? { ...x, ...part } : x)))
const find = (id) => items.find((x) => x.id === id)

const EMPTY = []
const subscribe = (f) => { listeners.add(f); return () => listeners.delete(f) }
export const useOutbox = () => useSyncExternalStore(subscribe, () => items, () => EMPTY)

export const threadOf = (listingId, peer) => listingId + '|' + peer
export const previewOf = (id) => previews.get(id) || ''

export function uuid() {
  if (crypto.randomUUID) return crypto.randomUUID()
  const b = crypto.getRandomValues(new Uint8Array(16))
  b[6] = (b[6] & 15) | 64
  b[8] = (b[8] & 63) | 128
  const h = [...b].map((x) => x.toString(16).padStart(2, '0')).join('')
  return [h.slice(0, 8), h.slice(8, 12), h.slice(12, 16), h.slice(16, 20), h.slice(20)].join('-')
}

// Хабар аввал экранга чизилсин, оғир иш (сиқиш, кодлаш) ундан кейин бошлансин.
const painted = () => new Promise((resolve) => {
  const t = setTimeout(resolve, 120)
  requestAnimationFrame(() => setTimeout(() => { clearTimeout(t); resolve() }, 0))
})

// Кутиш: тармоқ қайтса ёки хабар бекор қилинса — дарҳол тугайди.
const pause = (ms, signal) => new Promise((resolve) => {
  const done = () => { clearTimeout(t); window.removeEventListener('online', done); signal?.removeEventListener('abort', done); resolve() }
  const t = setTimeout(done, ms)
  window.addEventListener('online', done)
  signal?.addEventListener('abort', done)
})

function keepPreview(id, url) {
  const old = previews.get(id)
  if (old && old !== url) URL.revokeObjectURL(old)
  previews.set(id, url)
  // Хотира тўлиб кетмаслиги учун фақат охирги 40 та файл ушлаб турилади.
  for (const [key, value] of previews) {
    if (previews.size <= 40) break
    if (find(key)) continue
    URL.revokeObjectURL(value)
    previews.delete(key)
  }
}
function dropPreview(id) {
  const url = previews.get(id)
  if (url) URL.revokeObjectURL(url)
  previews.delete(id)
}

// Матн ва локация қурилмада сақланади. «Shaxsiy seyf» ёзувлари эса очиқ ҳолда сақланмайди.
function persist() {
  try {
    const list = items.filter((x) => x.status !== 'sent' && x.lane === 'text' && x.job.listingId !== 'saved').slice(-50)
      .map(({ id, message, job }) => ({ id, message: { ...message, local: undefined }, job }))
    if (list.length) localStorage.setItem(KEY, JSON.stringify({ uid: owner.uid, list }))
    else localStorage.removeItem(KEY)
  } catch {}
}

function restore() {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) || 'null')
    if (!saved || saved.uid !== owner.uid || !Array.isArray(saved.list)) return
    const add = saved.list.filter((x) => x?.id && x.job?.payload && x.message && !find(x.id)).map((x) => ({
      ...x, thread: threadOf(x.job.listingId, x.job.peer), lane: 'text', progress: 0, error: '', abort: new AbortController(),
      status: Date.now() - Date.parse(x.message.at) < KEEP_MS ? 'sending' : 'failed',
    }))
    if (add.length) { emit([...items, ...add]); add.forEach(run) }
  } catch {}
}

// Аккаунт ўзгарса ёки чиқилса — навбат тозаланади: бошқа одам номидан ҳеч нарса кетмайди.
export function bindOutbox(uid, account) {
  const changed = owner.uid !== uid
  const had = owner.uid
  owner = { uid, account }
  if (!changed) return
  if (had) {
    items.forEach((x) => { x.abort?.abort(); dropPreview(x.id) })
    emit([])
    try { localStorage.removeItem(KEY) } catch {}
  }
  if (uid) restore()
}

// message — дарҳол кўринадиган хабар; payload — тайёр мазмун (матн, локация);
// voice — { samples, rate, seconds, peaks };  media — { blob } ёки { work(onProgress) → out }, preview.
export function enqueue({ listingId, peer, senderName, replyTo, message, payload, voice, media, onSent }) {
  const id = uuid()
  const lane = voice || media ? 'file' : 'text'
  const msg = { mine: true, body: '', at: new Date().toISOString(), ...message, id }
  if (voice) {
    // Овоз файли (WAV) хабар чизилгандан кейин тайёрланади: хабар ва киритиш майдони кутмайди.
    Object.assign(msg, { voiceUrl: 'about:blank', voiceSeconds: voice.seconds, voicePeaks: voice.peaks })
    painted().then(() => {
      const x = find(id)
      if (!x || previews.has(id)) return
      keepPreview(id, URL.createObjectURL(toWav(voice.samples, voice.rate)))
      patch(id, { message: { ...x.message, voiceUrl: previews.get(id) } })
    })
  } else if (media?.preview) keepPreview(id, media.preview)
  const item = {
    id, lane, thread: threadOf(listingId, peer), status: 'sending', progress: 0, error: '', message: msg,
    job: { listingId, peer, senderName, replyTo: replyTo || '', payload: payload || null },
    voice, media, onSent, abort: new AbortController(),
  }
  emit([...items, item])
  persist()
  run(item)
  return id
}

export function retry(id) {
  const x = find(id)
  if (!x || x.status !== 'failed') return
  // Қайта юборилган хабар навбат охирига ўтади.
  emit([...items.filter((i) => i.id !== id), { ...x, status: 'sending', error: '', progress: 0, abort: new AbortController() }])
  run(x)
}

export function cancel(id) {
  find(id)?.abort?.abort()
  dropPreview(id)
  emit(items.filter((x) => x.id !== id))
  persist()
}

// Сервер рўйхатида пайдо бўлган хабарлар навбатдан олинади (экранда алмашув сезилмайди).
// before — шу пайтдан аввал юборилгани рўйхатда бўлмаса ҳам олинади (эски ёки ўчирилган).
export function settle(thread, ids, before) {
  const next = items.filter((x) => x.thread !== thread || x.status !== 'sent' || !(ids.has(x.id) || x.sentAt < before))
  if (next.length !== items.length) emit(next)
}

async function run({ thread, lane }) {
  const key = thread + '|' + lane
  if (lanes.has(key)) return
  lanes.add(key)
  try {
    await painted()
    for (;;) {
      const x = items.find((i) => i.thread === thread && i.lane === lane && i.status === 'sending')
      if (!x) break
      await deliver(x.id)
    }
  } finally {
    lanes.delete(key)
  }
}

async function deliver(id) {
  const uid = owner.uid
  for (let attempt = 0; ;) {
    const x = find(id)
    if (!x || owner.uid !== uid) return
    let r
    try { r = await send(x) } catch { r = { ok: false, error: navigator.onLine === false ? 'network' : 'build_failed' } }
    if (find(id)?.posting) patch(id, { posting: false })
    const cur = find(id)
    if (!cur || owner.uid !== uid) return // бекор қилинди ёки аккаунтдан чиқилди
    if (r.ok) {
      patch(id, {
        status: 'sent', sentAt: Date.now(), progress: 1, voice: null, media: null,
        message: { ...cur.message, ...(r.message || {}), id, reply: cur.message.reply || null },
      })
      persist()
      cur.onSent?.(r)
      return
    }
    const offline = r.error === 'network' && navigator.onLine === false
    if (RETRY.includes(r.error) && (offline || attempt < RETRY_MS.length)) {
      // Интернет йўқ бўлса — 🕒 туради, тармоқ қайтиши билан кетади.
      await pause(offline ? 30000 : r.error === 'too_many' ? 20000 : RETRY_MS[attempt], cur.abort?.signal)
      if (!offline) attempt++
      continue
    }
    patch(id, { status: 'failed', error: r.error || 'network' })
    persist()
    return
  }
}

// Юкланган файл манзили job.payload'да қолади: қайта уринишда файл иккинчи марта юкланмайди.
async function send(x) {
  const { job } = x
  const { account } = owner
  if (!job.payload && x.voice) {
    const v = x.voice
    v.blob ||= await pcmToMp3(v.samples, v.rate)
    const up = await uploadVoice(account, v, { saved: job.listingId === 'saved' })
    if (!up.ok) return up
    job.payload = { voiceUrl: up.voiceUrl, voiceSeconds: up.voiceSeconds, voicePeaks: v.peaks }
  }
  if (!job.payload && x.media) {
    const m = x.media
    let shown = 0
    // Видео сиқиш — 0–50%, юклаш — қолгани; бошқа файлда фақат юклаш.
    const step = (from, to) => (p) => {
      const n = from + (to - from) * p
      if (n - shown >= 0.02 || n === to) { shown = n; patch(x.id, { progress: n }) }
    }
    let squeezed = false
    m.out ||= m.work ? await m.work((p) => { squeezed = true; step(0, 0.5)(p) }) : m
    const out = m.out
    if (!find(x.id)) return { ok: false, error: 'cancelled' }
    if (m.kind === 'image' && out.blob !== m.blob && !m.shown) {
      m.shown = true
      const url = URL.createObjectURL(out.blob)
      keepPreview(x.id, url)
      const cur = find(x.id)
      patch(x.id, { message: { ...cur.message, media: { ...cur.message.media, url, meta: { ...cur.message.media.meta, w: out.w, h: out.h } } } })
    }
    // v1.8.5: seyf файли ёпиқ «vault»га юкланади.
    const purpose = job.listingId === 'saved' ? 'saved' : 'chat'
    const up = await uploadFile(account, out.blob, { purpose, name: out.name, onProgress: step(squeezed ? 0.5 : 0, 1), signal: x.abort?.signal })
    if (!up.ok) return up
    let overlay = ''
    if (out.overlay) {
      const ov = await uploadFile(account, out.overlay, { purpose, name: 'overlay.png' })
      if (!ov.ok) return ov
      overlay = ov.url
    }
    job.payload = {
      body: x.message.body,
      media: { url: up.url, kind: m.kind, name: out.name, size: out.blob.size, mime: out.blob.type, overlay, trim: out.trim, w: out.w, h: out.h },
    }
  }
  if (!find(x.id)) return { ok: false, error: 'cancelled' }
  // Серверга кетди — энди бекор қилиб бўлмайди (тугма кўринмайди).
  patch(x.id, { posting: true })
  const { listingId, peer, senderName, replyTo, payload } = job
  if (listingId === 'saved') return api('/api/saved', { account, method: 'POST', timeout: 25000, body: { clientId: x.id, ...payload } })
  const common = { clientId: x.id, senderName, body: '', ...(replyTo ? { replyTo } : {}), ...payload }
  if (listingId === 'group') return api('/api/groups/messages', { account, method: 'POST', timeout: 25000, body: { id: peer, ...common } })
  return api('/api/chat', { account, method: 'POST', timeout: 25000, body: { listingId, peer, ...common } })
}

// Файл ҳали юборилмаган бўлса, саҳифа ёпилишидан олдин браузер огоҳлантиради.
if (typeof window !== 'undefined') {
  window.addEventListener('beforeunload', (e) => {
    if (items.some((x) => x.status !== 'sent' && x.lane === 'file')) e.preventDefault()
  })
}
