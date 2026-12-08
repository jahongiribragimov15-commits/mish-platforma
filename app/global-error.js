'use client'
// Бу саҳифа root layout ўрнига чизилади, шунинг учун стилларни ўзи импорт қилади.
import { useEffect } from 'react'
import './globals.css'
import './theme-dark.css'

// Янги релиздан кейин эски саҳифа ўчиб кетган файлни сўраса юз берадиган хатолар.
const STALE = /ChunkLoadError|Loading (CSS )?chunk|dynamically imported module|Importing a module script failed/i
const KEY = 'mish_chunk_retry'

// App Router да ишлаш вақтида юз берган хатони ушлаб, оппоқ экран ўрнига
// фойдаланувчига тушунарли саҳифа кўрсатади.
export default function GlobalError({ error }) {
  useEffect(() => {
    try {
      const theme = localStorage.getItem('mish_theme')
      if (theme) document.documentElement.setAttribute('data-theme', theme)
      if (!STALE.test(`${error?.name} ${error?.message}`)) return
      if (Date.now() - Number(sessionStorage.getItem(KEY) || 0) < 60000) return
      sessionStorage.setItem(KEY, String(Date.now()))
      window.location.reload()
    } catch {}
  }, [error])

  return (
    <html lang="uz" suppressHydrationWarning>
      <body>
        <div className="offline-wrap">
          <div className="offline-card">
            <img src="/logo.svg" alt="MIŞ" width="88" height="88" className="offline-logo" />
            <h1>MIŞ</h1>
            <p className="offline-title">Kutilmagan xatolik yuz berdi</p>
            <p className="offline-sub">Sahifani yangilab, qayta urinib ko&apos;ring.</p>
            <button type="button" className="btn btn-primary" onClick={() => window.location.reload()}>
              Qayta urinish
            </button>
          </div>
        </div>
      </body>
    </html>
  )
}
