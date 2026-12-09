'use client'
import { useState } from 'react'
import { useStore } from '@/lib/store'
import Icon from './Icon'
import ConfirmDialog from './ConfirmDialog'

// v18: «Profil sozlamalari» энг пастида — аккаунтдан чиқиш ва аккаунтни ўчириш.
// Иккаласи ҳам «Haqiqatan ham …?» — «Ha» / «Yo'q» тасдиқлаш ойнаси билан (тасодифан босиб юборишдан ҳимоя).
export default function DeleteAccount({ onDeleted, onLoggedOut }) {
  const { t, deleteAccount, logout, showNotice } = useStore()
  const [ask, setAsk] = useState('') // '' | 'logout' | 'delete'
  const [sure, setSure] = useState(false)
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState('')

  const run = async () => {
    if (!sure || busy) return
    setBusy(true)
    setMsg('')
    const r = await deleteAccount()
    setBusy(false)
    if (r.ok) { setAsk(''); showNotice(t('delDone'), 'shield'); onDeleted?.() }
    else setMsg(r.error === 'auth' ? 'errRelogin' : r.error === 'too_many' ? 'errTooMany' : 'delFailed')
  }

  const leave = () => {
    setAsk('')
    onLoggedOut?.()
    logout()
    showNotice(t('logoutDone'))
  }

  return (
    <section className="profile-section danger-zone account-exit">
      <h3 className="ios-h">{t('accountZone')}</h3>
      <button type="button" className="btn btn-ghost exit-btn" onClick={() => setAsk('logout')}><Icon name="logout" size={17} /> {t('logoutAccount')}</button>
      <button type="button" className="btn btn-danger" onClick={() => { setAsk('delete'); setSure(false); setMsg('') }}><Icon name="trash" size={17} /> {t('delTitle')}</button>

      {ask === 'logout' && (
        <ConfirmDialog
          icon="logout"
          title={t('logoutAsk')}
          text={t('logoutAskText')}
          yes={t('confirmYesLogout')}
          onYes={leave}
          onNo={() => setAsk('')}
        />
      )}

      {ask === 'delete' && (
        <ConfirmDialog
          icon="alert"
          title={t('delAsk')}
          text={t('delConfirmText')}
          yes={t('confirmYesDelete')}
          busy={busy}
          disabled={!sure}
          onYes={run}
          onNo={() => setAsk('')}
        >
          <ul className="del-list">
            <li>{t('delItem1')}</li>
            <li>{t('delItem2')}</li>
            <li>{t('delItem3')}</li>
            <li>{t('delItem4')}</li>
          </ul>
          <label className="check-row">
            <input type="checkbox" checked={sure} onChange={(e) => setSure(e.target.checked)} />
            <span>{t('delSure')}</span>
          </label>
          {msg && <p className="form-error">{t(msg)}</p>}
        </ConfirmDialog>
      )}
    </section>
  )
}
