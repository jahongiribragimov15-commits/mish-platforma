'use client'
import { createContext, useContext, useEffect, useMemo, useRef, useState, useCallback } from 'react'
import { SEED_REVIEWS, DEFAULT_PROFESSIONS } from './data'
import { makeT } from './i18n'
import { supabase, isSupabaseEnabled } from './supabase'
import { isOwnerAccount } from './owner'
import { api, uidOf } from './api'
import { fromRow, EXPIRE_DAYS } from './fromRow'
import { forgetAll, fillMemory } from './swr'
import { bindLocal, warmLocal, keepInbox } from './localdb'
import { seedContacts } from './contacts'
import { useOnline } from './net'
import { lockVault } from './vault'
import { bindOutbox } from './outbox'
import { syncPush, disablePush } from './push'

const KEY = 'mish_state_v3'
const REF_KEY = 'mish_ref'
export const THEME_KEY = 'mish_theme'
const DAY = 86400000
export { EXPIRE_DAYS }

const StoreContext = createContext(null)

const DEFAULTS = {
  lang: 'lat',       // стандарт — лотин; фойдаланувчи танлови сақланади
  tab: 'home',       // home | work | house | market | auto | build
  profile: null,     // «Профил созламалари» (кэш)
  profilePrompted: [], // профил тўлдириш таклиф қилинган uid'лар
  account: null,
  userReviews: {},
  stats: {},
  favorites: [],     // сақланган (севимли) эълонлар идлари
  customProfessions: [],
  reports: {},       // { [listingId]: [ { reason, at } ] }
  moderation: {},    // { [listingId]: { hidden, verified } }
  users: [],         // регистрация қилган фойдаланувчилар рўйхати
  verifiedUsers: [], // админ тасдиқлаган фойдаланувчи телефонлари
  blocked: [],       // блокланган телефон рақамлар (админ)
  blockedUids: [],   // шу фойдаланувчи блоклаган одамлар: [{ uid, name, at }]
  called: [],        // қўнғироқ ҳисобланган эълонлар (такрор санамаслик учун)
  myRegion: '',      // «Менга яқин» учун фойдаланувчи ҳудуди
  houseRent: '',     // Welcome Hub'дан Уй бўлимига ўтишдаги ижара тури (daily|monthly|sale|rent)
  workScope: 'all',  // Иш бўлими: all | worker | employer
  serviceKind: '',   // Servis бўлими: танланган хизмат тури ('' — барчаси)
}

// Кирган аккаунтни ҳолатга ёзиш (login ва cookie'дан тиклаш учун умумий).
function applyLogin(s, account) {
  const exists = s.users.some((u) => u.phone && u.phone === account.phone)
  const users = exists
    ? s.users.map((u) => (u.phone === account.phone ? { ...u, ...account, at: Date.now() } : u))
    : [...s.users, { ...account, at: Date.now() }]
  const same = s.profile && s.profile.uid === uidOf(account)
  return { ...s, account, users, profile: same ? s.profile : null }
}

