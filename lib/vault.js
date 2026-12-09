'use client'
// v18: «Shaxsiy seyf» очиқлиги — сервер берган 15 дақиқалик белги фақат хотирада сақланади
// (localStorage'га ёзилмайди: саҳифа янгиланса ёки чат ёпилса, seyf яна қулфланади).
import { useSyncExternalStore } from 'react'

let state = { token: '', exp: 0 }
const listeners = new Set()
const emit = () => listeners.forEach((f) => f())

export function vaultToken() {
  return state.token && Date.now() < state.exp ? state.token : ''
}

export function setVault(token, minutes = 15) {
  state = { token: String(token || ''), exp: Date.now() + Math.max(1, Number(minutes) || 15) * 60000 - 5000 }
  emit()
}

export function lockVault() {
  if (!state.token) return
  state = { token: '', exp: 0 }
  emit()
}

const subscribe = (f) => { listeners.add(f); return () => listeners.delete(f) }
const snapshot = () => state.token

// Компонентлар учун: seyf ҳозир очиқми.
export function useVaultOpen() {
  const token = useSyncExternalStore(subscribe, snapshot, () => '')
  return !!token && Date.now() < state.exp
}
