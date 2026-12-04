import 'leaflet/dist/leaflet.css'
import './globals.css'
import { StoreProvider } from '@/lib/store'

export const metadata = {
  title: 'MIŞ — Ish va Uy bozori',
  description:
    "MIŞ — ustalar, ishchilar va uy ijarasi/oldi-sotdi uchun yagona zamonaviy platforma. Hududingizni tanlang, filtrlang va to'g'ridan-to'g'ri bog'laning.",
  applicationName: 'MIŞ',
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
