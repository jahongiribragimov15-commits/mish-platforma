import 'leaflet/dist/leaflet.css'
import './globals.css'
import './theme-dark.css'
import './v14.css'
import './v16.css'
import './v161.css'
import './v163.css'
import './v164.css'
import './v165.css'
import './v166.css'
import './v17.css'
import './v18.css'
import './v1_2.css'
import './v1_2_1.css'
import './v1_4.css'
import './v1_5.css'
import './v1_6.css'
import './v1_7.css'
import { StoreProvider } from '@/lib/store'
import { SITE_URL, SITE_NAME } from '@/lib/siteUrl'

// Сайт чизилмасдан олдин тун/кун режимини қўяди: сақланган танлов, бўлмаса тизим режими.
const THEME_SCRIPT = "(function(){try{var t=localStorage.getItem('mish_theme');if(t!=='dark'&&t!=='light')t=window.matchMedia&&window.matchMedia('(prefers-color-scheme: dark)').matches?'dark':'light';document.documentElement.setAttribute('data-theme',t)}catch(e){}})()"

// CSS файли юкланмай қолса ҳам саҳифа Times New Roman'да чиқмайди.
// :where() — кучи нол, шунинг учун асосий стиллар ҳар доим устун туради.
const BASE_CSS = ':where(html){font-family:system-ui,-apple-system,"Segoe UI",Roboto,"Helvetica Neue",Arial,sans-serif}'

// Стиллар юкланмаган бўлса (янги релиздан кейинги эски саҳифа, узилган тармоқ),
// кеш тозаланиб саҳифа бир марта қайта юкланади. 1 дақиқада бир мартадан ортиқ эмас.
const CSS_GUARD = "(function(){var K='mish_css_retry';function retry(){try{if(navigator.onLine===false)return;if(Date.now()-Number(sessionStorage.getItem(K)||0)<60000)return;sessionStorage.setItem(K,String(Date.now()))}catch(e){return}var go=function(){location.reload()};if(window.caches)caches.keys().then(function(k){return Promise.all(k.map(function(n){return caches.delete(n)}))}).then(go,go);else go()}window.addEventListener('error',function(e){var l=e.target;if(l&&l.tagName==='LINK'&&l.rel==='stylesheet'&&String(l.href).indexOf('/_next/static/')>-1)retry()},true);window.addEventListener('load',function(){if(!getComputedStyle(document.documentElement).getPropertyValue('--green').trim())retry()})})()"

const TITLE = "MIŞ (Mish) — ish, uy, avto va bozor e'lonlari"
const DESCRIPTION =
  "Mish (MIŞ) — O'zbekistonda bepul e'lonlar: ustalar va ish, uy ijarasi va sotuvi, avto savdo, bozor va onlayn do'konlar. Hududingizni tanlang va to'g'ridan-to'g'ri bog'laning."

export const metadata = {
  metadataBase: new URL(SITE_URL),
  title: TITLE,
  description: DESCRIPTION,
  keywords: ['MIŞ', 'Mish', 'mish.uz', 'mish uz', 'Миш', "e'lonlar", 'ish', 'usta', 'uy ijarasi', 'avto savdo', 'bozor'],
  applicationName: 'MIŞ',
  openGraph: { type: 'website', siteName: SITE_NAME, locale: 'uz_UZ', title: TITLE, description: DESCRIPTION, images: ['/og-default.png'] },
  twitter: { card: 'summary_large_image', title: TITLE, description: DESCRIPTION, images: ['/og-default.png'] },
  manifest: '/manifest.json',
  appleWebApp: {
    capable: true,
    statusBarStyle: 'default',
    title: 'MIŞ',
  },
  icons: {
    icon: [
      { url: '/favicon.ico', sizes: '16x16 32x32 48x48' },
      { url: '/logo.svg', type: 'image/svg+xml' },
      { url: '/icons/icon-192.png', sizes: '192x192', type: 'image/png' },
      { url: '/icons/icon-512.png', sizes: '512x512', type: 'image/png' },
    ],
    apple: [{ url: '/icons/apple-touch-icon.png', sizes: '180x180' }],
  },
}

export const viewport = {
  width: 'device-width',
  initialScale: 1,
  maximumScale: 5,
  themeColor: '#0F1E3D',
  viewportFit: 'cover',
}

export default function RootLayout({ children }) {
  return (
    <html lang="uz" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_SCRIPT }} />
        <style dangerouslySetInnerHTML={{ __html: BASE_CSS }} />
        <script dangerouslySetInnerHTML={{ __html: CSS_GUARD }} />
      </head>
      <body>
        <StoreProvider>{children}</StoreProvider>
      </body>
    </html>
  )
}
