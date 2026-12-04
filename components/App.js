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
import ProfileModal from './ProfileModal'
import ChatModal from './ChatModal'
import { isGoods } from '@/lib/categories'

function Shell() {
  const {
    t, tab, setTab, account, login, logout, houseRent, workScope,
    chat, closeChat, needRelogin, doneRelogin, promptProfile, closeProfilePrompt,
  } = useStore()
  const { showInstall } = usePWA()
  const [addModal, setAddModal] = useState({ open: false, type: '', rent: '' })
  const [profileOpen, setProfileOpen] = useState(false)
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
              uid: j.uid || '',
              session: j.session || '',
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

  // Эски (тасдиқланмаган) сессия: қайта кириш сўралади.
  useEffect(() => {
    if (!needRelogin) return
    doneRelogin()
    logout()
    setAddModal({ open: false, type: '', rent: '' })
    setAccountModal(true)
    flash(t('errRelogin'))
  }, [needRelogin]) // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (chat && !account) {
      closeChat()
      setAccountModal(true)
      flash(t('chatLogin'))
    }
  }, [chat, account]) // eslint-disable-line react-hooks/exhaustive-deps

  // Телефоннинг «орқага» тугмаси бўлимдан бош саҳифага қайтаради.
  useEffect(() => {
    const onPop = () => setTab(window.history.state?.mishTab || 'home')
    window.addEventListener('popstate', onPop)
    return () => window.removeEventListener('popstate', onPop)
  }, [setTab])

  useEffect(() => {
    if (tab !== 'home' && window.history.state?.mishTab !== tab) {
      const next = { ...window.history.state, mishTab: tab }
      if (window.history.state?.mishTab) window.history.replaceState(next, '')
      else window.history.pushState(next, '')
    }
    window.scrollTo(0, 0)
  }, [tab])

  const goHome = () => {
    if (window.history.state?.mishTab) window.history.back()
    else setTab('home')
  }

  // type '' — фойдаланувчи эълон турини ўзи танлайди; кўрсатилмаса — жорий бўлим.
  const openAdd = (type) => {
    if (!account) {
      setAccountModal(true)
      flash(t('loginRequired'))
      return
    }
    let next = type ?? (tab === 'home' ? '' : tab)
    if (next === 'work' && workScope === 'employer') next = 'employer'
    setAddModal({ open: true, type: next, rent: houseRent === 'sale' ? 'sale' : 'monthly' })
  }
  const openReviews = (listing) => setReviewListing(listing)

  const closeAdd = (saved, savedType) => {
    setAddModal({ open: false, type: '', rent: '' })
    if (!saved) return
    flash(t('posted'))
    setTab(savedType === 'employer' ? 'work' : savedType)
  }

  return (
    <div className="app">
      <Header
        onHome={goHome}
        onOpenAccount={() => setAccountModal(true)}
        onOpenProfile={() => setProfileOpen(true)}
        onOpenMyListings={() => setMyListings(true)}
        onInstall={showInstall}
      />

      <main className="app-main">
        {tab === 'home' ? (
          <WelcomeHub onOpenAI={() => setAiOpen(true)} onAdd={openAdd} />
        ) : (
          <>
            <div className="section-bar">
              <button type="button" className="btn btn-ghost" onClick={goHome}>← {t('backHome')}</button>
              <button type="button" className="btn btn-primary" onClick={() => openAdd()}>+ {t('postHere')}</button>
            </div>
            {isGoods(tab)
              ? <CatalogSection key={tab} type={tab} onAdd={openAdd} onOpenReviews={openReviews} />
              : tab === 'house'
                ? <HouseSection onAdd={openAdd} onOpenReviews={openReviews} />
                : <WorkSection onAdd={openAdd} onOpenReviews={openReviews} />}
          </>
        )}
      </main>

      <AIHelper open={aiOpen} onClose={() => setAiOpen(false)} />
      <ChatModal />

      <AddListingModal open={addModal.open} initialType={addModal.type} initialRent={addModal.rent} onClose={closeAdd} />
      <ReviewsModal open={!!reviewListing} listing={reviewListing} onClose={() => setReviewListing(null)} />
      <AccountModal open={accountModal} onClose={() => setAccountModal(false)} />
      <ProfileModal
        open={!!account && !accountModal && !addModal.open && (profileOpen || promptProfile)}
        welcome={promptProfile && !profileOpen}
        onClose={(saved) => { setProfileOpen(false); closeProfilePrompt(); if (saved) flash(t('profileSaved')) }}
      />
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
