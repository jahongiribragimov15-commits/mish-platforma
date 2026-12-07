'use client'
import { useState } from 'react'
import { createPortal } from 'react-dom'
import { useStore } from '@/lib/store'
import Icon from './Icon'

// Аккаунт ва барча маълумотларни ўчириш (тасдиқлаш ойнаси билан).
export default function DeleteAccount({ onDeleted }) {
  const { t, deleteAccount, showNotice } = useStore()
  const [open, setOpen] = useState(false)
  const [sure, setSure] = useState(false)
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState('')

  const run = async () => {
    if (!sure || busy) return
    setBusy(true)
    setMsg('')
    const r = await deleteAccount()
    setBusy(false)
    if (r.ok) { setOpen(false); showNotice(t('delDone'), 'shield'); onDeleted?.() }
    else setMsg(r.error === 'auth' ? 'errRelogin' : r.error === 'too_many' ? 'errTooMany' : 'delFailed')
  }

  return (
    <section className="profile-section danger-zone">
      <button type="button" className="btn btn-danger" onClick={() => { setOpen(true); setSure(false); setMsg('') }}><Icon name="trash" size={17} /> {t('delTitle')}</button>
      {open && createPortal(
        <div className="modal-overlay confirm-overlay" onClick={() => !busy && setOpen(false)}>
          <div className="modal modal-small sheet" role="alertdialog" aria-modal="true" onClick={(e) => e.stopPropagation()}>
            <div className="modal-head"><h2 className="ref-title"><Icon name="alert" size={20} className="ic-danger" /> {t('delConfirmTitle')}</h2></div>
            <div className="modal-body">
              <p>{t('delConfirmText')}</p>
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
              <div className="modal-actions">
                <button type="button" className="btn btn-ghost" onClick={() => setOpen(false)} disabled={busy}>{t('cancel')}</button>
                <button type="button" className="btn btn-danger" onClick={run} disabled={!sure || busy}>{busy ? '…' : t('delBtn')}</button>
              </div>
            </div>
          </div>
        </div>,
        document.body
      )}
    </section>
  )
}
