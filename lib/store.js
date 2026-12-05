'use client'
import { createContext, useContext, useEffect, useMemo, useState, useCallback } from 'react'
import { SEED_REVIEWS, DEFAULT_PROFESSIONS } from './data'
import { makeT } from './i18n'
import { supabase, isSupabaseEnabled } from './supabase'
import { isOwnerAccount } from './owner'
import { api, uidOf } from './api'

const KEY = 'mish_state_v3'
const DAY = 86400000
export const EXPIRE_DAYS = 30

const StoreContext = createContext(null)

const DEFAULTS = {
  lang: 'cyr',
  tab: 'home',       // home | work | house | market | auto | build
  profile: null,     // «Профил созламалари» (кэш)
  profilePrompted: [], // профил тўлдириш таклиф қилинган uid'лар
  account: null,
  userListings: [],
  userReviews: {},
  stats: {},
  favorites: [],     // сақланган (севимли) эълонлар идлари
  customProfessions: [],
  reports: {},       // { [listingId]: [ { reason, at } ] }
  moderation: {},    // { [listingId]: { hidden, verified } }
  users: [],         // регистрация қилган фойдаланувчилар рўйхати
  verifiedUsers: [], // админ тасдиқлаган фойдаланувчи телефонлари
  blocked: [],       // блокланган телефон рақамлар
  called: [],        // қўнғироқ ҳисобланган эълонлар (такрор санамаслик учун)
  myRegion: '',      // «Менга яқин» учун фойдаланувчи ҳудуди
  notify: false,     // янги эълонлар ҳақида хабарнома (Push / Telegram)
  houseRent: '',     // Welcome Hub'дан Уй бўлимига ўтишдаги ижара тури (daily|monthly|sale|rent)
  workScope: 'all',  // Иш бўлими: all | worker | employer
}

// Supabase жадвали (snake_case) → локал кўриниш (camelCase).
export function fromRow(r) {
  const created = r.created_at ? new Date(r.created_at).getTime() : Date.now()
  return {
    id: r.id,
    shopId: r.shop_id || '',
    type: r.type,
    urgent: !!r.urgent,
    verified: !!r.verified,
    hidden: !!r.hidden,
    name: r.name,
    phone: r.phone,
    telegram: r.telegram || '',
    profession: r.profession || '',
    region: r.region || '',
    district: r.district || '',
    rentType: r.rent_type || '',
    salaryUnit: r.salary_unit || 'daily',
    rooms: r.rooms || 0,
    area: r.area || 0,
    floor: r.floor || '',
    price: r.price || 0,
    currency: r.currency || "so'm",
    unit: r.unit || '',
    desc: r.description || '',
    images: (r.images || []).filter((x) => !String(x).includes('api.telegram.org')),
    ownerKey: r.owner_key || (r.owner_auth_id ? 'sb_' + r.owner_auth_id : ''),
    voiceUrl: r.voice_url || '',
    voiceSeconds: r.voice_seconds || 0,
    urgentExpiresAt: r.urgent_expires_at ? new Date(r.urgent_expires_at).getTime() : 0,
    // Авто савдо майдонлари
    carBrand: r.car_brand || '',
    carModel: r.car_model || '',
    carYear: r.car_year || '',
    carMileage: r.car_mileage ?? '',
    carFuel: r.car_fuel || '',
    carTransmission: r.car_transmission || '',
    // Харита координаталари
    latitude: r.latitude != null ? Number(r.latitude) : null,
    longitude: r.longitude != null ? Number(r.longitude) : null,
    createdAt: created,
    expiresAt: r.expires_at ? new Date(r.expires_at).getTime() : created + EXPIRE_DAYS * DAY,
    ownerAuthId: r.owner_auth_id || '',
  }
}

