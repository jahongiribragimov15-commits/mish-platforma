'use client'
import { useEffect, useMemo, useRef, useState } from 'react'
import { setAudioSession } from '@/lib/audio'
import { wavesOf } from '@/lib/recorder'
import Icon from './Icon'

export const clock = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`

let current = null // бир вақтда фақат битта овоз эшитилади

const BARS = 40

// Сақланган тўлқин ("12,40,…") ёки — эски хабарлар учун — манзилдан ҳосил қилинган барқарор нақш.
export function parsePeaks(peaks, seed = '') {
  const list = Array.isArray(peaks) ? peaks : String(peaks || '').split(',').map(Number).filter((n) => n >= 0)
  if (list.length >= 8) return list.slice(0, 64).map((n) => Math.max(6, Math.min(100, n)))
  let h = 2166136261
  for (let i = 0; i < seed.length; i++) h = Math.imul(h ^ seed.charCodeAt(i), 16777619)
  return Array.from({ length: BARS }, (_, i) => {
    h = Math.imul(h ^ (h >>> 13), 1274126177) ^ i
    const wave = Math.sin(i / 3.1) * 0.3 + 0.55
    return Math.round(Math.max(12, Math.min(100, (wave + ((h >>> 0) % 100) / 260) * 82)))
  })
}

export function Waveform({ peaks, progress = 0, onSeek, live }) {
  return (
    <span
      className={'wave' + (live ? ' live' : '') + (onSeek ? ' seek' : '')}
      onPointerDown={onSeek ? (e) => {
        const r = e.currentTarget.getBoundingClientRect()
        onSeek(Math.max(0, Math.min(1, (e.clientX - r.left) / r.width)))
      } : undefined}
    >
      {peaks.map((p, i) => (
        <i key={i} className={i / peaks.length < progress ? 'on' : ''} style={{ height: Math.max(12, p) + '%' }} />
      ))}
    </span>
  )
}

// Овозли хабар плеери: ▶ ‖‖‖‖‖‖ 0:24
// decode — тўлқини сақланмаган бўлса, файлдан ҳисоблансин (чатда). Бошқа жойда фақат эшитилганда.
export default function AudioPlayer({ src, seconds, peaks, mine, decode }) {
  const audio = useRef(null)
  const [playing, setPlaying] = useState(false)
  const [at, setAt] = useState(0)
  const [broken, setBroken] = useState(false)
  const [total, setTotal] = useState(seconds || 0)
  const [real, setReal] = useState(null)
  const bars = useMemo(() => parsePeaks(real || peaks, src || ''), [real, peaks, src])
  const needWave = !String(peaks || '').includes(',')
  const wantWave = needWave && !!src && (!!decode || playing)
  useEffect(() => {
    if (!wantWave) return undefined
    let alive = true
    wavesOf(src).then((w) => { if (alive && w) setReal(w) })
    return () => { alive = false }
  }, [wantWave, src])

  useEffect(() => () => { audio.current?.pause() }, [src])
  useEffect(() => { setTotal(seconds || 0) }, [seconds])

  const toggle = () => {
    const el = audio.current
    if (!el) return
    if (playing) { el.pause(); return }
    if (current && current !== el) current.pause()
    current = el
    setBroken(false)
    setAudioSession('playback')
    if (el.error) el.load()
    el.play().catch(() => setBroken(true))
  }

  const seek = (f) => {
    const el = audio.current
    const len = (el && Number.isFinite(el.duration) && el.duration) || total
    if (!el || !len) return
    el.currentTime = f * len
    setAt(f * len)
    if (!playing) toggle()
  }

  return (
    <span className={'audio-player v14' + (mine ? ' mine' : '')}>
      <audio
        ref={audio}
        src={src}
        playsInline
        preload="metadata"
        onPlay={() => setPlaying(true)}
        onPause={() => setPlaying(false)}
        onLoadedMetadata={(e) => { const d = e.currentTarget.duration; if (Number.isFinite(d) && d > 0) setTotal(d) }}
        onTimeUpdate={(e) => setAt(e.currentTarget.currentTime)}
        onEnded={(e) => { e.currentTarget.currentTime = 0; setAt(0) }}
        onError={() => setBroken(true)}
      />
      <button type="button" className="audio-btn" onClick={toggle} aria-label={playing ? 'pause' : 'play'}>
        <Icon name={playing ? 'pause' : 'play'} size={18} />
      </button>
      <Waveform peaks={bars} progress={total ? at / total : 0} onSeek={seek} />
      <span className="audio-time">{broken ? '!' : clock(playing || at ? at : total)}</span>
    </span>
  )
}
