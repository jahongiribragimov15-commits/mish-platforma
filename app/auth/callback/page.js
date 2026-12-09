'use client'
// v17: OAuth (Apple / Google) қайтадиган саҳифа.
// supabase-js (detectSessionInUrl) манзилдаги ?code ёки #access_token ни ўзи сессияга алмаштиради;
// бу саҳифа фақат натижани кутади ва бош саҳифага қайтаради. Хато бўлса — тушунарли хабар.
import { useEffect, useState } from 'react'
import Link from 'next/link'
import { supabase } from '@/lib/supabase'
import { useStore } from '@/lib/store'
import Logo from '@/components/Logo'

export default function AuthCallback() {
  const { t } = useStore()
  const [error, setError] = useState('')

  useEffect(() => {
    const url = new URL(window.location.href)
    const hash = new URLSearchParams(url.hash.slice(1))
    const raw = url.searchParams.get('error_description') || hash.get('error_description') || url.searchParams.get('error') || hash.get('error') || ''
    if (raw) {
      // Apple калитлари Supabase'га ҳали уланмаган ёки фойдаланувчи бекор қилган.
      setError(/provider|enabled|client|secret|invalid_client/i.test(raw) ? 'appleNotConfigured' : /cancel|denied/i.test(raw) ? 'authCancelled' : 'authError')
      return
    }
    if (!supabase) { setError('authError'); return }
    let alive = true
    supabase.auth.getSession().then(({ data }) => {
      if (!alive) return
      if (data?.session) window.location.replace('/')
      else setError('authError')
    }).catch(() => { if (alive) setError('authError') })
    return () => { alive = false }
  }, [])

  return (
    <main className="auth-callback">
      <Logo variant="wordmark" size={44} />
      {error ? (
        <>
          <p className="form-error">{t(error)}</p>
          <Link className="btn btn-primary" href="/">{t('backHome')}</Link>
        </>
      ) : (
        <p className="auth-callback-wait"><span className="spin" /> {t('authWaiting')}</p>
      )}
    </main>
  )
}
