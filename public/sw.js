// MIŞ PWA Service Worker — v1.7
// Илова қобиғи (HTML ва унинг JS/CSS файллари) ҳамда очиқ расмлар телефонда сақланади:
// илова дарҳол очилади ва интернетсиз ҳам ишлайди.
// ҚОИДА: HTML фақат унинг ҲАММА JS/CSS файли сақлангандан кейин алмаштирилади — эски ва янги файллар аралашмайди.
// API жавоблари бу ерга ҲЕЧ ҚАЧОН тушмайди (уларни илова ўзи IndexedDB'га ёзади, lib/localdb.js).

const STATIC = 'mish-static-v1' // /_next/static/* — номида хеш бор, ўзгармайди
const PAGES = 'mish-pages-v1' // саҳифа HTML'и ва файллари рўйхати
const IMAGES = 'mish-img-v1' // очиқ расмлар (эълон, дўкон)
const CHAT_MEDIA = 'mish-chat-' // чат расмлари: илова айтганлари, чиқишда ўчади (lib/localdb.js)
const DEV = self.location.search === '?dev' // ишлаб чиқиш серверида кэш йўқ

const SHELLS = ['/', '/shops'] // ҳаммага бир хил статик саҳифалар: аввал кэш, янгиси орқада
const SHELL_AGE = 7 * 86400000 // бундан эски қобиқ аввал тармоқдан сўралади
const PAGE_RE = /^\/(shop|listing)\/[A-Za-z0-9_-]+$/
const MEDIA_RE = /\/storage\/v1\/(object|render\/image)\/public\/([a-z0-9_-]+)\//i

// Интернет йўқ бўлганда кўрсатиладиган саҳифа: стиллари ичида, ҳеч қандай файлга боғлиқ эмас.
const OFFLINE_HTML = `<!doctype html>
<html lang="uz">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<meta name="color-scheme" content="light dark">
<title>MIŞ</title>
<style>
  body{margin:0;min-height:100vh;display:grid;place-items:center;padding:24px;box-sizing:border-box;
    font-family:system-ui,-apple-system,"Segoe UI",Roboto,"Helvetica Neue",Arial,sans-serif;
    background:#f4f6fb;color:#0f172a;text-align:center}
  main{max-width:340px;width:100%;box-sizing:border-box;padding:32px 24px;border-radius:24px;background:#fff;
    box-shadow:0 16px 40px rgba(15,23,42,.1)}
  h1{margin:0 0 12px;font-size:28px;font-weight:800;letter-spacing:1px}
  p{margin:0 0 6px;line-height:1.5}
  small{display:block;color:#64748b;font-size:14px;margin-bottom:20px}
  button{border:0;border-radius:14px;padding:13px 26px;font:700 15px system-ui,-apple-system,sans-serif;
    color:#fff;background:linear-gradient(120deg,#10b981,#2563eb);cursor:pointer}
  @media (prefers-color-scheme:dark){body{background:#0b1220;color:#e5e7eb}main{background:#151e31}small{color:#94a3b8}}
</style>
</head>
<body>
<main>
  <h1>MIŞ</h1>
  <p><b>Internet aloqasi yo'q</b></p>
  <small>Нет подключения к интернету</small>
  <button onclick="location.reload()">Qayta urinish / Повторить</button>
</main>
</body>
</html>`

self.addEventListener('install', () => {
  self.skipWaiting()
})

self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    const keep = DEV ? [] : [STATIC, PAGES, IMAGES]
    await Promise.all((await caches.keys()).filter((k) => !keep.includes(k) && (DEV || !k.startsWith(CHAT_MEDIA))).map((k) => caches.delete(k)))
    await self.clients.claim()
  })())
})

