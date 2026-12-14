'use client'
// v1.2.1: «Kontaktlarim» — сақланган контактлар (сервер: /api/contacts, жадвал: user_contacts).
// Рўйхат хотирада кэшланади: чатлар рўйхати ва сарлавҳада сақланган исм дарҳол кўринади.
import { useSyncExternalStore } from 'react'
import { api } from './api'
import { writeLocal } from './localdb'

const EMPTY = { list: [], byUid: {}, loaded: false, error: '', owner: '' }
let state = EMPTY
const listeners = new Set()
const emit = () => listeners.forEach((f) => f())
const subscribe = (f) => { listeners.add(f); return () => listeners.delete(f) }

const sortByName = (a, b) => a.name.localeCompare(b.name, undefined, { sensitivity: 'base' })

function put(owner, list, error = '') {
  const sorted = [...list].sort(sortByName)
  state = { list: sorted, byUid: Object.fromEntries(sorted.map((c) => [c.uid, c])), loaded: true, error, owner }
  emit()
  if (!error) writeLocal(owner, 'contacts', sorted)
}

// Илова очилганда телефонда сақлангани (янгиси чат очилганда сўралади).
export function seedContacts(owner, list) {
  if (!owner || !Array.isArray(list) || state.loaded) return
  put(owner, list, 'cache')
}

export const useContacts = () => useSyncExternalStore(subscribe, () => state, () => EMPTY)

let inflight = null
// owner — жорий фойдаланувчи uid'и (аккаунт алмашса кэш тозаланади).
export function loadContacts(account, owner, force = false) {
  if (!account || !owner) return Promise.resolve(state)
  if (state.owner !== owner) state = { ...EMPTY, owner }
  // Хато бўлган бўлса (тармоқ, жадвал йўқ) — кейинги очилишда яна уриниб кўрамиз.
  if (state.loaded && !force && !state.error) return Promise.resolve(state)
  if (inflight) return inflight
  inflight = api('/api/contacts', { account }).then((r) => {
    inflight = null
    if (state.owner !== owner) return state
    if (r.ok) put(owner, r.contacts || [])
    else put(owner, state.list, r.error || 'chatError')
    return state
  })
  return inflight
}

export async function saveContact(account, owner, contact) {
  const r = await api('/api/contacts', { account, method: 'POST', body: { uid: contact.uid, name: contact.name } })
  if (!r.ok) return r
  const prev = state.byUid[contact.uid] || {}
  put(owner, [...state.list.filter((c) => c.uid !== contact.uid), { ...prev, ...contact, name: r.contact?.name || contact.name }])
  return r
}

export async function removeContact(account, owner, uid) {
  const r = await api('/api/contacts?uid=' + encodeURIComponent(uid), { account, method: 'DELETE' })
  if (r.ok) put(owner, state.list.filter((c) => c.uid !== uid))
  return r
}
