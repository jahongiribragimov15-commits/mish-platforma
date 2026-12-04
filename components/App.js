'use client'
import { useEffect, useState } from 'react'
import { useStore } from '@/lib/store'
import { supabase, isSupabaseEnabled } from '@/lib/supabase'
import { normalizePhone } from '@/lib/validation'
import { PWAProvider, usePWA } from './PWA'
import ErrorBoundary from './ErrorBoundary'
import Header from './Header'
import WorkSection from './WorkSection'
import HouseSection from './HouseSection'
import AddListingModal from './AddListingModal'
import ReviewsModal from './ReviewsModal'
import AccountModal from './AccountModal'
import MyListingsModal from './MyListingsModal'
import AIHelper from './AIHelper'
import WelcomeHub from './WelcomeHub'
import CatalogSection from './CatalogSection'
import { isGoods } from '@/lib/categories'

function Shell() {
  const { t, tab, account, login } = useStore()
  const { showInstall } = usePWA()
  const [addModal, setAddModal] = useState({ open: false, type: 'work' })
  const [reviewListing, setReviewListing] = useState(null)
  const [accountModal, setAccountModal] = useState(false)
  const [myListings, setMyListings] = useState(false)
  const [toast, setToast] = useState('')
  const [aiOpen, setAiOpen] = useState(false)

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

  // Telegram бот орқали кириш: ?tg_session=... ёки localStorage'даги session_id ни текшириб,
  // тасдиқланган бўлса автоматик тизимга киритамиз. Ҳеч қачон crash/оппоқ экран бўлмайди.
  useEffect(() => {
    let sid = ''
    try {
      const params = new URLSearchParams(window.location.search)
      sid = params.get('tg_session') || ''
      if (!sid) sid = localStorage.getItem('mish_tg_session') || ''
    } catch {}
    if (!sid) return

    let alive = true
    let timer = null
    const stop = () => { if (timer) { clearInterval(timer); timer = null } }

    const clearSession = () => {
      try { localStorage.removeItem('mish_tg_session') } catch {}
      try {
        const url = new URL(window.location.href)
        if (url.searchParams.has('tg_session')) {
          url.searchParams.delete('tg_session')
          window.history.replaceState(null, '', url.pathname + url.search + url.hash)
        }
      } catch {}
    }

    const check = async () => {
      if (!alive) return
      try {
        const res = await fetch(`/api/telegram/poll?code=${encodeURIComponent(sid)}`, { cache: 'no-store' })
        const j = await res.json().catch(() => null)
        if (!alive || !j || !j.ok) return
        if (j.status === 'confirmed') {
          alive = false
          stop()
          clearSession()
          try {
            login({
              provider: 'telegram',
              name: j.user?.name || j.user?.username || 'Telegram',
              telegram: j.user?.username || '',
              photo: j.user?.photo || '',
              phone: '',
            })
          } catch {}
        } else if (j.status === 'none') {
          // Сессия топилмади (муддати ўтган) — тозалаб тўхтаймиз.
          alive = false
          stop()
          clearSession()
        }
      } catch {}
    }

    check()
    timer = setInterval(check, 1500)
    // Фойдаланувчи Telegram'дан браузерга қайтган заҳоти дарҳол текширамиз.
    const onWake = () => { try { if (document.visibilityState === 'visible') check() } catch {} }
    document.addEventListener('visibilitychange', onWake)
    window.addEventListener('focus', onWake)
    window.addEventListener('pageshow', onWake)
    return () => {
      alive = false
      stop()
      document.removeEventListener('visibilitychange', onWake)
      window.removeEventListener('focus', onWake)
      window.removeEventListener('pageshow', onWake)
    }
  }, [login])

  const openAdd = (type) => {
    if (!account) {
      setAccountModal(true)
      flash(t('loginRequired'))
      return
    }
    setAddModal({ open: true, type: type || tab })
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
        <WelcomeHub onOpenAI={() => setAiOpen(true)} onAdd={openAdd} />
        <div id="mish-section">
          {isGoods(tab)
            ? <CatalogSection key={tab} type={tab} onAdd={openAdd} onOpenReviews={openReviews} />
            : tab === 'house'
              ? <HouseSection onAdd={openAdd} onOpenReviews={openReviews} />
              : <WorkSection onAdd={openAdd} onOpenReviews={openReviews} />}
        </div>
      </main>

      <footer className="app-footer">
        <span className="footer-brand">MIŞ</span>
        <span>{t('brandTagline')} · © {new Date().getFullYear()}</span>
      </footer>

      <button className="fab" onClick={() => openAdd()} aria-label={t('postNow')}>
        <span className="fab-plus">+</span>
      </button>

      <AIHelper open={aiOpen} setOpen={setAiOpen} onOpenAdd={openAdd} onOpenReviews={openReviews} />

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
      <ErrorBoundary>
        <Shell />
      </ErrorBoundary>
    </PWAProvider>
  )
}
