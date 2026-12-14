'use client'
// Овозли ёзувни MP3'га айлантириш. iPhone (mp4/AAC) ва Android/Desktop (webm/opus)
// ҳар хил формат ёзади; MP3 эса барча қурилмаларда бир хил очилади.

const RATE = 22050
const KBPS = 48
const SILENCE = 0.001

// Микрофон фақат жимлик ёзганми (кодлашдан олдин билиш учун).
export function isSilent(samples) {
  for (let i = 0; i < samples.length; i++) if (Math.abs(samples[i]) >= SILENCE) return false
  return true
}

// Кодлаш орасида браузерга навбат берилади. setTimeout орқа фонда 1 сонияга чўзилади, MessageChannel эса йўқ.
const breathe = () => new Promise((resolve) => {
  const { port1, port2 } = new MessageChannel()
  port1.onmessage = () => { port1.close(); resolve() }
  port2.postMessage(0)
})

function decode(ctx, data) {
  return new Promise((resolve, reject) => {
    const p = ctx.decodeAudioData(data, resolve, reject)
    p?.catch(reject)
  })
}

// Қайтаради: MP3 Blob. Микрофон жимлик ёзган бўлса Error('silent').
export async function toMp3(blob) {
  const Offline = window.OfflineAudioContext || window.webkitOfflineAudioContext
  const source = await decode(new Offline(1, 1, 44100), await blob.arrayBuffer())

  // Моно, 22.05 kHz'га ўтказиш.
  const ctx = new Offline(1, Math.max(1, Math.ceil(source.duration * RATE)), RATE)
  const node = ctx.createBufferSource()
  node.buffer = source
  node.connect(ctx.destination)
  node.start()
  return encodeMp3((await ctx.startRendering()).getChannelData(0))
}

// v14: PCM (Float32) → MP3. Ёзув частотасидан 22.05 kHz'га ўтказилади.
export async function pcmToMp3(samples, rate) {
  const Offline = window.OfflineAudioContext || window.webkitOfflineAudioContext
  if (!samples.length) throw new Error('silent')
  const length = Math.max(1, Math.ceil((samples.length / rate) * RATE))
  const ctx = new Offline(1, length, RATE)
  const buffer = ctx.createBuffer(1, samples.length, rate)
  buffer.getChannelData(0).set(samples)
  const node = ctx.createBufferSource()
  node.buffer = buffer
  node.connect(ctx.destination)
  node.start()
  return encodeMp3((await ctx.startRendering()).getChannelData(0))
}

async function encodeMp3(samples) {
  let peak = 0
  for (let i = 0; i < samples.length; i++) peak = Math.max(peak, Math.abs(samples[i]))
  if (peak < SILENCE) throw new Error('silent')

  // Паст ёзилган овозни кучайтириш (кўпи билан 8 баравар).
  const gain = Math.max(1, Math.min(8, 0.95 / peak))
  const pcm = new Int16Array(samples.length)
  for (let i = 0; i < samples.length; i++) pcm[i] = Math.max(-1, Math.min(1, samples[i] * gain)) * 32767

  const { Mp3Encoder } = await import('@breezystack/lamejs')
  const encoder = new Mp3Encoder(1, RATE, KBPS)
  const parts = []
  for (let i = 0, n = 0; i < pcm.length; i += 1152, n++) {
    if (n % 30 === 29) await breathe()
    const part = encoder.encodeBuffer(pcm.subarray(i, i + 1152))
    if (part.length) parts.push(new Uint8Array(part))
  }
  const tail = encoder.flush()
  if (tail.length) parts.push(new Uint8Array(tail))
  return new Blob(parts, { type: 'audio/mpeg' })
}

// iOS 16.4+: микрофондан кейин овоз қулоқ динамигида/ўчиқ қолиб кетмаслиги учун.
export function setAudioSession(type) {
  try { if (navigator.audioSession) navigator.audioSession.type = type } catch {}
}
