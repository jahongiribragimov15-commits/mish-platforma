'use client'
import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { useStore } from '@/lib/store'
import { api } from '@/lib/api'
import { TELEGRAM_BOT_NAME } from '@/lib/supabase'
import Icon, { BrandIcon } from './Icon'

// v18.2: телефон / Telegram / Instagram'ни тасдиқлаш — «✓ Tasdiqlangan» белгиси ва сохта эгаллашдан ҳимоя.

export function VerifyChip({ ok, onClick, disabled }) {
  const { t } = useStore()
  if (ok) {
    return (
      <span className="vchip ok" title={'✓ ' + t('verifiedTag')} aria-label={t('verifiedTag')}>
        <Icon name="check" size={12} strokeWidth={3} /><span className="vchip-text">{t('verifiedTag')}</span>
      </span>
    )
  }
  if (!onClick) return null
  return (
    <button type="button" className="vchip go" onClick={(e) => { e.preventDefault(); e.stopPropagation(); onClick() }} disabled={disabled}>
      <Icon name="shield" size={12} strokeWidth={2.4} /> {t('verifyBtn')}
    </button>
  )
}

function Sheet({ onClose, children }) {
  useEffect(() => {
    const onKey = (e) => { if (e.key === 'Escape') onClose() }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])
  if (typeof document === 'undefined') return null
  return createPortal(
    <div className="verify-overlay" onClick={onClose}>
      <div className="verify-sheet" role="dialog" aria-modal="true" onClick={(e) => e.stopPropagation()}>
        <span className="sheet-grip" aria-hidden="true" />
        {children}
      </div>
    </div>,
    document.body
  )
}

const ERR = {
  verify_not_ready: 'verifyNotReady', not_configured: 'errConfig', too_many: 'errTooMany',
  ig_bad: 'verifyIgBad', ig_not_found: 'verifyIgNotFound', ig_code_missing: 'verifyIgMissing', ig_unreachable: 'verifyIgPending',
}

