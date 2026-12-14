'use client'
import { useEffect, useRef, useState } from 'react'
import { startRecorder } from './recorder'
import { pcmToMp3, setAudioSession } from './audio'
import { api } from './api'

const MAX_MS = 15000
const SILENCE_MS = 1800
const SPEECH_LEVEL = 0.02
// Браузер ўзбекчани танимаса (iPhone ва айримлар), овоз ёзиб олинади ва серверда матнга айланади.
let needServer = false
// iPhone'нинг ўз таниб олувчисида ўзбек тили йўқ.
const noUzbek = () => /iP(hone|ad|od)/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)

// Микрофон → матн. state: idle | listening | working.  onError(key) — i18n калити.
export function useVoiceInput({ lang, onText, onError }) {
  const [state, setState] = useState('idle')
  const ref = useRef({})
  const cb = useRef({})
  cb.current = { lang, onText, onError }

  // run — ҳар босилиш рақами: бекор қилинган ёзув кечикиб келса ҳам ишга тушмайди ва матни юборилмайди.
  const stopAll = () => {
    const r = ref.current
    r.run = (r.run || 0) + 1
    r.starting = false
    clearInterval(r.timer)
    r.sr?.abort?.()
    r.rec?.stop()
    if (r.rec) setAudioSession('auto')
    r.sr = r.rec = null
  }
  useEffect(() => () => { ref.current.dead = true; stopAll() }, [])
  useEffect(() => { ref.current.dead = false }, [])

  const finish = async () => {
    const r = ref.current
    const rec = r.rec
    if (!rec) return
    clearInterval(r.timer)
    const samples = rec.samples()
    r.rec = null
    rec.stop()
    setAudioSession('auto')
    setState('working')
    const run = r.run
    let key = ''
    let text = ''
    try {
      const blob = await pcmToMp3(samples, rec.rate)
      const j = await api('/api/ai/voice?lang=' + cb.current.lang, { method: 'POST', blob })
      if (j.ok) text = j.text
      else key = j.error === 'voice_empty' ? 'aiVoiceEmpty' : j.error === 'ai_busy' ? 'aiBusy' : j.error === 'ai_not_configured' ? 'aiVoiceUnsupported' : 'aiVoiceEmpty'
    } catch {
      key = 'aiVoiceEmpty'
    }
    if (r.dead || run !== r.run) return
    setState('idle')
    if (text) cb.current.onText(text)
    else cb.current.onError(key)
  }

  const record = async () => {
    const r = ref.current
    let heard = 0
    const began = Date.now()
    const run = r.run = (r.run || 0) + 1
    r.starting = true
    try {
      setAudioSession('play-and-record')
      const rec = await startRecorder({ onLevel: (v) => { if (v > SPEECH_LEVEL) heard = Date.now() } })
      if (r.dead || run !== r.run) { rec.stop(); if (!r.rec) setAudioSession('auto'); return }
      r.starting = false
      r.rec = rec
      setState('listening')
      // Гап тугагач (1,8 сония жимлик) ёки 15 сонияда ўзи тўхтайди.
      r.timer = setInterval(() => {
        const now = Date.now()
        if ((heard && now - heard > SILENCE_MS) || now - began > MAX_MS) finish()
      }, 200)
    } catch (e) {
      if (run !== r.run) return
      r.starting = false
      setAudioSession('auto')
      setState('idle')
      cb.current.onError(e?.message === 'unsupported' ? 'aiVoiceUnsupported' : 'voiceDenied')
    }
  }

  const recognise = (SR) => {
    const r = ref.current
    const sr = new SR()
    let done = false
    r.sr = sr
    sr.lang = cb.current.lang === 'ru' ? 'ru-RU' : cb.current.lang === 'en' ? 'en-US' : 'uz-UZ'
    sr.interimResults = false
    sr.onstart = () => setState('listening')
    sr.onresult = (e) => { if (done || r.sr !== sr) return; done = true; setState('idle'); cb.current.onText(e.results[0][0].transcript) }
    sr.onerror = (e) => {
      if (done || r.sr !== sr) return
      done = true
      setState('idle')
      if (e.error === 'aborted') return
      if (e.error === 'not-allowed') cb.current.onError('voiceDenied')
      else if (e.error === 'no-speech') cb.current.onError('aiVoiceEmpty')
      else { needServer = true; cb.current.onError('aiVoiceAgain') }
    }
    sr.onend = () => { if (r.sr === sr) r.sr = null; if (!done && !r.dead) { done = true; setState('idle') } }
    try { sr.start() } catch { done = true; r.sr = null; needServer = true; record() }
  }

  // Босилди: бошлаш; тинглаётганда босилса — якунлаш.
  const toggle = () => {
    const r = ref.current
    if (state === 'working' || r.starting) return
    if (r.rec) { finish(); return }
    if (r.sr) { r.sr.stop(); return }
    const SR = window.SpeechRecognition || window.webkitSpeechRecognition
    const foreign = cb.current.lang === 'ru' || cb.current.lang === 'en'
    if (SR && !needServer && (foreign || !noUzbek())) recognise(SR)
    else record()
  }

  return { state, toggle, cancel: () => { stopAll(); setState('idle') } }
}
