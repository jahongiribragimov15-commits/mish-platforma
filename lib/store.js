'use client'
import { createContext, useContext, useEffect, useMemo, useState, useCallback } from 'react'
import { SEED_REVIEWS, DEFAULT_PROFESSIONS } from './data'
import { makeT } from './i18n'
import { supabase, isSupabaseEnabled } from './supabase'
import { isOwnerAccount } from './owner'

const KEY = 'mish_state_v3'
const DAY = 86400000
export const EXPIRE_DAYS = 30

const StoreContext = createContext(null)

const DEFAULTS = {
  lang: 'cyr',
  tab: 'work',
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
function fromRow(r) {
  const created = r.created_at ? new Date(r.created_at).getTime() : Date.now()
  return {
    id: r.id,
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
    images: r.images || [],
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

// v5 устунлари фақат тўлдирилган бўлса юборилади — эски эълон турлари SQL янгиланмаса ҳам ишлайверади.
function extraColumns(l) {
  const cols = {
    car_brand: l.carBrand,
    car_model: l.carModel,
    car_year: l.carYear,
    car_mileage: l.carMileage,
    car_fuel: l.carFuel,
    car_transmission: l.carTransmission,
    latitude: l.latitude,
    longitude: l.longitude,
  }
  return Object.fromEntries(Object.entries(cols).filter(([, v]) => v !== undefined && v !== null && v !== ''))
}

function toRow(l, authId) {
  return {
    ...extraColumns(l),
    id: l.id,
    type: l.type,
    urgent: !!l.urgent,
    name: l.name,
    phone: l.phone,
    telegram: l.telegram || null,
    profession: l.profession || null,
    region: l.region || null,
    district: l.district || null,
    rent_type: l.rentType || null,
    salary_unit: l.salaryUnit || null,
    rooms: l.rooms || 0,
    area: l.area || 0,
    floor: l.floor || null,
    price: l.price || 0,
    currency: l.currency || "so'm",
    unit: l.unit || null,
    description: l.desc || null,
    images: l.images || [],
    expires_at: l.expiresAt ? new Date(l.expiresAt).toISOString() : null,
    owner_auth_id: authId || null,
  }
}

export function StoreProvider({ children }) {
  const [state, setState] = useState(DEFAULTS)
  const [hydrated, setHydrated] = useState(false)

  // Локал сақлашдан юклаш + Supabase (агар уланган бўлса) дан эълонларни олиш.
  useEffect(() => {
    try {
      const raw = localStorage.getItem(KEY)
      if (raw) setState((s) => ({ ...s, ...JSON.parse(raw) }))
    } catch {}
    setHydrated(true)

    if (isSupabaseEnabled && supabase) {
      supabase
        .from('listings')
        .select('*')
        .order('created_at', { ascending: false })
        .then(({ data, error }) => {
          if (error || !data) return
          setState((s) => ({ ...s, userListings: data.map(fromRow) }))
        })
        .catch(() => {})
    }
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
    setState((s) => {
      const exists = s.users.some((u) => u.phone && u.phone === account.phone)
      const users = exists
        ? s.users.map((u) => (u.phone === account.phone ? { ...u, ...account, at: Date.now() } : u))
        : [...s.users, { ...account, at: Date.now() }]
      return { ...s, account, users }
    })
  }, [])

  const logout = useCallback(() => {
    if (isSupabaseEnabled && supabase) supabase.auth.signOut().catch(() => {})
    setState((s) => ({ ...s, account: null }))
  }, [])

  // Эълон фақат ҳақиқий Supabase базасига ёзилади. Локал сохта сақлаш йўқ.
  // Supabase уланмаган бўлса — эълон жойланмайди (null қайтади).
  const addListing = useCallback(async (listing) => {
    const id = 'u-' + Date.now()
    const now = Date.now()
    const full = { ...listing, id, createdAt: now, expiresAt: now + EXPIRE_DAYS * DAY, verified: false, hidden: false }

    if (
      (listing.type === 'work' || listing.type === 'employer') &&
      listing.profession &&
      !DEFAULT_PROFESSIONS.includes(listing.profession) &&
      !state.customProfessions.includes(listing.profession)
    ) {
      setState((s) => ({ ...s, customProfessions: [...s.customProfessions, listing.profession] }))
    }

    if (!isSupabaseEnabled || !supabase) return null

    const { data, error } = await supabase
      .from('listings')
      .insert(toRow(full, state.account?.authId))
      .select()
      .single()

    if (error || !data) return null
    setState((s) => ({ ...s, userListings: [fromRow(data), ...s.userListings] }))
    return id
  }, [state.account, state.customProfessions])

  const deleteListing = useCallback((id) => {
    setState((s) => {
      const moderation = { ...s.moderation }
      const reports = { ...s.reports }
      delete moderation[id]
      delete reports[id]
      return { ...s, userListings: s.userListings.filter((l) => l.id !== id), moderation, reports }
    })
    if (isSupabaseEnabled && supabase) supabase.from('listings').delete().eq('id', id).then(() => {}).catch(() => {})
  }, [])

  const setModeration = useCallback((id, patch) => {
    setState((s) => ({
      ...s,
      moderation: { ...s.moderation, [id]: { ...(s.moderation[id] || {}), ...patch } },
    }))
    if (isSupabaseEnabled && supabase) {
      const col = {}
      if (patch.verified !== undefined) col.verified = patch.verified
      if (patch.hidden !== undefined) col.hidden = patch.hidden
      if (Object.keys(col).length) supabase.from('listings').update(col).eq('id', id).then(() => {}).catch(() => {})
    }
  }, [])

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
    if (isSupabaseEnabled && supabase) {
      supabase.from('profiles').update({ is_verified: !!v }).eq('phone', phone).then(() => {}).catch(() => {})
    }
  }, [])

  // Эълон муддатини яна 30 кунга узайтириш (фақат эгаси).
  const renewListing = useCallback((id) => {
    const expiresAt = Date.now() + EXPIRE_DAYS * DAY
    setState((s) => ({
      ...s,
      userListings: s.userListings.map((l) => (l.id === id ? { ...l, expiresAt } : l)),
    }))
    if (isSupabaseEnabled && supabase) {
      supabase.from('listings').update({ expires_at: new Date(expiresAt).toISOString() }).eq('id', id).then(() => {}).catch(() => {})
    }
  }, [])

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
    setState((s) => ({
      ...s,
      blocked: [...new Set([...s.blocked, phone])],
      moderation: s.userListings
        .filter((l) => l.phone === phone)
        .reduce((acc, l) => ({ ...acc, [l.id]: { ...(acc[l.id] || {}), hidden: true } }), { ...s.moderation }),
    }))
  }, [])

  const unblockUser = useCallback((phone) => {
    setState((s) => ({ ...s, blocked: s.blocked.filter((p) => p !== phone) }))
  }, [])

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

  // Оммавий рўйхат: яширилмаган, блокланмаган ва муддати ўтмаган эълонлар.
  const listings = useMemo(
    () => state.userListings
      .map(decorate)
      .filter((l) => !l.hidden && !state.blocked.includes(l.phone) && l.expiresAt > Date.now()),
    [state.userListings, decorate, state.blocked]
  )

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

  const value = {
    ...state,
    t,
    hydrated,
    isOwner,
    listings,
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
