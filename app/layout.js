import 'leaflet/dist/leaflet.css'
import './globals.css'
import { StoreProvider } from '@/lib/store'
import { SITE_URL, SITE_NAME } from '@/lib/siteUrl'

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
    <html lang="uz">
      <body>
        <StoreProvider>{children}</StoreProvider>
      </body>
    </html>
  )
}
