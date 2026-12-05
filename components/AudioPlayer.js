'use client'
import { useEffect, useRef, useState } from 'react'
import { setAudioSession } from '@/lib/audio'

export const clock = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`

let current = null // бир вақтда фақат битта овоз эшитилади

// Ихчам аудио-плеер: ▶ 0:24
export default function AudioPlayer({ src, seconds }) {
  const audio = useRef(null)
  const [playing, setPlaying] = useState(false)
  const [at, setAt] = useState(0)
  const [broken, setBroken] = useState(false)
  const total = seconds || 0

  useEffect(() => () => { audio.current?.pause() }, [src])

  const toggle = () => {
    const el = audio.current
    if (!el) return
    if (playing) { el.pause(); return }
    if (current && current !== el) current.pause()
    current = el
    setBroken(false)
    setAudioSession('playback')
    // Аввалги уриниш хато берган бўлса, файл қайта юкланади.
    if (el.error) el.load()
    el.play().catch(() => setBroken(true))
  }

  return (
    <span className="audio-player">
      <audio
        ref={audio}
        src={src}
        playsInline
        preload="metadata"
        onPlay={() => setPlaying(true)}
        onPause={() => setPlaying(false)}
        onTimeUpdate={(e) => setAt(e.currentTarget.currentTime)}
        onEnded={(e) => { e.currentTarget.currentTime = 0; setAt(0) }}
        onError={() => setBroken(true)}
      />
      <button type="button" className="audio-btn" onClick={toggle} aria-label={playing ? 'pause' : 'play'}>{playing ? '⏸' : '▶'}</button>
      <span className="audio-track"><i style={{ width: total ? Math.min(100, (at / total) * 100) + '%' : 0 }} /></span>
      <span className="audio-time">{broken ? '⚠️' : clock(playing || at ? at : total)}</span>
    </span>
  )
}
