'use client'
// v1.7: интернет бор-йўқлиги. Браузер белгиси ва охирги сўровлар натижаси бўйича
// (Wi-Fi уланган, лекин интернет йўқ бўлса ҳам билинади).
import { useEffect, useRef, useSyncExternalStore } from 'react'

let offline = false
let fails = 0
let probe = 0
const listeners = new Set()

function set(next) {
  if (offline === next) return
  offline = next
  clearInterval(probe)
  // Браузер «тармоқ бор» деса-ю, сўровлар ўтмаса — ҳар 15 сонияда кичик сўров билан текширилади.
  if (next) probe = setInterval(() => { if (navigator.onLine !== false) fetch('/manifest.json', { method: 'HEAD', cache: 'no-store' }).then(() => netOk(), () => {}) }, 15000)
  listeners.forEach((f) => f())
  if (!next) window.dispatchEvent(new Event('mish-online'))
}

export function netOk() {
  fails = 0
  set(false)
}
// Битта узилиш ҳали «оффлайн» дегани эмас (саҳифадан чиқишда ҳам сўров узилади).
export function netFail() {
  if (navigator.onLine === false || ++fails >= 2) set(true)
}

if (typeof window !== 'undefined') {
  offline = navigator.onLine === false
  window.addEventListener('offline', () => set(true))
  window.addEventListener('online', netOk)
}

const subscribe = (f) => { listeners.add(f); return () => listeners.delete(f) }
export const useOffline = () => useSyncExternalStore(subscribe, () => offline, () => false)

// Интернет қайтганда бажариладиган иш (рўйхатни янгилаш).
export function useOnline(fn) {
  const ref = useRef(fn)
  ref.current = fn
  useEffect(() => {
    const on = () => ref.current()
    window.addEventListener('mish-online', on)
    return () => window.removeEventListener('mish-online', on)
  }, [])
}