export function StoreProvider({ children }) {
  const [state, setState] = useState(DEFAULTS)
  const [hydrated, setHydrated] = useState(false)
  // Эълонлар ўзгарганда рўйхатлар серверда қайта сўралади.
  const [dataVersion, setDataVersion] = useState(0)
  // Қиймат — охирги ўзгариш вақти (мс): рўйхатлар шу бўйича 90 сония CDN кешини четлаб ўтади.
  const refreshData = useCallback(() => setDataVersion((v) => Math.max(v + 1, Date.now())), [])
  const [chat, setChat] = useState(null)       // null | {} (рўйхат) | { listingId, peer, title, peerName }
  const [inbox, setInbox] = useState({ threads: [], unread: 0 })
  const [needRelogin, setNeedRelogin] = useState(false)
  const [promptProfile, setPromptProfile] = useState(false)
  // Умумий қисқа билдиришнома (стикер билан): { text, sticker, id }
  const [notice, setNotice] = useState(null)
  const showNotice = useCallback((text, sticker = '') => {
    const id = Date.now()
    setNotice({ text, sticker, id })
    setTimeout(() => setNotice((n) => (n && n.id === id ? null : n)), 3200)
  }, [])
  // Тун/кун режими: <head>'даги скрипт уни сайт чизилмасдан олдин қўяди (оқ "ялт" этмаслиги учун).
  const [theme, setThemeState] = useState('light')

  // Локал сақлашдан юклаш + Supabase (агар уланган бўлса) дан эълонларни олиш.
  useEffect(() => {
    let alive = true
    let uid = ''
    try {
      const raw = localStorage.getItem(KEY)
      if (raw) {
        const old = JSON.parse(raw)
        uid = uidOf(old.account)
        setState((s) => ({ ...s, ...old }))
      }
    } catch {}
    // Сайтга кирганда доим бош саҳифа (манифест ёрлиқлари ?tab=... бундан мустасно).
    let start = 'home'
    try {
      const q = new URLSearchParams(window.location.search).get('tab')
      if (['work', 'house', 'market', 'auto', 'build', 'service'].includes(q)) start = q
    } catch {}
    setState((s) => ({ ...s, tab: start, houseRent: '', workScope: 'all', serviceKind: '' }))
    // Таклиф ҳаволаси (?ref=...) рўйхатдан ўтгунча эслаб қолинади.
    try {
      const ref = new URLSearchParams(window.location.search).get('ref')
      if (/^[a-z0-9]{6,16}$/.test(ref || '')) localStorage.setItem(REF_KEY, ref)
    } catch {}
    // v1.7: телефонда сақланган рўйхат ва чатлар аввал хотирага олинади — биринчи экран дарҳол чиқади.
    const fill = (local) => {
      if (!alive || !local) return
      fillMemory(local.pages)
      seedContacts(uid, local.contacts)
      if (uid && local.inbox?.threads) setInbox((box) => (box.threads.length ? box : local.inbox))
    }
    warmLocal(uid, fill).then((local) => { fill(local); if (alive) setHydrated(true) })
    return () => { alive = false }
    // Муддати ўтган эълонларни тозалашни энди Тошкент серверидаги cron чақиради (ҳар очилишда эмас).
  }, [])

  // Фақат интерфейс созламалари сақланади. Эълонлар localStorage'га ёзилмайди —
  // улар фақат ҳақиқий Supabase базасидан юкланади.
  useEffect(() => {
    if (!hydrated) return
    try {
      // Эски версиядан қолган эълонлар кэши сақланмайди.
      const { userListings, ...persist } = state
      localStorage.setItem(KEY, JSON.stringify(persist))
    } catch {}
  }, [state, hydrated])

  // Танлов бўлмаса, телефон/компьютернинг тизим режимига эргашилади.
  useEffect(() => {
    const root = document.documentElement
    setThemeState(root.dataset.theme === 'dark' ? 'dark' : 'light')
    const mq = window.matchMedia?.('(prefers-color-scheme: dark)')
    if (!mq) return
    const follow = (e) => {
      let saved = null
      try { saved = localStorage.getItem(THEME_KEY) } catch {}
      if (saved === 'dark' || saved === 'light') return
      const next = e.matches ? 'dark' : 'light'
      root.dataset.theme = next
      setThemeState(next)
    }
    mq.addEventListener?.('change', follow)
    return () => mq.removeEventListener?.('change', follow)
  }, [])

  const setTheme = useCallback((next) => {
    const v = next === 'dark' ? 'dark' : 'light'
    document.documentElement.dataset.theme = v
    try { localStorage.setItem(THEME_KEY, v) } catch {}
    setThemeState(v)
  }, [])
  const toggleTheme = useCallback(() => setTheme(document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark'), [setTheme])

  const setLang = useCallback((lang) => setState((s) => ({ ...s, lang })), [])
  const setTab = useCallback((tab) => setState((s) => ({ ...s, tab })), [])
  const setMyRegion = useCallback((region) => setState((s) => ({ ...s, myRegion: region || '' })), [])
  const setHouseRent = useCallback((rent) => setState((s) => ({ ...s, houseRent: rent || '' })), [])
  const setWorkScope = useCallback((workScope) => setState((s) => ({ ...s, workScope })), [])
  const setServiceKind = useCallback((serviceKind) => setState((s) => ({ ...s, serviceKind: serviceKind || '' })), [])

  const accountRef = useRef(null)
  accountRef.current = state.account

  const login = useCallback((account) => {
    // Google сессияси ҳар очилишда шу ерга келади: аккаунт ўша бўлса, сақлангани қолади.
    if (uidOf(account) !== uidOf(accountRef.current)) forgetAll()
    // Telegram/телефон билан кирилса, эски Gmail сессияси аралашмаслиги керак.
    if (account.session && isSupabaseEnabled && supabase) supabase.auth.signOut({ scope: 'local' }).catch(() => {})
    setState((s) => applyLogin(s, account))
  }, [])

  // Илова очилганда: 30 кунлик HttpOnly cookie орқали аккаунтни тиклаш ва сессияни яна 30 кунга узайтириш.
  useEffect(() => {
    if (!hydrated) return
    const acc = state.account
    if (acc && !acc.session) return // Gmail сессиясини Supabase ўзи сақлайди
    let alive = true
    api('/api/auth/session', { account: acc }).then((r) => {
      if (!alive || !r.ok || !r.account) return
      setState((s) => {
        if (!s.account) return applyLogin(s, r.account)
        return uidOf(s.account) === r.uid ? { ...s, account: { ...s.account, session: r.session } } : s
      })
    })
    return () => { alive = false }
  }, [hydrated]) // eslint-disable-line react-hooks/exhaustive-deps

  const logout = useCallback(() => {
    forgetAll()
    bindLocal('')
    lockVault()
    // v1.6: бу қурилмага энди шу аккаунт хабарлари келмасин.
    disablePush(accountRef.current)
    if (isSupabaseEnabled && supabase) supabase.auth.signOut().catch(() => {})
    fetch('/api/auth/logout', { method: 'POST', keepalive: true }).catch(() => {})
    setState((s) => ({ ...s, account: null, profile: null }))
    setInbox({ threads: [], unread: 0 })
    setChat(null)
    setPromptProfile(false)
  }, [])

  // Эълон сервер орқали сақланади — барча кириш усуллари ва барча бўлимлар учун.
  const addListing = useCallback(async (listing) => {
    if (
      (listing.type === 'work' || listing.type === 'employer') &&
      listing.profession &&
      !DEFAULT_PROFESSIONS.includes(listing.profession)
    ) {
      setState((s) => (s.customProfessions.includes(listing.profession) ? s : { ...s, customProfessions: [...s.customProfessions, listing.profession] }))
    }
    const r = await api('/api/listings', { account: state.account, method: 'POST', body: { listing } })
    if (!r.ok || !r.listing) return { ok: false, error: r.error || 'db_error', code: r.code }
    refreshData()
    return { ok: true, id: r.listing.id }
  }, [state.account, refreshData])

  // Ўзгартириш сервер орқали; сервер калити ҳали созланмаган бўлса — тўғридан-тўғри Supabase.
  const mutateListing = useCallback(async (id, method, body, direct) => {
    const r = await api('/api/listings/' + encodeURIComponent(id), { account: state.account, method, body })
    if (!r.ok && r.error === 'not_configured' && isSupabaseEnabled && supabase) await direct().then(() => {}, () => {})
    refreshData()
    return r.ok
  }, [state.account, refreshData])

  const deleteListing = useCallback((id) => {
    setState((s) => {
      const moderation = { ...s.moderation }
      const reports = { ...s.reports }
      delete moderation[id]
      delete reports[id]
      return { ...s, moderation, reports }
    })
    return mutateListing(id, 'DELETE', undefined, () => supabase.from('listings').delete().eq('id', id))
  }, [mutateListing])

  const setModeration = useCallback((id, patch) => {
    setState((s) => ({
      ...s,
      moderation: { ...s.moderation, [id]: { ...(s.moderation[id] || {}), ...patch } },
    }))
    mutateListing(id, 'PATCH', patch, () => supabase.from('listings').update(patch).eq('id', id))
  }, [mutateListing])

  const setVerified = useCallback((id, v) => setModeration(id, { verified: v }), [setModeration])
  const setHidden = useCallback((id, v) => setModeration(id, { hidden: v }), [setModeration])

  // Фойдаланувчининг барча эълонларига бирданига таъсир қиладиган админ амали.
  const moderatePhone = useCallback(async (phone, patch) => {
    await api('/api/admin/verify-user', { account: state.account, method: 'POST', body: { phone, ...patch } })
    setState((s) => ({ ...s, moderation: {} }))
    refreshData()
  }, [state.account, refreshData])

  // Админ фойдаланувчига "Тасдиқланган профил ✓" белгисини беради/олади.
  const setUserVerified = useCallback((phone, v) => {
    if (!phone) return
    setState((s) => {
      const list = s.verifiedUsers || []
      const verifiedUsers = v ? [...new Set([...list, phone])] : list.filter((p) => p !== phone)
      return { ...s, verifiedUsers }
    })
    moderatePhone(phone, { verified: !!v })
  }, [moderatePhone])

  // Эълон муддатини яна 90 кунга узайтириш ёки архивдан қайта фаоллаштириш (фақат эгаси).
  const renewListing = useCallback((id) => {
    const expiresAt = Date.now() + EXPIRE_DAYS * DAY
    return mutateListing(id, 'PATCH', { renew: true }, () => supabase.from('listings').update({ expires_at: new Date(expiresAt).toISOString() }).eq('id', id))
  }, [mutateListing])

  // 🚩 Шикоят: эълон / дўкон / хабар / фойдаланувчи / AI жавоби (context) — сервер орқали админга.
  const report = useCallback((type, id, reason = 'other', details = '', context = undefined) =>
    api('/api/reports', { account: state.account, method: 'POST', body: { type, id, reason, details, context } }), [state.account])

  // Шу қурилмада 3 та шикоят босилса эълон шу заҳоти яширилади.
  const reportListing = useCallback((id, reason = 'other', details = '') => {
    setState((s) => {
      const list = s.reports[id] || []
      const next = { ...s.reports, [id]: [...list, { reason, at: Date.now() }] }
      let moderation = s.moderation
      if (next[id].length >= 3) {
        moderation = { ...s.moderation, [id]: { ...(s.moderation[id] || {}), hidden: true } }
      }
      return { ...s, reports: next, moderation }
    })
    return report('listing', id, reason, details)
  }, [report])

  // 🚫 Фойдаланувчини блоклаш: эълонлари ва хабарлари дарҳол яширилади (кирмаган бўлса — шу қурилмада).
  const blockPerson = useCallback((uid, name = '') => {
    if (!uid || uid === uidOf(state.account)) return
    setState((s) => ({ ...s, blockedUids: [...(s.blockedUids || []).filter((b) => b.uid !== uid), { uid, name: String(name || '').slice(0, 80), at: Date.now() }] }))
    setInbox((box) => {
      const threads = box.threads.filter((th) => th.peer !== uid)
      return { threads, unread: threads.reduce((n, th) => n + th.unread, 0) }
    })
    if (state.account) api('/api/blocks', { account: state.account, method: 'POST', body: { uid, name } })
  }, [state.account])

  const unblockPerson = useCallback((uid) => {
    setState((s) => ({ ...s, blockedUids: (s.blockedUids || []).filter((b) => b.uid !== uid) }))
    if (state.account) api('/api/blocks?uid=' + encodeURIComponent(uid), { account: state.account, method: 'DELETE' })
  }, [state.account])

  const blockedSet = useMemo(() => new Set((state.blockedUids || []).map((b) => b.uid)), [state.blockedUids])

  // 🗑️ Аккаунт ва барча маълумотларни ўчириш.
  const deleteAccount = useCallback(async () => {
    const r = await api('/api/account', { account: state.account, method: 'DELETE', body: { confirm: true } })
    if (!r.ok) return r
    lockVault()
    forgetAll()
    bindLocal('')
    if (isSupabaseEnabled && supabase) supabase.auth.signOut().catch(() => {})
    try {
      for (const k of Object.keys(localStorage)) if (k.startsWith('mish_') && k !== THEME_KEY) localStorage.removeItem(k)
    } catch {}
    setState((s) => ({ ...DEFAULTS, lang: s.lang, tab: 'home' }))
    setInbox({ threads: [], unread: 0 })
    setChat(null)
    setPromptProfile(false)
    return r
  }, [state.account])

  const blockUser = useCallback((phone) => {
    setState((s) => ({ ...s, blocked: [...new Set([...s.blocked, phone])] }))
    moderatePhone(phone, { hidden: true })
  }, [moderatePhone])

  const unblockUser = useCallback((phone) => {
    setState((s) => ({ ...s, blocked: s.blocked.filter((p) => p !== phone) }))
    moderatePhone(phone, { hidden: false })
  }, [moderatePhone])

  const addReview = useCallback((listingId, review) => {
    setState((s) => {
      const list = s.userReviews[listingId] || []
      return {
        ...s,
        userReviews: {
          ...s.userReviews,
          [listingId]: [...list, { ...review, id: 'r-' + Date.now() }],
        },
      }
    })
    if (isSupabaseEnabled && supabase) {
      supabase.from('reviews').insert({ listing_id: listingId, name: review.name, stars: review.stars, text: review.text }).then(() => {}).catch(() => {})
    }
  }, [])

  const incView = useCallback((id) => {
    setState((s) => {
      const cur = s.stats[id] || { views: 0, calls: 0 }
      return { ...s, stats: { ...s.stats, [id]: { ...cur, views: (cur.views || 0) + 1 } } }
    })
  }, [])

  // Қўнғироқ статистикаси: битта фойдаланувчи бир эълон учун фақат 1 марта ҳисобланади.
  const incCall = useCallback((id) => {
    setState((s) => {
      const called = s.called || []
      if (called.includes(id)) return s
      const cur = s.stats[id] || { views: 0, calls: 0 }
      return {
        ...s,
        called: [...called, id],
        stats: { ...s.stats, [id]: { ...cur, calls: (cur.calls || 0) + 1 } },
      }
    })
  }, [])

  // Севимлилар: сақлаш / олиб ташлаш.
  const toggleFavorite = useCallback((id) => {
    setState((s) => {
      const favs = s.favorites || []
      const favorites = favs.includes(id) ? favs.filter((x) => x !== id) : [...favs, id]
      return { ...s, favorites }
    })
  }, [])

  // Модерация маълумотларини эълонга қўшиб, кўринишга чиқарамиз.
  // Агар эгаси тасдиқланган фойдаланувчи бўлса — эълон ҳам тасдиқланган ҳисобланади.
  const decorate = useCallback(
    (l) => ({
      ...l,
      ...(state.moderation[l.id] || {}),
      verified: !!l.verified || (state.verifiedUsers || []).includes(l.phone),
      reportCount: (state.reports[l.id] || []).length,
      isSeed: false,
    }),
    [state.moderation, state.reports, state.verifiedUsers]
  )

  const professions = useMemo(
    () => [...new Set([...DEFAULT_PROFESSIONS, ...state.customProfessions])],
    [state.customProfessions]
  )

  const getReviews = useCallback(
    (id) => [...(SEED_REVIEWS[id] || []), ...(state.userReviews[id] || [])],
    [state.userReviews]
  )

  const getStats = useCallback(
    (id) => state.stats[id] || { views: 0, calls: 0 },
    [state.stats]
  )

  const getRating = useCallback(
    (id) => {
      const rs = [...(SEED_REVIEWS[id] || []), ...(state.userReviews[id] || [])]
      if (!rs.length) return { avg: 0, count: 0 }
      const avg = rs.reduce((a, r) => a + r.stars, 0) / rs.length
      return { avg: Math.round(avg * 10) / 10, count: rs.length }
    },
    [state.userReviews]
  )

  const t = useMemo(() => makeT(state.lang), [state.lang])

  // Платформа эгаси (админ) — фақат махсус аккаунтлар учун true.
  const isOwner = useMemo(() => isOwnerAccount(state.account), [state.account])

  const myUid = uidOf(state.account)
  const accountKey = state.account ? [state.account.provider, myUid, state.account.session ? 1 : 0].join('|') : ''

  // Кирган фойдаланувчининг профилини серверда текшириб юклаш.
  useEffect(() => {
    if (!hydrated || !state.account) return
    let alive = true
    const account = state.account
    ;(async () => {
      const r = await api('/api/me', { account })
      if (!alive) return
      if (r.ok) {
        const p = r.profile
        setState((s) => ({ ...s, profile: p ? { ...p, uid: r.uid } : s.profile }))
        if ((!p || !p.firstName || !p.phone) && !(state.profilePrompted || []).includes(r.uid)) setPromptProfile(true)
      } else if (r.status === 401) {
        const viaBot = ['telegram', 'phone', 'password'].includes(account.provider)
        const session = supabase ? (await supabase.auth.getSession()).data?.session : null
        if (alive && (viaBot || !session)) setNeedRelogin(true)
      }
    })()
    return () => { alive = false }
  }, [hydrated, accountKey]) // eslint-disable-line react-hooks/exhaustive-deps

  // v18.1: PWA/TWA орқа фонда кунлаб очиқ турса ҳам сессия тугаб қолмасин —
  // илова қайта кўринганда (6 соатда бир марта) HttpOnly cookie ва сессия яна 30 кунга узайтирилади.
  useEffect(() => {
    if (!hydrated || !state.account?.session) return
    // Эскирган сарлавҳа бўлса ҳам сервер шу аккаунтнинг cookie'си орқали тиклайди (getIdentity).
    const account = state.account
    let last = Date.now()
    let alive = true
    const onShow = () => {
      if (document.visibilityState !== 'visible' || Date.now() - last < 6 * 3600000) return
      last = Date.now()
      api('/api/auth/session', { account }).then((r) => {
        if (!alive || !r.ok || !r.session) return
        setState((s) => (s.account && uidOf(s.account) === r.uid ? { ...s, account: { ...s.account, session: r.session } } : s))
      })
    }
    document.addEventListener('visibilitychange', onShow)
    return () => { alive = false; document.removeEventListener('visibilitychange', onShow) }
  }, [hydrated, accountKey]) // eslint-disable-line react-hooks/exhaustive-deps

  // Блок рўйхати: сервердаги ва шу қурилмадаги бирлаштирилади.
  useEffect(() => {
    if (!hydrated || !state.account) return
    let alive = true
    const account = state.account
    api('/api/blocks', { account }).then((r) => {
      if (!alive || !r.ok) return
      setState((s) => {
        const local = s.blockedUids || []
        const server = r.blocked.map((b) => ({ uid: b.uid, name: b.name, at: Date.parse(b.at) || Date.now() }))
        const extra = local.filter((b) => !server.some((x) => x.uid === b.uid))
        if (extra.length) api('/api/blocks', { account, method: 'POST', body: { items: extra } })
        return { ...s, blockedUids: [...server, ...extra] }
      })
    })
    return () => { alive = false }
  }, [hydrated, accountKey]) // eslint-disable-line react-hooks/exhaustive-deps

  // Кирган заҳоти таклиф кодини серверга топширамиз (фақат янги аккаунт ҳисобланади).
  useEffect(() => {
    if (!hydrated || !state.account) return
    let code = ''
    try { code = localStorage.getItem(REF_KEY) || '' } catch {}
    if (!code) return
    api('/api/referral', { account: state.account, method: 'POST', body: { code } }).then((r) => {
      // Тармоқ ёки база хатосида кейинги киришда қайта уринамиз.
      if (r.ok) { try { localStorage.removeItem(REF_KEY) } catch {} }
    })
  }, [hydrated, accountKey]) // eslint-disable-line react-hooks/exhaustive-deps

  const saveProfile = useCallback(async (profile) => {
    const r = await api('/api/me', { account: state.account, method: 'PUT', body: profile })
    if (r.ok) setState((s) => ({ ...s, profile: { ...r.profile, uid: uidOf(s.account) } }))
    // Сервер калити созланмаган бўлса — шу қурилмада сақлаб турамиз.
    else if (r.error === 'not_configured') setState((s) => ({ ...s, profile: { ...profile, uid: uidOf(s.account) } }))
    return r
  }, [state.account])

  // v18.2: профилни сервердан қайта ўқиш (бот орқали тасдиқлангандан кейин ✓ ни кўриш учун).
  const refreshProfile = useCallback(async () => {
    const r = await api('/api/me', { account: state.account })
    if (!r.ok) return null
    const p = r.profile ? { ...r.profile, uid: r.uid } : null
    if (p) setState((s) => ({ ...s, profile: p }))
    return p
  }, [state.account])

  const closeProfilePrompt = useCallback(() => {
    setPromptProfile(false)
    setState((s) => {
      const uid = uidOf(s.account)
      return uid ? { ...s, profilePrompted: [...new Set([...(s.profilePrompted || []), uid])] } : s
    })
  }, [])

  // Чат: суҳбатлар рўйхати ва ўқилмаган хабарлар сони.
  const refreshInbox = useCallback(async () => {
    if (!state.account) return null
    const r = await api('/api/chat', { account: state.account })
    // Жавоб келгунча аккаунтдан чиқилган бўлиши мумкин.
    const uid = uidOf(state.account)
    if (r.ok && uid === uidOf(accountRef.current)) {
      const box = { threads: r.threads, unread: r.unread, saved: r.saved || null, vault: r.vault || null, flags: r.flags !== false }
      setInbox(box)
      keepInbox(uid, box)
    }
    return r
  }, [state.account])

  useEffect(() => {
    if (!hydrated || !myUid) return
    refreshInbox()
    const id = setInterval(() => { if (document.visibilityState === 'visible') refreshInbox() }, 20000)
    return () => clearInterval(id)
  }, [hydrated, accountKey]) // eslint-disable-line react-hooks/exhaustive-deps

  useOnline(() => { if (hydrated && myUid) refreshInbox() })

  const openChat = useCallback((target) => setChat(target || {}), [])
  const closeChat = useCallback(() => setChat(null), [])

  // v1.6: хабар навбати ва push обунаси жорий аккаунтга боғланади.
  useEffect(() => { if (hydrated) bindLocal(myUid) }, [hydrated, myUid])
  useEffect(() => { if (hydrated) bindOutbox(myUid, state.account) }, [hydrated, myUid, state.account])
  useEffect(() => { if (hydrated && myUid) syncPush(state.account, myUid, state.lang) }, [hydrated, accountKey, state.lang]) // eslint-disable-line react-hooks/exhaustive-deps

  // Service worker'дан: push келди (илова очиқ) ёки билдиришнома босилди.
  useEffect(() => {
    if (!hydrated || !('serviceWorker' in navigator)) return undefined
    const onMessage = ({ data }) => {
      if (data?.type !== 'mish-push' && data?.type !== 'mish-open') return
      window.dispatchEvent(new Event('mish-push'))
      refreshInbox()
      if (data.type === 'mish-open' && !data.call) setChat(data.open ? { listingId: String(data.open.listingId), peer: String(data.open.peer), title: '', peerName: '', fromList: true } : {})
    }
    navigator.serviceWorker.addEventListener('message', onMessage)
    return () => navigator.serviceWorker.removeEventListener('message', onMessage)
  }, [hydrated, refreshInbox])
  const askRelogin = useCallback(() => setNeedRelogin(true), [])
  const doneRelogin = useCallback(() => setNeedRelogin(false), [])

  const value = {
    myUid,
    notice,
    showNotice,
    saveProfile,
    refreshProfile,
    promptProfile,
    closeProfilePrompt,
    chat,
    openChat,
    closeChat,
    inbox,
    refreshInbox,
    needRelogin,
    askRelogin,
    doneRelogin,
    ...state,
    t,
    hydrated,
    isOwner,
    dataVersion,
    refreshData,
    decorate,
    professions,
    getReviews,
    getStats,
    getRating,
    setLang,
    theme,
    setTheme,
    toggleTheme,
    setTab,
    setMyRegion,
    setHouseRent,
    setWorkScope,
    setServiceKind,
    login,
    logout,
    addListing,
    deleteListing,
    setVerified,
    setHidden,
    setUserVerified,
    renewListing,
    reportListing,
    report,
    blockPerson,
    unblockPerson,
    blockedSet,
    deleteAccount,
    blockUser,
    unblockUser,
    addReview,
    incView,
    incCall,
    toggleFavorite,
    supabaseEnabled: isSupabaseEnabled,
  }

  return <StoreContext.Provider value={value}>{children}</StoreContext.Provider>
}

export function useStore() {
  const ctx = useContext(StoreContext)
  if (!ctx) throw new Error('useStore must be used within StoreProvider')
  return ctx
}
