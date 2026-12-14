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

// Тўлқин учун 0..100 оралиғидаги устунлар.
export function peaksOf(samples, bars = 40) {
  const out = []
  const step = Math.max(1, Math.floor(samples.length / bars))
  let max = 0
  for (let b = 0; b < bars; b++) {
    let peak = 0
    const end = Math.min(samples.length, (b + 1) * step)
    for (let i = b * step; i < end; i += 8) peak = Math.max(peak, Math.abs(samples[i]))
    out.push(peak)
    max = Math.max(max, peak)
  }
  return out.map((p) => Math.max(6, Math.round((p / (max || 1)) * 100)))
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
