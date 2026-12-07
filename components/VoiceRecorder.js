'use client'
import { useEffect, useRef, useState } from 'react'
import { useStore } from '@/lib/store'
import AudioPlayer, { clock, Waveform } from './AudioPlayer'
import { pcmToMp3, setAudioSession } from '@/lib/audio'
import { startRecorder, peaksOf, toWav } from '@/lib/recorder'
import Icon from './Icon'

export const MAX_SECONDS = 60
const LIVE_BARS = 34

// Овоз ёзиш: ● ёзиш → ⏸ пауза (тинглаб кўриш) → ▶ давом эттириш → ↑ юбориш ёки 🗑 ўчириш.
//   compact (чат): onSend(voice) — юборилади;  оддий (эълон): value/onChange — сақланади.
//   voice: { blob, preview, seconds, peaks }
export default function VoiceRecorder({ value, onChange, onRecording, compact, onSend, busy }) {
  const { t } = useStore()
  const [stage, setStage] = useState('idle') // idle | rec | paused | working | ready
  const [seconds, setSeconds] = useState(0)
  const [levels, setLevels] = useState(() => Array(LIVE_BARS).fill(8))
  const [preview, setPreview] = useState(null) // { url, peaks, seconds }
  const [final, setFinal] = useState(null)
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

  useEffect(() => () => { ref.current.dead = true; release() }, []) // eslint-disable-line react-hooks/exhaustive-deps

  const reset = () => {
    release()
    clearPreview()
    setFinal(null)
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

  // Ёзувни якунлаб MP3 тайёрлайди.
  const finish = async () => {
    if (final) return final
    const rec = ref.current.rec
    if (!rec) return null
    rec.pause()
    clearInterval(ref.current.timer)
    const samples = rec.samples()
    const length = Math.min(MAX_SECONDS, Math.max(1, Math.round(samples.length / rec.rate)))
    setStage('working')
    try {
      const blob = await pcmToMp3(samples, rec.rate)
      const voice = { blob, preview: URL.createObjectURL(blob), seconds: length, peaks: peaksOf(samples).join(',') }
      release()
      clearPreview()
      setFinal(voice)
      return voice
    } catch (e) {
      setError(e?.message === 'silent' ? 'voiceSilent' : 'voiceFailed')
      reset()
      return null
    }
  }

  const send = async () => {
    const voice = await finish()
    if (!voice) return
    if (!compact) { onChange?.(voice); reset(); return }
    setStage('working')
    const ok = await onSend?.(voice)
    if (ok === false) setStage('ready')
    else reset()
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

  const working = stage === 'working' || busy
  const listening = stage === 'paused' || stage === 'ready'
  const shown = stage === 'ready' ? final : preview

  return (
    <div className={'voice-bar' + (stage === 'rec' ? ' is-rec' : '') + (compact ? '' : ' form')}>
      <button type="button" className="round-btn ghost danger" onClick={reset} disabled={working} aria-label={t('voiceDelete')}><Icon name="trash" size={19} /></button>
      {listening && shown ? (
        <AudioPlayer key={shown.url || shown.preview} src={shown.url || shown.preview} seconds={shown.seconds} peaks={shown.peaks} />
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
