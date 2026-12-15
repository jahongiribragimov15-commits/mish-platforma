'use client'
import { useEffect, useRef, useState } from 'react'
import { useStore } from '@/lib/store'
import AudioPlayer, { clock, Waveform } from './AudioPlayer'
import { pcmToMp3, isSilent, setAudioSession } from '@/lib/audio'
import { startRecorder, peaksOf, toWav } from '@/lib/recorder'
import Icon from './Icon'

export const MAX_SECONDS = 60
// Бундан қисқа ёзув — тасодифий босиш, юборилмайди.
export const MIN_SECONDS = 1
const LIVE_BARS = 34

// Овоз ёзиш: ● ёзиш → ⏸ пауза (тинглаб кўриш) → ▶ давом эттириш → ↑ юбориш ёки 🗑 ўчириш.
//   compact (чат): onSend({ samples, rate, seconds, peaks }) — хом ёзув дарҳол навбатга берилади (MP3 орқа фонда),
//   микрофон эса шу заҳоти янги ёзувга тайёр;
//   оддий (эълон): value/onChange — сақланади: { blob, preview, seconds, peaks }.
export default function VoiceRecorder({ value, onChange, onRecording, compact, onSend }) {
  const { t } = useStore()
  const [stage, setStage] = useState('idle') // idle | rec | paused | working
  const [seconds, setSeconds] = useState(0)
  const [levels, setLevels] = useState(() => Array(LIVE_BARS).fill(8))
  const [preview, setPreview] = useState(null) // { url, peaks, seconds }
  const [error, setError] = useState('')
  const ref = useRef({ levels: [] })

  const live = stage !== 'idle'
  useEffect(() => { onRecording?.(live) }, [live]) // eslint-disable-line react-hooks/exhaustive-deps

  const clearPreview = () => setPreview((p) => { if (p?.url) URL.revokeObjectURL(p.url); return null })

  const release = () => {
    const r = ref.current
    clearInterval(r.timer)
    r.rec?.stop()
    r.rec = null
    setAudioSession('auto')
  }

  useEffect(() => { ref.current.dead = false; return () => { ref.current.dead = true; release() } }, []) // eslint-disable-line react-hooks/exhaustive-deps

  const reset = () => {
    release()
    clearPreview()
    setSeconds(0)
    setLevels(Array(LIVE_BARS).fill(8))
    setStage('idle')
  }

  const pause = () => {
    const rec = ref.current.rec
    if (!rec) return
    rec.pause()
    clearInterval(ref.current.timer)
    const samples = rec.samples()
    setSeconds(rec.seconds())
    clearPreview()
    setPreview({ url: URL.createObjectURL(toWav(samples, rec.rate)), peaks: peaksOf(samples).join(','), seconds: Math.max(1, Math.round(rec.seconds())) })
    setStage('paused')
  }

  const tick = () => {
    const r = ref.current
    if (!r.rec) return
    const s = r.rec.seconds()
    setSeconds(s)
    if (r.levels.length) {
      const avg = r.levels.reduce((a, b) => Math.max(a, b), 0)
      r.levels = []
      const h = Math.min(100, Math.max(8, Math.sqrt(avg) * 170))
      setLevels((l) => [...l.slice(1), h])
    }
    if (s >= MAX_SECONDS) { pause(); setError('voiceMax') }
  }

  const resume = () => {
    const r = ref.current
    if (!r.rec || r.rec.seconds() >= MAX_SECONDS) return
    clearPreview()
    setError('')
    r.rec.resume()
    r.timer = setInterval(tick, 90)
    setStage('rec')
  }

  const start = async () => {
    const r = ref.current
    if (r.starting || r.rec) return
    setError('')
    r.starting = true
    try {
      setAudioSession('play-and-record')
      const rec = await startRecorder({ onLevel: (v) => { r.levels.push(v) } })
      if (r.dead) { rec.stop(); return }
      r.rec = rec
      r.levels = []
      setLevels(Array(LIVE_BARS).fill(8))
      setSeconds(0)
      setStage('rec')
      r.timer = setInterval(tick, 90)
    } catch (e) {
      release()
      setError(e?.message === 'unsupported' ? 'voiceUnsupported' : 'voiceDenied')
    } finally {
      r.starting = false
    }
  }

  // Ёзувни якунлаш. Чатда — кутишсиз, эълон формасида — MP3 тайёр бўлгач.
  const send = async () => {
    const rec = ref.current.rec
    if (!rec || stage === 'working') return
    rec.pause()
    clearInterval(ref.current.timer)
    const { rate } = rec
    const samples = rec.samples()
    if (samples.length / rate < MIN_SECONDS) { reset(); setError('voiceShort'); return }
    const seconds = Math.min(MAX_SECONDS, Math.max(1, Math.round(samples.length / rate)))
    if (isSilent(samples)) { reset(); setError('voiceSilent'); return }
    setError('')
    if (compact) {
      // Киритиш майдони шу заҳоти бўшайди; тўлқин ҳисоби ва навбатга бериш кейинги кадрда (қотиш йўқ).
      reset()
      requestAnimationFrame(() => setTimeout(() => onSend?.({ seconds, peaks: peaksOf(samples).join(','), samples, rate }), 0))
      return
    }
    const voice = { seconds, peaks: peaksOf(samples).join(',') }
    setStage('working')
    try {
      const blob = await pcmToMp3(samples, rate)
      onChange?.({ ...voice, blob, preview: URL.createObjectURL(blob) })
    } catch {
      setError('voiceFailed')
    }
    reset()
  }

  // Эълон формаси: сақланган овоз.
  if (!compact && value && stage === 'idle') {
    return (
      <div className="voice-box saved">
        <AudioPlayer src={value.preview} seconds={value.seconds} peaks={value.peaks} />
        <button type="button" className="round-btn ghost" onClick={() => onChange(null)} aria-label={t('voiceDelete')}><Icon name="trash" size={19} /></button>
      </div>
    )
  }

  if (stage === 'idle') {
    return (
      <>
        {compact ? (
          <button type="button" className="chat-tool mic" onClick={start} aria-label={t('voiceAdd')} title={t('voiceAdd')}><Icon name="mic" size={22} /></button>
        ) : (
          <button type="button" className="btn btn-ghost voice-add" onClick={start}><Icon name="mic" size={18} /> {t('voiceAdd')}</button>
        )}
        {error && <p className="form-error voice-error">{t(error)}</p>}
      </>
    )
  }

  const working = stage === 'working'

  return (
    <div className={'voice-bar' + (stage === 'rec' ? ' is-rec' : '') + (compact ? '' : ' form')}>
      <button type="button" className="round-btn ghost danger" onClick={reset} disabled={working} aria-label={t('voiceDelete')}><Icon name="trash" size={19} /></button>
      {stage === 'paused' && preview ? (
        <AudioPlayer key={preview.url} src={preview.url} seconds={preview.seconds} peaks={preview.peaks} />
      ) : (
        <span className="voice-live">
          <span className={'rec-dot' + (stage === 'rec' ? '' : ' still')} />
          <b>{clock(seconds)}</b>
          <Waveform peaks={levels} live />
        </span>
      )}
      {stage === 'rec' && (
        <button type="button" className="round-btn ghost" onClick={pause} aria-label={t('voicePause')} title={t('voicePause')}><Icon name="pause" size={18} /></button>
      )}
      {stage === 'paused' && seconds < MAX_SECONDS && (
        <button type="button" className="round-btn ghost rec" onClick={resume} aria-label={t('voiceResume')} title={t('voiceResume')}><Icon name="mic" size={19} /></button>
      )}
      <button type="button" className="round-btn send" onClick={send} disabled={working} aria-label={compact ? t('voiceSend') : t('mediaDone')}>
        {working ? <span className="spin" /> : <Icon name={compact ? 'send' : 'check'} size={20} strokeWidth={2.2} />}
      </button>
      {error && <p className="form-error voice-error">{t(error)}</p>}
    </div>
  )
}
