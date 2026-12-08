// MIŞ PWA Service Worker — v16.3
// HTML, CSS ва JS кешланмайди: ҳаммаси фақат тармоқдан олинади, шунда эски саҳифа
// билан янги файллар (Safari'да CSS'сиз саҳифа) аралашиб кетмайди.
// `_next/static` файллари номида хеш бор — уларни браузернинг ўз HTTP кеши сақлайди.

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

// Аввалги версиялар сақлаган ҳамма кеш ўчирилади.
self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  )
})

// Фақат саҳифа очиш (navigation) ушланади: тармоқдан, интернет йўқ бўлса офлайн саҳифа.
// CSS, JS, расм ва API сўровларига service worker аралашмайди.
self.addEventListener('fetch', (event) => {
  const req = event.request
  if (req.mode !== 'navigate' || req.method !== 'GET') return

  event.respondWith(
    fetch(req, { cache: 'no-store' }).catch(
      () => new Response(OFFLINE_HTML, { status: 503, headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' } })
    )
  )
})