// Telegram бот орқали: «Botni ochish» → «📱 Raqamni yuborish» → ✓ (саҳифа ўзи кузатиб туради).
export function TgVerifySheet({ link, before, onDone, onClose }) {
  const { t, refreshProfile } = useStore()
  const [done, setDone] = useState(false)
  const doneRef = useRef(false)
  const snap = (p) => JSON.stringify([p?.phone || '', p?.telegram || '', p?.verified?.phone, p?.verified?.telegram])
  const startRef = useRef(snap(before))

  useEffect(() => {
    let alive = true
    const started = Date.now()
    const check = async () => {
      if (!alive || doneRef.current || Date.now() - started > 15 * 60000) return
      const p = await refreshProfile()
      if (!alive || !p) return
      if (p.verified?.phone && snap(p) !== startRef.current) {
        doneRef.current = true
        setDone(true)
        onDone?.(p)
      }
    }
    const id = setInterval(check, 3000)
    const onShow = () => { if (document.visibilityState === 'visible') check() }
    document.addEventListener('visibilitychange', onShow)
    window.addEventListener('focus', onShow)
    return () => { alive = false; clearInterval(id); document.removeEventListener('visibilitychange', onShow); window.removeEventListener('focus', onShow) }
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <Sheet onClose={onClose}>
      <div className="verify-head">
        <span className="verify-ic tg"><BrandIcon name="telegram" size={40} /></span>
        <div>
          <h3>{t('verifyTgTitle')}</h3>
          <p>{t('verifyTgSub', { bot: TELEGRAM_BOT_NAME || 'mish_authbot' })}</p>
        </div>
      </div>
      {done ? (
        <p className="verify-done"><Icon name="check" size={22} strokeWidth={3} /> {t('verifyPhoneDone')}</p>
      ) : (
        <>
          <ol className="verify-steps">
            <li>{t('verifyTg1')}</li>
            <li>{t('verifyTg2')}</li>
            <li>{t('verifyTg3')}</li>
          </ol>
          <a className="btn btn-primary verify-go tg" href={link} target="_blank" rel="noopener noreferrer">
            <span aria-hidden="true">✈</span> {t('verifyOpenBot')}
          </a>
          <p className="verify-wait"><span className="spin" /> {t('verifyWaiting')}</p>
        </>
      )}
      <p className="verify-note">{t('verifyTgNote')}</p>
      <div className="modal-actions">
        <button type="button" className="btn btn-ghost" onClick={onClose}>{t(done ? 'close' : 'cancel')}</button>
      </div>
    </Sheet>
  )
}

// Instagram: Bio'га MIS-XXXX коди → «Tekshirish».
export function IgVerifySheet({ handle, onDone, onClose }) {
  const { t, account, refreshProfile } = useStore()
  const [code, setCode] = useState('')
  const [busy, setBusy] = useState(false)
  const [state, setState] = useState({ kind: '', text: '' }) // kind: '' | error | pending | done
  const [copied, setCopied] = useState(false)

  useEffect(() => {
    let alive = true
    api('/api/verify/instagram', { account, method: 'POST', body: { action: 'code', instagram: handle } }).then((r) => {
      if (!alive) return
      if (r.ok) setCode(r.code)
      else setState({ kind: 'error', text: t(ERR[r.error] || 'errProfileSave') })
    })
    return () => { alive = false }
  }, [handle]) // eslint-disable-line react-hooks/exhaustive-deps

  const copy = async () => {
    try { await navigator.clipboard.writeText(code); setCopied(true); setTimeout(() => setCopied(false), 1600) } catch {}
  }

  const check = async () => {
    setBusy(true)
    setState({ kind: '', text: '' })
    const r = await api('/api/verify/instagram', { account, method: 'POST', body: { action: 'check', instagram: handle } })
    setBusy(false)
    if (r.ok && r.verified) {
      setState({ kind: 'done', text: t('verifyIgDone') })
      const p = await refreshProfile()
      onDone?.(p)
    } else if (r.ok && r.pending) setState({ kind: 'pending', text: t('verifyIgPending') })
    else setState({ kind: r.error === 'ig_unreachable' ? 'pending' : 'error', text: t(ERR[r.error] || 'errProfileSave') })
  }

  const done = state.kind === 'done'
  return (
    <Sheet onClose={onClose}>
      <div className="verify-head">
        <span className="verify-ic ig"><BrandIcon name="instagram" size={40} /></span>
        <div>
          <h3>{t('verifyIgTitle')}</h3>
          <p>@{handle}</p>
        </div>
      </div>
      {!done && (
        <>
          <ol className="verify-steps">
            <li>{t('verifyIg1')}</li>
            <li>{t('verifyIg2')}</li>
            <li>{t('verifyIg3')}</li>
          </ol>
          <div className="verify-code">
            <code>{code || '…'}</code>
            <button type="button" className="btn btn-ghost sm" onClick={copy} disabled={!code}>
              <Icon name={copied ? 'check' : 'copy'} size={15} strokeWidth={2.2} /> {t(copied ? 'verifyCopied' : 'verifyCopy')}
            </button>
          </div>
          <a className="btn btn-ghost verify-go ig" href="https://www.instagram.com/accounts/edit/" target="_blank" rel="noopener noreferrer">
            <BrandIcon name="instagram" size={20} /> {t('verifyIgOpen')}
          </a>
        </>
      )}
      {state.text && <p className={'verify-msg ' + state.kind}>{done && <Icon name="check" size={20} strokeWidth={3} />} {state.text}</p>}
      <div className="modal-actions">
        <button type="button" className="btn btn-ghost" onClick={onClose}>{t(done ? 'close' : 'cancel')}</button>
        {!done && <button type="button" className="btn btn-primary" onClick={check} disabled={busy || !code}>{busy ? '…' : t('verifyCheck')}</button>}
      </div>
    </Sheet>
  )
}
