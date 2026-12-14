'use client'
// v1.7: телефон хотирасидаги база (IndexedDB) — илова дарҳол очилиши ва интернетсиз ишлаши учун.
//   • Ҳар ёзув бир аккаунтга тегишли: калит = «<uid>|<ном>». Чиқилса ёки аккаунт алмашса — ҳаммаси ўчади.
//   • «Shaxsiy seyf», яширин чатлар ва админ маълумотлари бу ерга ҲЕЧ ҚАЧОН ёзилмайди.
//   • Хато бўлса (хотира тўлган, браузер рухсат бермаган) илова аввалгидек тармоқдан ишлайди.

const DB = 'mish_local'
const STORE = 'kv'
const OWNER_KEY = 'mish_local_owner' // бошқа очиқ ойна чиқишдан кейин эски маълумотни қайта ёзмасин
const DAY = 86400000
const CHATS = 30 // нечта охирги чат сақланади
const PER_CHAT = 100
const CHAT_MEDIA = 'mish-chat-' // sw.js'даги чат расмлари кэши: ҳар аккаунтга алоҳида

let owner = null // null — ҳали боғланмаган: ёзиш ҳам, ўқиш ҳам йўқ
let opening = null

function open() {
  opening ||= new Promise((resolve) => {
    try {
      const r = indexedDB.open(DB, 1)
      r.onupgradeneeded = () => r.result.createObjectStore(STORE, { keyPath: 'k' })
      r.onsuccess = () => {
        // Браузер базани ёпиб қўйса (хотира тозаланди) — кейинги сафар қайта очилади.
        r.result.onclose = () => { opening = null }
        r.result.onversionchange = () => { r.result.close(); opening = null }
        resolve(r.result)
      }
      r.onerror = () => resolve(null)
      r.onblocked = () => resolve(null)
    } catch { resolve(null) }
  })
  return opening
}

// Битта амал: fn(store) → IDBRequest. Ҳеч қачон хато ташламайди.
async function run(mode, fn) {
  const db = await open()
  if (!db) return undefined
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(STORE, mode)
      const req = fn(tx.objectStore(STORE))
      tx.oncomplete = () => resolve(req?.result)
      tx.onerror = tx.onabort = () => resolve(undefined)
    } catch { opening = null; resolve(undefined) }
  })
}

const saved = new Map() // такрорий ёзмаслик учун: охирги сақланган мазмун
let allowed = null // оддий рўйхатда бор чатлар (яширин, блокланган ва админники бу ерда йўқ)

const range = (prefix) => IDBKeyRange.bound(prefix, prefix + '￿')
const marker = () => { try { return localStorage.getItem(OWNER_KEY) } catch { return null } }
const mine = (uid) => uid !== undefined && owner === (uid || '') && marker() === owner

export const localOwner = () => owner

function wipe() {
  saved.clear()
  allowed = null
  run('readwrite', (s) => s.clear())
  if (window.caches) caches.keys().then((keys) => keys.filter((k) => k.startsWith(CHAT_MEDIA)).forEach((k) => caches.delete(k))).catch(() => {})
}

// Жорий аккаунтга боғлаш. Аввалгиси бошқа бўлса — унинг маълумотлари шу заҳоти ўчади.
export function bindLocal(uid) {
  const next = uid || ''
  if (owner === next && marker() === next) return
  const other = marker() !== next || (owner !== null && owner !== next)
  owner = next
  try { localStorage.setItem(OWNER_KEY, next) } catch {}
  if (other) wipe()
}

export async function readLocal(uid, name) {
  if (!mine(uid)) return null
  const row = await run('readonly', (s) => s.get((uid || '') + '|' + name))
  return row && mine(uid) ? row.v : null
}

export async function writeLocal(uid, name, value) {
  if (!mine(uid)) return
  await open()
  // База очилгунча аккаунтдан чиқилган бўлиши мумкин.
  if (mine(uid)) run('readwrite', (s) => s.put({ k: (uid || '') + '|' + name, at: Date.now(), v: value }))
}

export function dropLocal(uid, name) {
  if (mine(uid)) run('readwrite', (s) => s.delete((uid || '') + '|' + name))
}

// Илова очилиши: саҳифаларнинг сақланган жавоблари ва чатлар рўйхати хотирага олинади (энг кўпи 150 мс, интернетсиз 3 сония кутилади).
// Секин телефонда кеч ўқилгани onLate орқали берилади.
export async function warmLocal(uid, onLate) {
  bindLocal(uid)
  const me = uid || ''
  const load = Promise.all([
    run('readonly', (s) => s.getAll(range(me + '|swr:'))),
    readLocal(uid, 'inbox'),
    readLocal(uid, 'contacts'),
  ]).then(([pages, inbox, contacts]) => ({ pages: (pages || []).map((p) => ({ key: p.k.slice(me.length + 5), at: p.at, data: p.v })), inbox, contacts }))
  let missed = false
  const late = new Promise((resolve) => { setTimeout(() => { missed = true; resolve(null) }, navigator.onLine === false ? 3000 : 150) })
  load.then((r) => { if (missed && mine(uid)) onLate?.(r) }, () => {})
  setTimeout(clean, 8000)
  return Promise.race([load, late]).catch(() => null)
}

