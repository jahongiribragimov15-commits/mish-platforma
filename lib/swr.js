// «Аввал эскиси, кейин янгиси» кеши (stale-while-revalidate): саҳифа олдинги жавоб билан дарҳол очилади,
// янгиси орқада юкланиб ўрнини босади. Хотирада ва (кичик жавоблар) шу вкладканинг sessionStorage'ида.
// Админ маълумотлари бу ерга ёзилмайди.

const memory = new Map()
const PREFIX = 'mish_swr:'
const MAX_ENTRIES = 60
const MAX_CHARS = 200_000
const MAX_AGE = 30 * 60 * 1000

export function cached(key) {
  if (typeof window === 'undefined') return null
  let hit = memory.get(key)
  if (!hit) {
    try { hit = JSON.parse(sessionStorage.getItem(PREFIX + key) || 'null') } catch {}
  }
  return hit && Date.now() - hit.at < MAX_AGE ? hit.data : null
}

export function remember(key, data) {
  if (typeof window === 'undefined') return
  const entry = { at: Date.now(), data }
  memory.delete(key)
  memory.set(key, entry)
  if (memory.size > MAX_ENTRIES) memory.delete(memory.keys().next().value)
  try {
    const text = JSON.stringify(entry)
    if (text.length <= MAX_CHARS) sessionStorage.setItem(PREFIX + key, text)
    else sessionStorage.removeItem(PREFIX + key)
  } catch {}
}

// Аккаунт алмашганда ёки чиққанда: бошқа одамнинг жавоблари қолмасин.
export function forgetAll() {
  memory.clear()
  try {
    for (const k of Object.keys(sessionStorage)) if (k.startsWith(PREFIX)) sessionStorage.removeItem(k)
  } catch {}
}
