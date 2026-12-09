'use client'
import { useCallback, useEffect, useState } from 'react'
import { useStore } from '@/lib/store'
import { api } from '@/lib/api'
import Icon from './Icon'

// v19: VerifyWay (телефон OTP) ҳисобидаги баланс — админ панелда жонли.
export default function AdminVerifyWay() {
  const { t, account } = useStore()
  const [state, setState] = useState({ loading: true })

  const load = useCallback(async () => {
    setState((s) => ({ ...s, loading: true }))
    const r = await api('/api/admin/verifyway', { account })
    setState({ loading: false, ...r })
  }, [account])

  useEffect(() => { load() }, [load])

  const money = (n, cur) => {
    try { return new Intl.NumberFormat('en-US', { style: 'currency', currency: cur }).format(n) } catch { return n.toFixed(2) + ' ' + cur }
  }
  const low = state.ok && state.configured && state.amount < 1

  return (
    <div className={'admin-vw' + (low ? ' low' : '')}>
      <span className="admin-vw-ic"><Icon name="shield" size={20} strokeWidth={2} /></span>
      <div className="admin-vw-main">
        <small>{t('vwTitle')}</small>
        {state.loading && !state.ok ? <b>…</b>
          : state.ok && state.configured ? <b>{money(state.amount, state.currency)}</b>
          : state.ok ? <b className="muted">{t('vwNotConfigured')}</b>
          : <b className="muted">{t('vwError')}</b>}
        {low && <em>{t('vwLow')}</em>}
      </div>
      <button type="button" className="btn btn-ghost sm" onClick={load} disabled={state.loading}>{t('vwRefresh')}</button>
    </div>
  )
}
