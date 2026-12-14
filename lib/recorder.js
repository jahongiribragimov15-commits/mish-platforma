'use client'
// v14: овозни тўғридан-тўғри PCM сифатида ёзиш (Web Audio). Шу туфайли:
//   • ⏸ Пауза / ▶ Давом эттириш барча қурилмада бир хил ишлайди (iPhone ҳам);
//   • пауза пайтида ўша заҳоти тинглаб кўриш мумкин;
//   • жонли тўлқин (waveform) ва юборилган хабардаги тўлқин аниқ ҳисобланади.

export async function startRecorder({ onLevel } = {}) {
  const Ctx = window.AudioContext || window.webkitAudioContext
  if (!Ctx || !navigator.mediaDevices?.getUserMedia) throw new Error('unsupported')
  // iOS: AudioContext фойдаланувчи босган заҳоти яратилиши керак.
  const ctx = new Ctx()
  ctx.resume?.().catch(() => {})
  let stream
  try {
    stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true } })
  } catch (e) {
    ctx.close?.().catch(() => {})
    throw e
  }
  if (ctx.state === 'suspended') await ctx.resume().catch(() => {})
  const source = ctx.createMediaStreamSource(stream)
  const proc = ctx.createScriptProcessor(2048, 1, 1)
  const chunks = []
  let length = 0
  let active = true
  let closed = false

  proc.onaudioprocess = (e) => {
    if (!active || closed) return
    const input = e.inputBuffer.getChannelData(0)
    chunks.push(new Float32Array(input))
    length += input.length
    let sum = 0
    for (let i = 0; i < input.length; i += 4) sum += input[i] * input[i]
    onLevel?.(Math.sqrt(sum / (input.length / 4)))
  }
  source.connect(proc)
  proc.connect(ctx.destination)

  return {
    rate: ctx.sampleRate,
    seconds: () => length / ctx.sampleRate,
    paused: () => !active,
    pause() { active = false },
    resume() { active = true },
    samples() {
      const out = new Float32Array(length)
      let at = 0
      for (const c of chunks) { out.set(c, at); at += c.length }
      return out
    },
    stop() {
      if (closed) return
      closed = true
      try { proc.disconnect(); source.disconnect() } catch {}
      stream.getTracks().forEach((t) => t.stop())
      ctx.close?.().catch(() => {})
    },
  }
}

// Тўлқин учун 0..100 оралиғидаги устунлар — овознинг ҳақиқий баландлигига қараб.
// Ҳар устун — ўша бўлакнинг ўртача кучи (RMS): сўз, бўғин ва жимлик фарқи аниқ кўринади.
export function peaksOf(samples, bars = 48) {
  const step = Math.max(1, samples.length / bars)
  const loud = []
  for (let b = 0; b < bars; b++) {
    const from = Math.floor(b * step)
    const end = Math.min(samples.length, Math.floor((b + 1) * step))
    let sum = 0
    let n = 0
    for (let i = from; i < end; i += 4) { sum += samples[i] * samples[i]; n++ }
    loud.push(n ? Math.sqrt(sum / n) : 0)
  }
  // Битта қаттиқ товуш (чертиш) бошқаларини пастлатиб қўймасин: юқори чегара — 95-фоиз; доимий шовқин айрилади.
  const sorted = [...loud].sort((a, b) => a - b)
  const top = sorted[Math.floor(bars * 0.95)] || sorted[bars - 1] || 1
  const floor = Math.min(sorted[Math.floor(bars * 0.1)], top * 0.5) * 0.8
  return loud.map((v) => Math.round(Math.max(6, Math.min(1, Math.max(0, (v - floor) / (top - floor || 1))) ** 0.75 * 100)))
}

// Тўлқини сақланмаган эски овозлар: файлнинг ўзидан ҳисобланади (ҳар бири бир марта, навбат билан).
const waves = new Map()
let queue = Promise.resolve()
export function wavesOf(src) {
  if (!waves.has(src)) {
    const job = queue.then(async () => {
      const Ctx = window.OfflineAudioContext || window.webkitOfflineAudioContext
      const bytes = await (await fetch(src)).arrayBuffer()
      const audio = await new Promise((ok, bad) => { new Ctx(1, 1, 44100).decodeAudioData(bytes, ok, bad) })
      return peaksOf(audio.getChannelData(0))
    }).catch(() => null)
    queue = job
    waves.set(src, job)
  }
  return waves.get(src)
}

// Пауза пайтида тинглаш учун тезкор WAV (сиқилмаган).
export function toWav(samples, rate) {
  const buf = new ArrayBuffer(44 + samples.length * 2)
  const v = new DataView(buf)
  const w = (o, s) => { for (let i = 0; i < s.length; i++) v.setUint8(o + i, s.charCodeAt(i)) }
  w(0, 'RIFF'); v.setUint32(4, 36 + samples.length * 2, true); w(8, 'WAVE'); w(12, 'fmt ')
  v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true)
  v.setUint32(24, rate, true); v.setUint32(28, rate * 2, true); v.setUint16(32, 2, true); v.setUint16(34, 16, true)
  w(36, 'data'); v.setUint32(40, samples.length * 2, true)
  // Int16Array DataView'дан анча тез: 1 дақиқалик ёзувда ҳам экран қотмайди.
  const pcm = new Int16Array(buf, 44)
  for (let i = 0; i < samples.length; i++) pcm[i] = Math.max(-1, Math.min(1, samples[i])) * 32767
  return new Blob([buf], { type: 'audio/wav' })
}
