'use client'
import { useEffect } from 'react'
import { supabase, isSupabaseEnabled } from './supabase'
import { normalizePhone } from './validation'
import { watchTelegramLogin } from './telegramLogin'

// Google/Gmail ва Telegram бот орқали киришни барча саҳифаларда ушлаш.
export function useAuthSync(login) {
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

  // Telegram бот орқали кириш: шу браузерда бошланган сессия тасдиқланса, автоматик киритилади.
  // Манзилдаги ?tg_session ўқилмайди — акс ҳолда Telegram ички браузери сессияни «ўғирлаб» қўярди.
  useEffect(() => watchTelegramLogin(login), [login])
}
