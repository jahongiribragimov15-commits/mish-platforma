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
import BottomNav from './BottomNav'
import Icon from './Icon'

// Алоҳида саҳифалар (/shops, /shop/…, /listing/…) учун умумий қобиқ.
function Inner({ children, nav }) {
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
        <div className="section-bar slim">
          <button type="button" className="back-ic" onClick={() => (window.history.length > 1 ? router.back() : router.push('/'))} aria-label={t('backShort')} title={t('backShort')}><Icon name="back" size={21} strokeWidth={2.3} /></button>
        </div>
        {children(open)}
      </main>
      <SiteFooter />
      {nav && (
        <BottomNav
          onHome={() => router.push('/')}
          onSearch={() => router.push('/?search=1')}
          onPost={() => router.push('/?post=1')}
          onOpenAccount={() => setAccountOpen(true)}
          onOpenProfile={() => setProfileOpen(true)}
          onOpenMyListings={() => setMyListings(true)}
        />
      )}
      <Notice />
      <ChatModal />
      <AccountModal open={accountOpen} onClose={() => setAccountOpen(false)} />
      <ProfileModal open={!!account && profileOpen} onClose={() => setProfileOpen(false)} onOpenArchive={() => setMyListings('archive')} />
      <MyListingsModal open={myListings} onClose={() => setMyListings(false)} />
    </div>
  )
}

export default function PageShell({ children, nav = true }) {
  return (
    <PWAProvider>
      <ErrorBoundary>
        <Inner nav={nav}>{children}</Inner>
      </ErrorBoundary>
    </PWAProvider>
  )
}
