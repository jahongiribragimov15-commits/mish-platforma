'use client'
import { useEffect, useState } from 'react'
import { useStore } from '@/lib/store'
import { useAuthSync } from '@/lib/useAuthSync'
import { PWAProvider, usePWA } from './PWA'
import ErrorBoundary from './ErrorBoundary'
import Header from './Header'
import WorkSection from './WorkSection'
import ServiceSection from './ServiceSection'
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
import CallLayer from './CallLayer'
import { isGoods } from '@/lib/categories'
import SiteFooter from './SiteFooter'
import Notice from './Notice'
import BottomNav from './BottomNav'
import Icon from './Icon'

function Shell() {
  const {
    t, tab, setTab, account, login, logout, houseRent, workScope, hydrated,
    chat, openChat, closeChat, needRelogin, doneRelogin, promptProfile, closeProfilePrompt,
  } = useStore()
  const [wantSearch, setWantSearch] = useState(false)
  // v17: mish.uz/u/<username> → /?chat=@username: чат қидируви шу ном билан очилади.
  const [pendingChat, setPendingChat] = useState('')
  const { showInstall } = usePWA()
  const [addModal, setAddModal] = useState({ open: false, type: '', rent: '' })
  const [profileOpen, setProfileOpen] = useState(false)
  const [reviewListing, setReviewListing] = useState(null)
  const [accountModal, setAccountModal] = useState(false)
  const [myListings, setMyListings] = useState(false)
  const [toast, setToast] = useState(null)
  const [aiOpen, setAiOpen] = useState(false)

  const flash = (m, sticker = '') => {
    setToast({ text: m, sticker })
    setTimeout(() => setToast(null), sticker ? 3400 : 2800)
  }

  useAuthSync(login)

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

  // Пастки навигациядаги «Qidiruv»: бош саҳифадаги қидирув майдонига ўтади.
  const goSearch = () => {
    if (tab !== 'home') goHome()
    setWantSearch(true)
  }
  useEffect(() => {
    if (!wantSearch || tab !== 'home') return
    setWantSearch(false)
    const input = document.querySelector('.global-search input')
    if (!input) return
    input.scrollIntoView({ block: 'center', behavior: 'smooth' })
    input.focus({ preventScroll: true })
  }, [wantSearch, tab])

  // Бошқа саҳифалардаги навигациядан келганда: /?search=1 ёки /?post=1.
  useEffect(() => {
    if (!hydrated) return
    const q = new URLSearchParams(window.location.search)
    if (!q.has('search') && !q.has('post')) return
    window.history.replaceState(window.history.state, '', '/')
    if (q.has('search')) setWantSearch(true)
    else openAdd('')
  }, [hydrated]) // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (!hydrated) return
    const q = new URLSearchParams(window.location.search)
    // v1.2: админ панелидан — /?support=<uid>: шу фойдаланувчининг «🆘 Qo'llab-quvvatlash» ёзишмаси.
    const sup = (q.get('support') || '').trim()
    if (/^[A-Za-z0-9_-]{1,64}$/.test(sup)) {
      window.history.replaceState(window.history.state, '', '/')
      openChat({ listingId: 'support', peer: sup, title: "🆘 Qo'llab-quvvatlash", peerName: (q.get('name') || '').slice(0, 60), fromList: false })
      return
    }
    // v1.6: push билдиришномаси босилганда: /?thread=<чат>&peer=<суҳбатдош> ёки /?chats=1.
    const thread = q.get('thread') || ''
    const peer = q.get('peer') || ''
    if (/^[A-Za-z0-9_-]{1,64}$/.test(thread) && /^[A-Za-z0-9_-]{1,64}$/.test(peer)) {
      window.history.replaceState(window.history.state, '', '/')
      openChat({ listingId: thread, peer, title: '', peerName: '', fromList: true })
      return
    }
    if (q.has('chats')) {
      window.history.replaceState(window.history.state, '', '/')
      openChat({})
      return
    }
    const who = (q.get('chat') || '').trim().slice(0, 40)
    if (!who) return
    window.history.replaceState(window.history.state, '', '/')
    setPendingChat(who.startsWith('@') ? who : '@' + who)
  }, [hydrated])

  useEffect(() => {
    if (!pendingChat) return
    if (!account) { setAccountModal(true); return }
    openChat({ search: pendingChat })
    setPendingChat('')
  }, [pendingChat, account]) // eslint-disable-line react-hooks/exhaustive-deps

  const closeAdd = (saved, savedType) => {
    setAddModal({ open: false, type: '', rent: '' })
    if (!saved) return
    flash(t('posted'), 'posted')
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
          <WelcomeHub onOpenAI={setAiOpen} onNeedLogin={() => setAccountModal(true)} />
        ) : (
          <>
            <div className="section-bar slim">
              <button type="button" className="back-ic" onClick={goHome} aria-label={t('backHome')} title={t('backHome')}><Icon name="back" size={21} strokeWidth={2.3} /></button>
              <button type="button" className="pill-btn solid post-here" onClick={() => openAdd()}><Icon name="plus" size={17} strokeWidth={2.4} /> {t('postHere')}</button>
            </div>
            {isGoods(tab)
              ? <CatalogSection key={tab} type={tab} onAdd={openAdd} onOpenReviews={openReviews} />
              : tab === 'house'
                ? <HouseSection onAdd={openAdd} onOpenReviews={openReviews} />
                : tab === 'service'
                  ? <ServiceSection onAdd={openAdd} onOpenReviews={openReviews} />
                  : <WorkSection onAdd={openAdd} onOpenReviews={openReviews} />}
          </>
        )}
      </main>
      <SiteFooter />

      <BottomNav
        active={tab === 'home' ? 'home' : ''}
        onHome={() => { goHome(); window.scrollTo({ top: 0, behavior: 'smooth' }) }}
        onSearch={goSearch}
        onPost={() => openAdd()}
        onOpenAccount={() => setAccountModal(true)}
        onOpenProfile={() => setProfileOpen(true)}
        onOpenMyListings={() => setMyListings(true)}
      />

      <AIHelper open={aiOpen} onClose={() => setAiOpen(false)} />
      <ChatModal />
      {/* v1.2: WebRTC қўнғироқлар — кирувчи қўнғироқ илованинг исталган жойида кўринади. */}
      <CallLayer />

      <AddListingModal open={addModal.open} initialType={addModal.type} initialRent={addModal.rent} onClose={closeAdd} />
      <ReviewsModal open={!!reviewListing} listing={reviewListing} onClose={() => setReviewListing(null)} />
      <AccountModal open={accountModal} onClose={() => setAccountModal(false)} />
      <ProfileModal
        open={!!account && !accountModal && !addModal.open && (profileOpen || promptProfile)}
        welcome={promptProfile && !profileOpen}
        onOpenArchive={() => setMyListings('archive')}
        onClose={(saved) => { setProfileOpen(false); closeProfilePrompt(); if (saved) flash(t('profileSaved')) }}
      />
      <MyListingsModal open={myListings} onClose={() => setMyListings(false)} />

      {toast ? <Notice text={toast.text} sticker={toast.sticker} /> : <Notice />}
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
