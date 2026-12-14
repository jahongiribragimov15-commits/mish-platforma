// «Аввал эскиси, кейин янгиси» кеши (stale-while-revalidate): саҳифа олдинги жавоб билан дарҳол очилади,
// янгиси орқада юкланиб ўрнини босади. v1.7: хотирада ва телефоннинг IndexedDB базасида (lib/localdb.js).
// Админ маълумотлари бу ерга ёзилмайди.
import { writeLocal, dropLocal, localOwner } from './localdb'

export { localOwner }

const memory = new Map()
const MAX_ENTRIES = 80
const MAX_CHARS = 300_000
const MAX_AGE = 7 * 86400000

// Илова очилганда базадан олинган жавоблар (шу орада келган янгиси устига ёзилмайди).
export function fillMemory(list) {
  for (const p of [...list].sort((a, b) => a.at - b.at)) if (!memory.has(p.key)) memory.set(p.key, { at: p.at, data: p.data })
}

// since — шу вақтдан эски жавоб олинмайди (фойдаланувчи ҳозиргина бирор нарсани ўзгартирган бўлса).
export function cached(key, since = 0) {
  const hit = memory.get(key)
  return hit && hit.at > since && Date.now() - hit.at < MAX_AGE ? hit.data : null
}

// by — сўров юборилган пайтдаги аккаунт (localOwner()): жавоб келгунча чиқилган бўлса, ёзилмайди.
export function remember(key, data, by) {
  if (typeof window === 'undefined' || by !== localOwner()) return
  memory.delete(key)
  memory.set(key, { at: Date.now(), data })
  if (memory.size > MAX_ENTRIES) memory.delete(memory.keys().next().value)
  try { if (JSON.stringify(data).length <= MAX_CHARS) writeLocal(localOwner(), 'swr:' + key, data) } catch {}
}

export function forget(key) {
  memory.delete(key)
  dropLocal(localOwner(), 'swr:' + key)
}

// Оффлайнда: сўралган эълонлар бошқа сақланган рўйхатларда бўлса, шулардан йиғилади (севимлилар, битта эълон).
export function cachedListings(ids) {
  const found = new Map()
  for (const [key, entry] of memory) {
    if (key.startsWith('listings:')) for (const row of entry.data.listings || []) if (ids.includes(String(row.id))) found.set(String(row.id), row)
  }
  return ids.map((id) => found.get(id)).filter(Boolean)
}

// Аккаунт алмашганда ёки чиққанда: бошқа одамнинг жавоблари қолмасин (база bindLocal'да тозаланади).
export function forgetAll() {
  memory.clear()
}
