'use client'
import { useEffect, useRef, useState } from 'react'
import { useStore } from '@/lib/store'
import AudioPlayer, { clock } from './AudioPlayer'

export const MAX_SECONDS = 60

// iPhone ҳам эшита олиши учун аввал AAC (mp4), бўлмаса webm/ogg.
const FORMATS = ['audio/mp4;codecs=mp4a.40.2', 'audio/webm;codecs=opus', 'audio/webm', 'audio/mp4', 'audio/ogg;codecs=opus']

// Овоз ёзиш. value: null | { blob, preview, seconds }.
// compact — чат учун фақат микрофон тугмаси кўринади.
export default function VoiceRecorder({ value, onChange, onRecording, compact }) {
  const { t } = useStore()
  const [recording, setRecording] = useState(false)
  const [seconds, setSeconds] = useState(0)
  const [error, setError] = useState('')
  const ref = useRef({})

  const release = () => {
    const r = ref.current
    clearInterval(r.timer)
    r.stream?.getTracks().forEach((track) => track.stop())
    r.stream = null
    r.starting = false
  }

  // Ойна ёпилса — микрофон дарҳол ўчади.
  useEffect(() => {
    ref.current.dead = false
    return () => {
      ref.current.dead = true
      ref.current.cancelled = true
      if (ref.current.rec?.state === 'recording') ref.current.rec.stop()
      release()
    }
  }, [])

  const setLive = (v) => { setRecording(v); onRecording?.(v) }

  const stop = () => {
    if (ref.current.rec?.state === 'recording') ref.current.rec.stop()
  }

  const cancel = () => {
    ref.current.cancelled = true
    stop()
  }

  const start = async () => {
    const r = ref.current
    if (r.starting || recording) return
    setError('')
    if (!navigator.mediaDevices?.getUserMedia || !window.MediaRecorder) { setError('voiceUnsupported'); return }
    r.starting = true
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true })
      if (r.dead) { stream.getTracks().forEach((track) => track.stop()); return }
      r.stream = stream
      const mimeType = FORMATS.find((f) => MediaRecorder.isTypeSupported(f))
      const rec = new MediaRecorder(stream, { ...(mimeType ? { mimeType } : {}), audioBitsPerSecond: 32000 })
      const chunks = []
      const began = Date.now()
      rec.ondataavailable = (e) => { if (e.data.size) chunks.push(e.data) }
      rec.onstop = () => {
        release()
        if (r.dead) return
        setLive(false)
        if (r.cancelled) return
        const blob = new Blob(chunks, { type: (rec.mimeType || mimeType || 'audio/webm').split(';')[0] })
        if (!blob.size) { setError('voiceFailed'); return }
        const length = Math.min(MAX_SECONDS, Math.max(1, Math.round((Date.now() - began) / 1000)))
        onChange({ blob, preview: URL.createObjectURL(blob), seconds: length })
      }
      r.rec = rec
      r.cancelled = false
      rec.start()
      setSeconds(0)
      setLive(true)
      r.timer = setInterval(() => {
        const s = Math.floor((Date.now() - began) / 1000)
        setSeconds(Math.min(s, MAX_SECONDS))
        if (s >= MAX_SECONDS) stop()
      }, 250)
    } catch {
      release()
      setError('voiceDenied')
    }
  }

  if (recording) {
    return (
      <div className="voice-box recording">
        <span className="voice-dot" />
        <strong>{clock(seconds)} / {clock(MAX_SECONDS)}</strong>
        <button type="button" className="btn btn-ghost sm" onClick={cancel}>✕</button>
        <button type="button" className="btn btn-danger sm" onClick={stop}>⏹ {t('voiceStop')}</button>
      </div>
    )
  }

  if (value) {
    return (
      <div className="voice-box">
        <AudioPlayer src={value.preview} seconds={value.seconds} />
        <button type="button" className="btn btn-ghost sm" onClick={() => onChange(null)}>🗑️ {t('voiceDelete')}</button>
      </div>
    )
  }

  return (
    <>
      {compact ? (
        <button type="button" className="mic-btn" onClick={start} aria-label={t('voiceAdd')}>🎙️</button>
      ) : (
        <button type="button" className="btn btn-ghost voice-add" onClick={start}>🎙️ {t('voiceAdd')}</button>
      )}
      {error && <p className="form-error voice-error">{t(error)}</p>}
    </>
  )
}
