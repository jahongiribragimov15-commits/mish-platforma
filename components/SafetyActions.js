'use client'
import { useState } from 'react'
import { createPortal } from 'react-dom'
import { useStore } from '@/lib/store'
import Icon from './Icon'

const REASONS = ['spam', 'fraud', 'offensive', 'prohibited', 'wrong', 'other']
const AI_REASONS = ['wrong', 'offensive', 'prohibited', 'other']

// Шикоят ёки блоклаш ойнаси (мобилда пастдан чиқадиган «sheet»).
//   mode: 'report' | 'block';  type: 'listing' | 'shop' | 'message' | 'user' | 'ai'
//   type 'ai' бўлса, context: { place: 'chat' | 'fill' | 'support', question, answer } — жавоб матни шикоятга қўшилади.
export function SafetySheet({ mode, type, id, context, ownerUid, ownerName, onClose, onBlocked, onReported }) {
  const { t, report, reportListing, blockPerson, myUid, showNotice } = useStore()
  const [reason, setReason] = useState('')
  const [details, setDetails] = useState('')
  const [alsoBlock, setAlsoBlock] = useState(false)
  const [busy, setBusy] = useState(false)
  const [done, setDone] = useState('')
  const [msg, setMsg] = useState('')
  const isAi = type === 'ai'
  const canBlock = !isAi && !!ownerUid && ownerUid !== myUid

  const block = () => {
    blockPerson(ownerUid, ownerName)
    showNotice(t('blockedDone'), 'block')
    onBlocked?.()
  }

  const sendReport = async () => {
    if (!reason || busy) return
    setBusy(true)
    setMsg('')
    const r = type === 'listing' ? await reportListing(id, reason, details) : await report(type, id, reason, details, context)
    setBusy(false)
    // Сервер ҳали созланмаган ёки тармоқ бўлмаса ҳам — шу қурилмада яшириш ишлайди.
    // AI жавобида бундай локал таъсир йўқ, шунинг учун хато очиқ айтилади.
    if (!r?.ok && (isAi || !['not_configured', 'network', 'self'].includes(r?.error))) {
      setMsg(r?.error === 'too_many' ? 'errTooMany' : r?.error === 'auth' ? 'errRelogin' : 'reportFailed')
      return
    }
    setDone('report')
    onReported?.()
  }

  // Карточка ичидаги transform/overflow ойнани кесмаслиги учун body'га чиқарилади.
  return createPortal(
    <div className="modal-overlay sheet-overlay" onClick={onClose}>
      <div className="modal modal-small sheet" role="dialog" aria-modal="true" onClick={(e) => e.stopPropagation()}>
        <div className="sheet-grip" aria-hidden="true" />
        <div className="modal-head">
          <h2 className="sheet-title"><span className={'sheet-ic ' + (mode === 'block' ? 'red' : 'amber')}><Icon name={mode === 'block' ? 'block' : 'flag'} size={18} /></span>{mode === 'block' ? t('blockTitle') : t('reportTitle')}</h2>
          <button type="button" className="modal-close" onClick={onClose} aria-label={t('close')}>×</button>
        </div>
        <div className="modal-body">
          {done ? (
            <div className="sticker-done">
              <span className="done-badge"><Icon name="shield" size={46} strokeWidth={1.6} /></span>
              <p><strong>{t('reportThanks')}</strong></p>
              <p className="modal-sub">{t(isAi ? 'aiReportThanksSub' : 'reportThanksSub')}</p>
              <button type="button" className="btn btn-primary" onClick={() => { onClose(); if (alsoBlock && canBlock) block() }}>{t('close')}</button>
            </div>
          ) : mode === 'block' ? (
            <>
              <p>{t('blockText').replace('{name}', ownerName || t('blockedUnknown'))}</p>
              <ul className="del-list">
                <li>{t('blockItem1')}</li>
                <li>{t('blockItem2')}</li>
                <li>{t('blockItem3')}</li>
              </ul>
              <div className="modal-actions">
                <button type="button" className="btn btn-ghost" onClick={onClose}>{t('cancel')}</button>
                <button type="button" className="btn btn-danger" onClick={() => { block(); onClose() }} disabled={!canBlock}><Icon name="block" size={17} /> {t('blockBtn')}</button>
              </div>
            </>
          ) : (
            <>
              <p className="modal-sub">{t(isAi ? 'aiReportSub' : 'reportSub')}</p>
              <div className="reason-list" role="radiogroup">
                {(isAi ? AI_REASONS : REASONS).map((r) => (
                  <button key={r} type="button" role="radio" aria-checked={reason === r} className={'reason' + (reason === r ? ' on' : '')} onClick={() => setReason(r)}>
                    {t(isAi && r === 'wrong' ? 'aiReasonWrong' : isAi && r === 'prohibited' ? 'aiReasonHarm' : 'reason_' + r)}
                  </button>
                ))}
              </div>
              <label className="field">
                <span className="field-label">{t('reportDetails')}</span>
                <textarea rows={2} maxLength={500} value={details} onChange={(e) => setDetails(e.target.value)} />
              </label>
              {canBlock && (
                <label className="check-row">
                  <input type="checkbox" checked={alsoBlock} onChange={(e) => setAlsoBlock(e.target.checked)} />
                  <span>{t('reportAlsoBlock')}</span>
                </label>
              )}
              {msg && <p className="form-error">{t(msg)}</p>}
              <div className="modal-actions">
                <button type="button" className="btn btn-ghost" onClick={onClose}>{t('cancel')}</button>
                <button type="button" className="btn btn-danger" onClick={sendReport} disabled={!reason || busy}>{busy ? '…' : <><Icon name="flag" size={17} /> {t('reportSend')}</>}</button>
              </div>
            </>
          )}
        </div>
      </div>
    </div>,
    document.body
  )
}

// «Шикоят» ва «Блоклаш» тугмалари (SVG иконкалар). variant: 'icons' (карточка), 'buttons' (дўкон), 'mini' (чат хабари).
export default function SafetyActions({ type, id, ownerUid, ownerName, variant = 'icons', onBlocked }) {
  const { t, myUid } = useStore()
  const [sheet, setSheet] = useState('')
  if (ownerUid && ownerUid === myUid) return null
  const cls = variant === 'icons' ? 'icon-btn safety' : variant === 'mini' ? 'mini-btn' : 'btn btn-ghost sm'
  return (
    <>
      <button type="button" className={cls} onClick={() => setSheet('report')} title={t('reportBtn')} aria-label={t('reportBtn')}>
        <Icon name="flag" size={variant === 'mini' ? 14 : 17} />{variant !== 'icons' && ' ' + t('reportBtn')}
      </button>
      {ownerUid && (
        <button type="button" className={cls} onClick={() => setSheet('block')} title={t('blockBtn')} aria-label={t('blockBtn')}>
          <Icon name="block" size={variant === 'mini' ? 14 : 17} />{variant !== 'icons' && ' ' + t('blockBtn')}
        </button>
      )}
      {sheet && (
        <SafetySheet mode={sheet} type={type} id={id} ownerUid={ownerUid} ownerName={ownerName} onClose={() => setSheet('')} onBlocked={onBlocked} />
      )}
    </>
  )
}
