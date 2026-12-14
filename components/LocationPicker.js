'use client'
// Тўлиқ экранли нуқта танлаш: Pin марказда қотиб туради, фойдаланувчи харитани суради.
// Тепада манзил қидирув, пастда «Mo'ljal», «Mening joylashuvim» ва «Tayyor».
import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { useStore } from '@/lib/store'
import { createMap, UZ_CENTER } from '@/lib/leaflet'
import { locate, searchPlaces, round6 } from '@/lib/geo'
import Icon from './Icon'
import MapCredit from './MapCredit'

export default function LocationPicker({ initial, landmark = '', withLandmark = false, title, doneLabel, onDone, onClose }) {
  const { t } = useStore()
  const boxRef = useRef(null)
  const mapRef = useRef(null)
  const startRef = useRef(initial)
  const abortRef = useRef(null)
  // Бошланғич нуқта бўлмаса, харита сурилмагунча «Tayyor» босилмайди (тасодифий Тошкент маркази кетмасин).
  const [picked, setPicked] = useState(!!initial)
  const [note, setNote] = useState(landmark)
  const [query, setQuery] = useState('')
  const [hits, setHits] = useState(null)
  const [locating, setLocating] = useState(false)
  const [err, setErr] = useState('')

  useEffect(() => {
    let dead = false
    const start = startRef.current
    createMap(boxRef.current, start ? [start.lat, start.lng] : UZ_CENTER, start ? 16 : 11).then((api) => {
      if (!api) return
      if (dead) { api.map.remove(); return }
      mapRef.current = api.map
      api.map.on('dragstart zoomstart', () => { setPicked(true); setHits(null) })
    }).catch(() => setErr('mapError'))
    return () => {
      dead = true
      abortRef.current?.abort()
      mapRef.current?.remove()
      mapRef.current = null
    }
  }, [])

  const runSearch = (value, submit) => {
    abortRef.current?.abort()
    const ctl = new AbortController()
    abortRef.current = ctl
    const c = mapRef.current?.getCenter()
    searchPlaces(value, { near: c ? { lat: c.lat, lng: c.lng } : null, signal: ctl.signal, submit })
      .then((list) => { if (!ctl.signal.aborted) setHits(list) })
  }

  // Ёзиш тўхтагач 0,5 сонияда қидирилади (камида 3 ҳарф).
  useEffect(() => {
    const value = query.trim()
    if (value.length < 3) { setHits(null); return undefined }
    const id = setTimeout(() => runSearch(value, false), 500)
    return () => clearTimeout(id)
  }, [query]) // eslint-disable-line react-hooks/exhaustive-deps

  const go = (p, zoom = 17) => {
    mapRef.current?.setView([p.lat, p.lng], zoom)
    setPicked(true)
    setHits(null)
  }

  const myPlace = () => {
    setLocating(true)
    setErr('')
    locate().then((p) => { setLocating(false); go(p) }, () => { setLocating(false); setErr('geoError') })
  }

  const done = () => {
    const c = mapRef.current?.getCenter().wrap()
    if (!c || !picked) return
    onDone({ lat: round6(c.lat), lng: round6(c.lng), landmark: note.trim() })
  }

  // Portal ичидаги ҳодисалар React дарахти бўйича остидаги модал ёки формага ўтиб кетмасин.
  const stop = (e) => e.stopPropagation()

  return createPortal(
    <div className="lp" role="dialog" aria-modal="true" aria-label={title} onClick={stop} onSubmit={stop}>
      <div className="lp-head">
        <button type="button" className="lp-back" onClick={onClose} aria-label={t('back')}><Icon name="back" size={24} strokeWidth={2.2} /></button>
        <label className="lp-search">
          <Icon name="search" size={18} />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); if (query.trim().length >= 3) runSearch(query.trim(), true) } }}
            placeholder={t('lpSearchPh')}
            aria-label={t('lpSearchPh')}
            enterKeyHint="search"
            autoComplete="off"
            maxLength={80}
          />
        </label>
      </div>

      <div className="lp-stage">
        <div className="lp-map" ref={boxRef} />
        <span className="lp-pin" aria-hidden="true">📍</span>
        {hits && (
          <ul className="lp-hits">
            {hits.length === 0 && <li className="lp-none">{t('lpNotFound')}</li>}
            {hits.map((h, i) => (
              <li key={i}>
                <button type="button" onClick={() => go(h)}>
                  <strong>{h.title}</strong>
                  {h.sub && <span>{h.sub}</span>}
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>

      <div className="lp-foot">
        <div className="lp-top"><strong className="lp-title">{title}</strong><MapCredit /></div>
        {withLandmark && (
          <input className="lp-note" value={note} onChange={(e) => setNote(e.target.value)} placeholder={t('lpLandmarkPh')} aria-label={t('lpLandmark')} maxLength={120} />
        )}
        {err && <p className="form-error">{t(err)}</p>}
        {!picked && <p className="lp-hint">{t('lpHint')}</p>}
        <div className="lp-actions">
          <button type="button" className="lp-btn ghost" onClick={myPlace} disabled={locating}>🎯 {locating ? '…' : t('myLocation')}</button>
          <button type="button" className="lp-btn primary" onClick={done} disabled={!picked}>{doneLabel || t('lpDone')}</button>
        </div>
      </div>
    </div>,
    document.body
  )
}
