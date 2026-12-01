import './globals.css'
import { StoreProvider } from '@/lib/store'

export const metadata = {
  title: 'MISH — Ish va Uy bozori',
  description:
    "MISH — ustalar, ishchilar va uy ijarasi/oldi-sotdi uchun yagona zamonaviy platforma. Hududingizni tanlang, filtrlang va to'g'ridan-to'g'ri bog'laning.",
  applicationName: 'MISH',
  manifest: '/manifest.json',
  appleWebApp: {
    capable: true,
    statusBarStyle: 'default',
    title: 'MISH',
  },
  icons: {
    icon: [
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
  themeColor: '#0f9d6b',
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
