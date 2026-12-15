'use client'
// v1.7.2: хабар юборилганда қисқа «пуф» овози (файлсиз, WebAudio). Ёзув ва қўнғироқ пайтида чалинмайди.
let ctx = null

export function playSent() {
  try {
    if (document.visibilityState !== 'visible') return
    const AC = window.AudioContext || window.webkitAudioContext
    if (!AC) return
    ctx ||= new AC()
    if (ctx.state === 'suspended') ctx.resume().catch(() => {})
    const t = ctx.currentTime
    const gain = ctx.createGain()
    gain.connect(ctx.destination)
    gain.gain.setValueAtTime(0.0001, t)
    gain.gain.exponentialRampToValueAtTime(0.16, t + 0.012)
    gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.2)
    // Икки қисқа тон: юқорига кўтарилувчи.
    for (const [freq, at] of [[880, 0], [1320, 0.07]]) {
      const o = ctx.createOscillator()
      o.type = 'sine'
      o.frequency.setValueAtTime(freq, t + at)
      o.connect(gain)
      o.start(t + at)
      o.stop(t + at + 0.13)
    }
  } catch {}
}
