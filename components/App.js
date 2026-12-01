'use client'
import { useEffect, useState } from 'react'
import { useStore } from '@/lib/store'
import { supabase, isSupabaseEnabled } from '@/lib/supabase'
import { normalizePhone } from '@/lib/validation'
import { PWAProvider, usePWA } from './PWA'
import Header from './Header'
import WorkSection from './WorkSection'
import HouseSection from './HouseSection'
import AddListingModal from './AddListingModal'
import ReviewsModal from './ReviewsModal'
import AccountModal from './AccountModal'
import MyListingsModal from './MyListingsModal'
import AIHelper from './AIHelper'

function Shell() {
  const { t, tab, account, login } = useStore()
  const { showInstall } = usePWA()
  const [addModal, setAddModal] = useState({ open: false, type: 'work' })
  const [reviewListing, setReviewListing] = useState(null)
  const [accountModal, setAccountModal] = useState(false)
  const [myListings, setMyListings] = useState(false)
  const [toast, setToast] = useState('')

  const flash = (m) => {
    setToast(m)
    setTimeout(() => setToast(''), 2800)
  }

  // Supabase Auth: Google/телефон орқали киргандан кейин сессияни ушлаш.
  useEffect(() => {
    if (!isSupabaseEnabled || !supabase) return

    // Google қайтарган #access_token=... ни манзилдан тозалаймиз.
    const cleanHash = () => {
      if (typeof window === 'undefined') return
      const h = window.location.hash || ''
      if (h.includes('access_token') || h.includes('error_description') || h.includes('refresh_token')) {
        window.history.replaceState(null, '', window.location.pathname + window.location.search)
      }
    }

    const apply = (u) => {
      if (!u) return
      const meta = u.user_metadata || {}
      const ph = u.phone ? normalizePhone(u.phone).value : ''
      login({
        provider: u.app_metadata?.provider || 'supabase',
        authId: u.id,
        name: meta.full_name || meta.name || meta.user_name || u.email || ph || 'Foydalanuvchi',
        phone: ph,
        telegram: meta.user_name || '',
        email: u.email || '',
        photo: meta.avatar_url || meta.picture || '',
      })
    }

    supabase.auth.getSession().then(({ data }) => {
      if (data?.session) apply(data.session.user)
      cleanHash()
    })
    const { data: sub } = supabase.auth.onAuthStateChange((_e, session) => {
      if (session) apply(session.user)
      cleanHash()
    })
    return () => sub?.subscription?.unsubscribe()
  }, [login])

  const openAdd = (type) => {
    if (!account) {
      setAccountModal(true)
      flash(t('loginRequired'))
      return
    }
    setAddModal({ open: true, type: type || (tab === 'work' ? 'work' : 'house') })
  }
  const openReviews = (listing) => setReviewListing(listing)

  const closeAdd = (saved) => {
    setAddModal({ open: false, type: 'work' })
    if (saved) flash(t('posted'))
  }

  return (
    <div className="app">
      <Header
        onOpenAccount={() => setAccountModal(true)}
        onOpenMyListings={() => setMyListings(true)}
        onInstall={showInstall}
      />

      <main className="app-main">
        {tab === 'work'
          ? <WorkSection onAdd={openAdd} onOpenReviews={openReviews} />
          : <HouseSection onAdd={openAdd} onOpenReviews={openReviews} />}
      </main>

      <footer className="app-footer">
        <span className="footer-brand">MISH</span>
        <span>{t('brandTagline')} · © {new Date().getFullYear()}</span>
      </footer>

      <button className="fab" onClick={() => openAdd()} aria-label={t('postNow')}>
        <span className="fab-plus">+</span>
      </button>

      <AIHelper onOpenAdd={openAdd} onOpenReviews={openReviews} />

      <AddListingModal open={addModal.open} initialType={addModal.type} onClose={closeAdd} />
      <ReviewsModal open={!!reviewListing} listing={reviewListing} onClose={() => setReviewListing(null)} />
      <AccountModal open={accountModal} onClose={() => setAccountModal(false)} />
      <MyListingsModal open={myListings} onClose={() => setMyListings(false)} />

      {toast && <div className="toast">✅ {toast}</div>}
    </div>
  )
}

export default function App() {
  return (
    <PWAProvider>
      <Shell />
    </PWAProvider>
  )
}