export function StoreProvider({ children }) {
  const [state, setState] = useState(DEFAULTS)
  const [hydrated, setHydrated] = useState(false)
  const [now, setNow] = useState(() => Date.now())
  const [chat, setChat] = useState(null)       // null | {} (рўйхат) | { listingId, peer, title, peerName }
  const [inbox, setInbox] = useState({ threads: [], unread: 0 })
  const [needRelogin, setNeedRelogin] = useState(false)
  const [listingsLoaded, setListingsLoaded] = useState(!isSupabaseEnabled)
  const [promptProfile, setPromptProfile] = useState(false)

  // Локал сақлашдан юклаш + Supabase (агар уланган бўлса) дан эълонларни олиш.
  useEffect(() => {
    try {
      const raw = localStorage.getItem(KEY)
      if (raw) setState((s) => ({ ...s, ...JSON.parse(raw) }))
    } catch {}
    // Сайтга кирганда доим бош саҳифа (манифест ёрлиқлари ?tab=... бундан мустасно).
    let start = 'home'
    try {
      const q = new URLSearchParams(window.location.search).get('tab')
      if (['work', 'house', 'market', 'auto', 'build'].includes(q)) start = q
    } catch {}
    setState((s) => ({ ...s, tab: start, houseRent: '', workScope: 'all' }))
    setHydrated(true)

    // Муддати ўтган шошилинч эълонларни серверда тозалаймиз.
    fetch('/api/listings/cleanup', { method: 'POST' }).catch(() => {})
    const tick = setInterval(() => setNow(Date.now()), 30000)

    if (isSupabaseEnabled && supabase) {
      supabase
        .from('listings')
        .select('*')
        .order('created_at', { ascending: false })
        .then(({ data, error }) => {
          setListingsLoaded(true)
          if (error || !data) return
          setState((s) => ({ ...s, userListings: data.map(fromRow) }))
        })
        .catch(() => {})
    }
    return () => clearInterval(tick)
  }, [])

  // Фақат интерфейс созламалари сақланади. Эълонлар localStorage'га ёзилмайди —
  // улар фақат ҳақиқий Supabase базасидан юкланади.
  useEffect(() => {
    if (!hydrated) return
    try {
      const { userListings, ...persist } = state
      localStorage.setItem(KEY, JSON.stringify(persist))
    } catch {}
  }, [state, hydrated])

  const setLang = useCallback((lang) => setState((s) => ({ ...s, lang })), [])
  const setTab = useCallback((tab) => setState((s) => ({ ...s, tab })), [])
  const setMyRegion = useCallback((region) => setState((s) => ({ ...s, myRegion: region || '' })), [])
  const setHouseRent = useCallback((rent) => setState((s) => ({ ...s, houseRent: rent || '' })), [])
  const setWorkScope = useCallback((workScope) => setState((s) => ({ ...s, workScope })), [])
  const setNotify = useCallback((notify) => setState((s) => ({ ...s, notify: !!notify })), [])

  const login = useCallback((account) => {
    // Telegram/телефон билан кирилса, эски Gmail сессияси аралашмаслиги керак.
    if (account.session && isSupabaseEnabled && supabase) supabase.auth.signOut({ scope: 'local' }).catch(() => {})
    setState((s) => {
      const exists = s.users.some((u) => u.phone && u.phone === account.phone)
      const users = exists
        ? s.users.map((u) => (u.phone === account.phone ? { ...u, ...account, at: Date.now() } : u))
        : [...s.users, { ...account, at: Date.now() }]
      const same = s.profile && s.profile.uid === uidOf(account)
      return { ...s, account, users, profile: same ? s.profile : null }
    })
  }, [])

  const logout = useCallback(() => {
    if (isSupabaseEnabled && supabase) supabase.auth.signOut().catch(() => {})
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
    setState((s) => ({ ...s, userListings: [fromRow(r.listing), ...s.userListings] }))
    return { ok: true, id: r.listing.id }
  }, [state.account])

  // Ўзгартириш сервер орқали; сервер калити ҳали созланмаган бўлса — тўғридан-тўғри Supabase.
  const mutateListing = useCallback(async (id, method, body, direct) => {
    const r = await api('/api/listings/' + encodeURIComponent(id), { account: state.account, method, body })
    if (!r.ok && r.error === 'not_configured' && isSupabaseEnabled && supabase) await direct().then(() => {}, () => {})
    return r.ok
  }, [state.account])

  const deleteListing = useCallback((id) => {
    let removed
    setState((s) => {
      removed = s.userListings.find((l) => l.id === id)
      const moderation = { ...s.moderation }
      const reports = { ...s.reports }
      delete moderation[id]
      delete reports[id]
      return { ...s, userListings: s.userListings.filter((l) => l.id !== id), moderation, reports }
    })
    mutateListing(id, 'DELETE', undefined, () => supabase.from('listings').delete().eq('id', id)).then((ok) => {
      if (ok || !removed || !isSupabaseEnabled) return
      supabase.from('listings').select('id').eq('id', id).then(({ data }) => {
        if (data?.length) setState((s) => (s.userListings.some((l) => l.id === id) ? s : { ...s, userListings: [removed, ...s.userListings] }))
      })
    })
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

  // Админ фойдаланувчига "Тасдиқланган профил ✓" белгисини беради/олади.
  const setUserVerified = useCallback((phone, v) => {
    if (!phone) return
    setState((s) => {
      const list = s.verifiedUsers || []
      const verifiedUsers = v ? [...new Set([...list, phone])] : list.filter((p) => p !== phone)
      return { ...s, verifiedUsers }
    })
    api('/api/admin/verify-user', { account: state.account, method: 'POST', body: { phone, verified: !!v } })
    state.userListings.filter((l) => l.phone === phone).forEach((l) => setModeration(l.id, { verified: !!v }))
  }, [state.account, state.userListings, setModeration])

  // Эълон муддатини яна 30 кунга узайтириш (фақат эгаси).
  const renewListing = useCallback((id) => {
    const expiresAt = Date.now() + EXPIRE_DAYS * DAY
    setState((s) => ({
      ...s,
      userListings: s.userListings.map((l) => (l.id === id ? { ...l, expiresAt } : l)),
    }))
    mutateListing(id, 'PATCH', { renew: true }, () => supabase.from('listings').update({ expires_at: new Date(expiresAt).toISOString() }).eq('id', id))
  }, [mutateListing])

  // ⚠️ Шикоят қилиш — 3 та шикоят тушса эълон автоматик яширилади.
  const reportListing = useCallback((id, reason = 'shikoyat') => {
    setState((s) => {
      const list = s.reports[id] || []
      const next = { ...s.reports, [id]: [...list, { reason, at: Date.now() }] }
      let moderation = s.moderation
      if (next[id].length >= 3) {
        moderation = { ...s.moderation, [id]: { ...(s.moderation[id] || {}), hidden: true } }
      }
      return { ...s, reports: next, moderation }
    })
    if (isSupabaseEnabled && supabase) {
      supabase.from('reports').insert({ listing_id: id, reason }).then(() => {}).catch(() => {})
    }
  }, [])

  const blockUser = useCallback((phone) => {
    setState((s) => ({ ...s, blocked: [...new Set([...s.blocked, phone])] }))
    state.userListings.filter((l) => l.phone === phone).forEach((l) => setModeration(l.id, { hidden: true }))
  }, [state.userListings, setModeration])

  const unblockUser = useCallback((phone) => {
    setState((s) => ({ ...s, blocked: s.blocked.filter((p) => p !== phone) }))
    state.userListings.filter((l) => l.phone === phone).forEach((l) => setModeration(l.id, { hidden: false }))
  }, [state.userListings, setModeration])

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

  // Яширилмаган, блокланмаган ва муддати ўтмаган барча эълонлар (дўкон товарлари билан).
  const visibleListings = useMemo(
    () => state.userListings
      .map(decorate)
      .filter((l) => !l.hidden && !state.blocked.includes(l.phone) && l.expiresAt > now && !(l.urgentExpiresAt && l.urgentExpiresAt <= now)),
    [state.userListings, decorate, state.blocked, now]
  )

  // Оддий бўлимлар: дўкон товарлари аралашмайди.
  const listings = useMemo(() => visibleListings.filter((l) => !l.shopId), [visibleListings])

  // Админ учун тўлиқ рўйхат (яширилганлар ҳам).
  const allListings = useMemo(() => state.userListings.map(decorate), [state.userListings, decorate])

  const professions = useMemo(() => {
    const set = new Set(DEFAULT_PROFESSIONS)
    state.customProfessions.forEach((p) => set.add(p))
    // Маркет/қурилиш эълонларида profession устуни буюм номини сақлайди — касбларга қўшилмайди.
    state.userListings.forEach((l) => { if (l.profession && (l.type === 'work' || l.type === 'employer')) set.add(l.profession) })
    return Array.from(set)
  }, [state.customProfessions, state.userListings])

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
        const viaBot = ['telegram', 'phone'].includes(account.provider)
        const session = supabase ? (await supabase.auth.getSession()).data?.session : null
        if (alive && (viaBot || !session)) setNeedRelogin(true)
      }
    })()
    return () => { alive = false }
  }, [hydrated, accountKey]) // eslint-disable-line react-hooks/exhaustive-deps

  const saveProfile = useCallback(async (profile) => {
    const r = await api('/api/me', { account: state.account, method: 'PUT', body: profile })
    if (r.ok) setState((s) => ({ ...s, profile: { ...r.profile, uid: uidOf(s.account) } }))
    // Сервер калити созланмаган бўлса — шу қурилмада сақлаб турамиз.
    else if (r.error === 'not_configured') setState((s) => ({ ...s, profile: { ...profile, uid: uidOf(s.account) } }))
    return r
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
    if (r.ok) setInbox({ threads: r.threads, unread: r.unread })
    return r
  }, [state.account])

  useEffect(() => {
    if (!hydrated || !myUid) return
    refreshInbox()
    const id = setInterval(() => { if (document.visibilityState === 'visible') refreshInbox() }, 20000)
    return () => clearInterval(id)
  }, [hydrated, accountKey]) // eslint-disable-line react-hooks/exhaustive-deps

  const openChat = useCallback((target) => setChat(target || {}), [])
  const closeChat = useCallback(() => setChat(null), [])
  const askRelogin = useCallback(() => setNeedRelogin(true), [])
  const doneRelogin = useCallback(() => setNeedRelogin(false), [])

  const value = {
    myUid,
    saveProfile,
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
    listings,
    visibleListings,
    listingsLoaded,
    allListings,
    professions,
    getReviews,
    getStats,
    getRating,
    setLang,
    setTab,
    setMyRegion,
    setHouseRent,
    setWorkScope,
    setNotify,
    login,
    logout,
    addListing,
    deleteListing,
    setVerified,
    setHidden,
    setUserVerified,
    renewListing,
    reportListing,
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