const offlinePage = () => new Response(OFFLINE_HTML, { status: 503, headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' } })
const ageOf = (res) => Date.now() - Number(res.headers.get('x-mish-at') || 0)

// HTML ичидаги ҳамма JS/CSS манзили (тег ва Next.js маълумотлари ичидан).
function assetsOf(html) {
  const list = html.match(/(?:\/_next\/)?static\/(?:chunks|css|media)\/[^"'\\\s)<>]+/g) || []
  return [...new Set(list.map((u) => new URL(u.startsWith('/') ? u : '/_next/' + u, self.location.origin).href))].filter((u) => /\.(js|css|woff2?)(\?|$)/.test(u))
}

// Саҳифани сақлаш: аввал ҳамма файли, охирида HTML. Битта файл юкланмаса — эскиси қолади.
async function savePage(path, res) {
  if (!res.ok || res.redirected || !/text\/html/.test(res.headers.get('content-type') || '')) return
  const html = await res.text()
  const assets = assetsOf(html)
  if (!assets.length) return
  const files = await caches.open(STATIC)
  await Promise.all(assets.map(async (u) => {
    if (await files.match(u, { ignoreVary: true })) return
    const r = await fetch(u)
    if (!r.ok) throw new Error('asset ' + r.status)
    await files.put(u, r)
  }))
  const pages = await caches.open(PAGES)
  await pages.delete(path)
  await pages.put(path, new Response(html, { headers: {
    'Content-Type': 'text/html; charset=utf-8', 'x-mish-at': String(Date.now()), 'x-mish-assets': JSON.stringify(assets.map((u) => u.slice(self.location.origin.length))),
    'X-Content-Type-Options': 'nosniff', 'X-Frame-Options': 'SAMEORIGIN', 'Referrer-Policy': 'strict-origin-when-cross-origin',
  } }))
  await trim(files, pages)
}

// Кўпи билан 30 та эълон/дўкон саҳифаси; ҳеч бир саҳифага керак бўлмаган эски JS/CSS ўчади.
async function trim(files, pages) {
  const extra = (await pages.keys()).filter((r) => PAGE_RE.test(new URL(r.url).pathname))
  await Promise.all(extra.slice(0, -30).map((r) => pages.delete(r)))
  const all = await files.keys()
  if (all.length < 160) return
  const used = new Set()
  for (const p of await pages.matchAll()) { try { JSON.parse(p.headers.get('x-mish-assets') || '[]').forEach((u) => used.add(u)) } catch {} }
  // Янги қўшилганлари (очиқ турган саҳифаники бўлиши мумкин) қолади.
  await Promise.all(all.slice(0, -60).filter((r) => { const u = new URL(r.url); return !used.has(u.pathname + u.search) }).map((r) => files.delete(r)))
}

const refreshing = new Map()
function refresh(path) {
  if (!refreshing.has(path)) {
    refreshing.set(path, fetch(path, { cache: 'no-store', credentials: 'same-origin' })
      .then((r) => savePage(path, r)).catch(() => {}).finally(() => refreshing.delete(path)))
  }
  return refreshing.get(path)
}

async function navigate(event, path) {
  const known = !DEV && (SHELLS.includes(path) || PAGE_RE.test(path))
  const old = known ? await caches.match(path, { cacheName: PAGES, ignoreVary: true }) : null
  if (old && SHELLS.includes(path) && ageOf(old) < SHELL_AGE) {
    event.waitUntil(refresh(path))
    return old
  }
  const fresh = fetch(event.request, { cache: 'no-store' })
  const save = fresh.then((r) => (known ? savePage(path, r.clone()) : null))
  event.waitUntil(save.catch(() => {}))
  try {
    if (!old) return await fresh
    // Сақлангани бор: тармоқ 3 сонияда жавоб бермаса, ўша очилади.
    return await Promise.race([fresh, new Promise((_, no) => { setTimeout(no, 3000) })])
  } catch {
    return old || offlinePage()
  }
}

async function staticFile(req) {
  const files = await caches.open(STATIC)
  const hit = await files.match(req, { ignoreVary: true })
  if (hit) return hit
  const res = await fetch(req)
  if (res.ok) files.put(req, res.clone()).catch(() => {})
  // Сервер бу файлни билмайди: қобиқ эскирган — кейинги очилишда тармоқдан олинади.
  else if (res.status === 404) caches.delete(PAGES)
  return res
}

// Браузер кэшидаги нусха CORS'сиз сақланган бўлса, биринчи уриниш ўтмайди — сервердан янгиси олинади.
const corsImage = (u) => fetch(u, { mode: 'cors', credentials: 'omit' }).catch(() => fetch(u, { mode: 'cors', credentials: 'omit', cache: 'reload' }))

async function image(req, bucket) {
  const hit = await caches.match(req.url, { ignoreVary: true })
  if (hit) return hit
  // Чат ва seyf расмлари бу ерда сақланмайди (чатникини илова 'mish-media' билан алоҳида сўрайди).
  if (bucket === 'chat-media') return fetch(req)
  let res
  try { res = await corsImage(req.url) } catch { return fetch(req) }
  if (res.ok && Number(res.headers.get('content-length') || 0) < 1500000) {
    const copy = res.clone()
    caches.open(IMAGES).then(async (c) => {
      await c.put(req.url, copy)
      const keys = await c.keys()
      if (keys.length > 220) await Promise.all(keys.slice(0, 40).map((k) => c.delete(k)))
    }).catch(() => {})
  }
  return res
}

// Иловадаги логотип ва белгилар: тармоқдан, интернет йўқ бўлса — сақлангани.
async function ownImage(req) {
  const cache = await caches.open(IMAGES)
  try {
    const res = await fetch(req)
    if (res.ok) cache.put(req, res.clone()).catch(() => {})
    return res
  } catch (e) {
    const hit = await cache.match(req, { ignoreVary: true })
    if (hit) return hit
    throw e
  }
}

self.addEventListener('fetch', (event) => {
  const req = event.request
  if (req.method !== 'GET') return
  const url = new URL(req.url)
  const local = url.origin === self.location.origin
  if (req.mode === 'navigate') { if (local) event.respondWith(navigate(event, url.pathname)); return }
  if (DEV) return
  if (local && url.pathname.startsWith('/_next/static/')) { event.respondWith(staticFile(req)); return }
  if (local && req.destination === 'image' && /^\/(icons\/)?[\w-]+\.(svg|png)$/.test(url.pathname)) { event.respondWith(ownImage(req)); return }
  const media = req.destination === 'image' && !local && MEDIA_RE.exec(url.pathname)
  if (media) event.respondWith(image(req, media[2]))
})

// Илова сўрови: саҳифани ёки чатнинг охирги расмларини сақлаш.
async function keepMedia(name, urls) {
  const cache = await caches.open(name)
  for (const u of urls) {
    if (!MEDIA_RE.test(u) || (await cache.match(u, { ignoreVary: true }))) continue
    const r = await corsImage(u).catch(() => null)
    if (r?.ok && Number(r.headers.get('content-length') || 0) < 1500000) await cache.put(u, r)
  }
  const keys = await cache.keys()
  if (keys.length > 160) await Promise.all(keys.slice(0, 40).map((k) => cache.delete(k)))
}
self.addEventListener('message', (event) => {
  const d = event.data || {}
  if (DEV) return
  if (d.type === 'mish-page' && (SHELLS.includes(d.path) || PAGE_RE.test(d.path))) {
    event.waitUntil((async () => {
      const old = await caches.match(d.path, { cacheName: PAGES, ignoreVary: true })
      if (!old || ageOf(old) > 86400000) await refresh(d.path)
    })())
  } else if (d.type === 'mish-media' && String(d.cache).startsWith(CHAT_MEDIA) && Array.isArray(d.urls)) {
    event.waitUntil(keepMedia(d.cache, d.urls.slice(0, 12).map(String)).catch(() => {}))
  }
})

// ---------- v1.6: Web Push ----------
// Сервер юборади: { title, body, type: 'msg' | 'call' | 'missed', tag, open: { listingId, peer } }
const IOS = /iPhone|iPad|iPod|Macintosh.*Version\//.test(self.navigator.userAgent)

self.addEventListener('push', (event) => {
  let d = {}
  try { d = event.data ? event.data.json() : {} } catch {}
  event.waitUntil((async () => {
    const list = await self.clients.matchAll({ type: 'window', includeUncontrolled: true })
    const visible = list.filter((c) => c.visibilityState === 'visible')
    // Илова очиқ: чат дарҳол янгиланади, ортиқча билдиришнома чиқмайди.
    // iPhone'да эса ҳар push кўринадиган бўлиши шарт, акс ҳолда обуна бекор қилинади.
    visible.forEach((c) => c.postMessage({ type: 'mish-push', kind: d.type || 'msg' }))
    const call = d.type === 'call'
    // Қўнғироқ ойнаси фақат бош саҳифада бор: бошқа саҳифа очиқ бўлса, билдиришнома барибир чиқади.
    const inApp = call ? visible.filter((c) => new URL(c.url).pathname === '/') : visible
    if (inApp.length && !IOS) return
    await self.registration.showNotification(d.title || 'MIŞ', {
      body: d.body || '',
      // Хабарлар: ҳар бири алоҳида билдиришнома (уникал tag), ўрнини босмайди. Қўнғироқ/жавобсиз — битта tag (ўрнини босади).
      tag: (d.tag || 'mish') + (d.type === 'call' || d.type === 'missed' ? '' : '|' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6)),
      renotify: true,
      icon: '/icons/icon-192.png',
      badge: '/icons/badge-96.png',
      silent: false,
      vibrate: call ? [600, 300, 600, 300, 600, 300, 600, 300, 600] : [200, 100, 200],
      requireInteraction: call,
      timestamp: Date.now(),
      data: { type: d.type || 'msg', open: d.open || null },
    })
  })())
})

self.addEventListener('notificationclick', (event) => {
  event.notification.close()
  const { type, open } = event.notification.data || {}
  const url = open ? '/?thread=' + encodeURIComponent(open.listingId) + '&peer=' + encodeURIComponent(open.peer) : type === 'call' ? '/' : '/?chats=1'
  event.waitUntil((async () => {
    const list = await self.clients.matchAll({ type: 'window', includeUncontrolled: true })
    // Қўнғироқ ойнаси фақат бош саҳифада ишлайди, шунинг учун айнан ўша саҳифа олдинга чиқарилади.
    const home = list.find((c) => new URL(c.url).pathname === '/')
    if (home) {
      const win = (await home.focus().catch(() => null)) || home
      win.postMessage({ type: 'mish-open', call: type === 'call', open: open || null })
      return
    }
    await self.clients.openWindow(url)
  })())
})
