'use client'
import { createPortal } from 'react-dom'
import { useStore } from '@/lib/store'
import Icon from './Icon'

// v18: «Haqiqatan ham …?» — «Ha» / «Yo'q» тасдиқлаш ойнаси (тасодифан босиб юборишдан ҳимоя).
export default function ConfirmDialog({ icon = 'alert', title, text, yes, no, danger = true, busy = false, disabled = false, onYes, onNo, children }) {
  const { t } = useStore()
  return createPortal(
    <div className="modal-overlay confirm-overlay" onClick={() => !busy && onNo?.()}>
      <div className="modal modal-small sheet confirm-box" role="alertdialog" aria-modal="true" aria-labelledby="confirm-title" onClick={(e) => e.stopPropagation()}>
        <span className={'confirm-ic' + (danger ? ' danger' : '')}><Icon name={icon} size={26} strokeWidth={2} /></span>
        <h2 id="confirm-title">{title}</h2>
        {text && <p className="confirm-text">{text}</p>}
        {children}
        <div className="confirm-actions">
          <button type="button" className="btn btn-ghost" onClick={onNo} disabled={busy} autoFocus>{no || t('confirmNo')}</button>
          <button type="button" className={'btn ' + (danger ? 'btn-danger' : 'btn-primary')} onClick={onYes} disabled={busy || disabled}>
            {busy ? <span className="spin light" /> : yes || t('confirmYes')}
          </button>
        </div>
      </div>
    </div>,
    document.body
  )
}
