'use client'
import { useCallback, useEffect, useRef, useState } from 'react'

// v18: узоқ босиб туриш (бармоқ ёки сичқонча). Қимирласа (скролл) — бекор.
//  ms           — қанча босиб туриш керак
//  track        — true бўлса `pressing` ҳолати қайтарилади (прогресс анимацияси CSS'да, ҳар кадрда render йўқ)
//  contextFires — сичқончанинг ўнг тугмаси (contextmenu) ҳам дарҳол ишга туширади
// Қайтаради: { bind, pressing, fired() } — fired() узоқ босишдан кейинги «click»ни ўтказиб юбориш учун.
export function useLongPress(onFire, { ms = 520, track = false, contextFires = false, moveTolerance = 10 } = {}) {
  const t = useRef({})
  const [pressing, setPressing] = useState(false)
  const fireRef = useRef(onFire)
  fireRef.current = onFire

  const stop = useCallback(() => {
    clearTimeout(t.current.timer)
    t.current.active = false
    if (track) setPressing(false)
  }, [track])

  useEffect(() => () => clearTimeout(t.current.timer), [])

  const fire = (e) => {
    clearTimeout(t.current.timer)
    t.current.active = false
    t.current.fired = true
    t.current.firedAt = Date.now()
    if (track) setPressing(false)
    if (navigator.vibrate) navigator.vibrate(30)
    fireRef.current?.(e)
  }
  const recentlyFired = () => !!t.current.fired && Date.now() - (t.current.firedAt || 0) < 900

  const start = (e) => {
    if (e.button != null && e.button !== 0) return
    t.current = { active: true, x: e.clientX, y: e.clientY, fired: false }
    if (track) setPressing(true)
    t.current.timer = setTimeout(() => { if (t.current.active) fire(e) }, ms)
  }

  const move = (e) => {
    if (!t.current.active) return
    if (Math.abs(e.clientX - t.current.x) > moveTolerance || Math.abs(e.clientY - t.current.y) > moveTolerance) stop()
  }

  return {
    pressing,
    // Узоқ босишдан кейин келадиган «click» оддий босиш ҳисобланмасин.
    fired: recentlyFired,
    bind: {
      onPointerDown: start,
      onPointerMove: move,
      onPointerUp: stop,
      onPointerLeave: stop,
      onPointerCancel: stop,
      onContextMenu: (e) => {
        e.preventDefault()
        if (contextFires && !recentlyFired()) fire(e)
      },
    },
  }
}
