'use client'
import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import { useStore } from '@/lib/store'
import { useAuthSync } from '@/lib/useAuthSync'
import { PWAProvider, usePWA } from './PWA'
import ErrorBoundary from './ErrorBoundary'
import Header from './Header'
import AccountModal from './AccountModal'
import ProfileModal from './ProfileModal'
import MyListingsModal from './MyListingsModal'
import ChatModal from './ChatModal'
import SiteFooter from './SiteFooter'
import Notice from './Notice'

// Алоҳида саҳифалар (/shops, /shop/…, /listing/…) учун умумий қобиқ.
function Inner({ children }) {
  const { t, login, logout, account, chat, closeChat, needRelogin, doneRelogin } = useStore()
  const { showInstall } = usePWA()
  const router = useRouter()
  const [accountOpen, setAccountOpen] = useState(false)
  const [profileOpen, setProfileOpen] = useState(false)
  const [myListings, setMyListings] = useState(false)

  useAuthSync(login)

  useEffect(() => {
    if (!needRelogin) return
    doneRelogin()
    logout()
    setAccountOpen(true)
  }, [needRelogin]) // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (chat && !account) { closeChat(); setAccountOpen(true) }
  }, [chat, account]) // eslint-disable-line react-hooks/exhaustive-deps

  const open = { openAccount: () => setAccountOpen(true) }

  return (
    <div className="app">
      <Header
        onHome={() => router.push('/')}
        onOpenAccount={() => setAccountOpen(true)}
        onOpenProfile={() => setProfileOpen(true)}
        onOpenMyListings={() => setMyListings(true)}
        onInstall={showInstall}
      />
      <main className="app-main">
        <div className="section-bar">
          <button type="button" className="btn btn-ghost" onClick={() => router.push('/')}>← {t('backHome')}</button>
        </div>
        {children(open)}
      </main>
      <SiteFooter />
      <Notice />
      <ChatModal />
      <AccountModal open={accountOpen} onClose={() => setAccountOpen(false)} />
      <ProfileModal open={!!account && profileOpen} onClose={() => setProfileOpen(false)} />
      <MyListingsModal open={myListings} onClose={() => setMyListings(false)} />
    </div>
  )
}

export default function PageShell({ children }) {
  return (
    <PWAProvider>
      <ErrorBoundary>
        <Inner>{children}</Inner>
      </ErrorBoundary>
    </PWAProvider>
  )
}