// Эскирган ёзувлар: саҳифалар 7 кун, чатлар 30 кун. Саҳифа жавобларининг фақат 80 та янгиси қолади.
function clean() {
  const now = Date.now()
  const pages = []
  run('readwrite', (s) => {
    s.openCursor().onsuccess = (e) => {
      const c = e.target.result
      if (!c) {
        pages.sort((a, b) => b.at - a.at).slice(80).forEach((p) => s.delete(p.k))
        return
      }
      const page = c.value.k.includes('|swr:')
      if (now - c.value.at > (page ? 7 : 30) * DAY) {
        c.delete()
        if (c.value.k.includes('|chat:')) dropMedia()
      }
      else if (page) pages.push({ k: c.value.k, at: c.value.at })
      c.continue()
    }
  })
}

// ---------- Чатлар ----------
const chatName = (thread) => 'chat:' + thread

export const readChat = (uid, thread) => readLocal(uid, chatName(thread))

// Чат расмлари кэши: қайси расм қайси чатники экани белгиланмаган, шунинг учун бутунлай ўчади.
function dropMedia() {
  saved.clear()
  window.caches?.delete(CHAT_MEDIA + owner).catch(() => {})
}

export function dropChat(uid, thread) {
  dropMedia()
  dropLocal(uid, chatName(thread))
}

// Рўйхат янгиланди: унда йўқ чат (яширилган, ўчирилган, блокланган) телефон хотирасидан ҳам ўчади.
export function keepInbox(uid, full) {
  if (!mine(uid)) return
  // Админ кўрадиган бошқаларнинг қўллаб-қувватлаш ёзишмалари телефонга ёзилмайди.
  const own = full.threads.filter((th) => !th.admin)
  const inbox = { ...full, threads: own, unread: own.reduce((n, th) => n + (th.unread || 0), 0) }
  const threads = inbox.threads.map((th) => th.listingId + '|' + th.peer)
  allowed = { uid: uid || '', set: new Set(threads.slice(0, CHATS)) }
  const text = JSON.stringify(inbox)
  if (saved.get('inbox') === text) return
  saved.set('inbox', text)
  // «Shaxsiy seyf»нинг охирги ёзуви сақланмайди — фақат вақти ва мустаҳкамлангани.
  const box = inbox.saved ? { ...inbox, saved: { pinned: inbox.saved.pinned, at: inbox.saved.at } } : inbox
  writeLocal(uid, 'inbox', box)
  const keep = allowed.set
  run('readwrite', (s) => {
    for (const kind of ['|chat:', '|peer:']) {
      const prefix = (uid || '') + kind
      s.getAllKeys(range(prefix)).onsuccess = (e) => {
        const gone = e.target.result.filter((k) => !keep.has(k.slice(prefix.length)))
        gone.forEach((k) => { saved.delete(k.slice(prefix.length)); s.delete(k) })
        // Расмлар қайси чатники экани белгиланмаган: ҳаммаси ўчади, керакли чат очилганда қайта сақланади.
        if (gone.length && kind === '|chat:') dropMedia()
      }
    }
  })
}

export function keepChat(uid, thread, data) {
  if (!mine(uid) || allowed?.uid !== (uid || '') || !allowed.set.has(thread)) return
  const value = { ...data, messages: data.messages.slice(-PER_CHAT) }
  const text = JSON.stringify(value)
  if (saved.get(thread) === text) return
  saved.set(thread, text)
  writeLocal(uid, chatName(thread), value)
  // Охирги расмлар ҳам оффлайнда кўринсин: рўйхатни service worker'га берамиз (seyf расмлари бу ерга тушмайди).
  const urls = value.messages.filter((m) => m.media?.kind === 'image').slice(-12).map((m) => m.media.url)
  if (urls.length) navigator.serviceWorker?.ready.then((r) => r.active?.postMessage({ type: 'mish-media', cache: CHAT_MEDIA + uid, urls })).catch(() => {})
}

// Суҳбатдош профили — фақат оддий рўйхатдаги чатники (яширин чатдан из қолмасин).
export function keepPeer(uid, thread, data) {
  if (mine(uid) && allowed?.uid === (uid || '') && allowed.set.has(thread)) writeLocal(uid, 'peer:' + thread, data)
}

// Саҳифа қобиғи оффлайнда ҳам очилиши учун service worker'га сақлатиш.
export function keepPage(path) {
  navigator.serviceWorker?.ready.then((r) => r.active?.postMessage({ type: 'mish-page', path })).catch(() => {})
}
