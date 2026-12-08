'use client'
import { useCallback, useEffect, useState } from 'react'
import { useStore } from '@/lib/store'
import { api } from '@/lib/api'
import { compressImage } from '@/lib/image'
import { VerifiedTick } from './Icon'

const ERRORS = { verify_not_ready: 'verNotReady', bad_input: 'verNeed', too_many: 'errTooMany', too_big: 'errImagesBig', network: 'errNetwork', auth: 'errRelogin' }

// «Дўконни бошқариш» ойнасидаги расмий тасдиқлаш бўлими.
// Таҳрирлаш формаси ичида тургани учун ўз <form>'и йўқ.
export default function ShopVerification() {
  const { t, account } = useStore()
  const [info, setInfo] = useState(null)
  const [open, setOpen] = useState(false)
  const [type, setType] = useState('yatt')
  const [stir, setStir] = useState('')
  const [document_, setDocument] = useState('')
  const [photo, setPhoto] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  const load = useCallback(async () => {
    const r = await api('/api/verification', { account })
    if (r.ok) setInfo(r)
    else setError(ERRORS[r.error] || 'shopLoadError')
  }, [account])

  useEffect(() => { load() }, [load])

  const pick = async (set, file) => {
    if (!file) return
    try {
      // Ҳужжатдаги ёзувлар ўқиладиган бўлсин.
      set(await compressImage(file, { maxSide: 1600, maxBytes: 350 * 1024 }))
      setError('')
    } catch {
      setError('photoError')
    }
  }

  const send = async () => {
    if (!photo || (type !== 'individual' && !document_)) { setError('verNeed'); return }
    if (stir && stir.length !== 9 && stir.length !== 14) { setError('verBadStir'); return }
    setBusy(true)
    setError('')
    const r = await api('/api/verification', { account, method: 'POST', body: { businessType: type, stir, document: document_, photo } })
    setBusy(false)
    if (r.ok) { setOpen(false); setDocument(''); setPhoto(''); load() }
    else setError(ERRORS[r.error] || 'adminActionFailed')
  }

  const linkTelegram = async () => {
    const r = await api('/api/telegram/link', { account, method: 'POST' })
    if (r.ok) window.location.assign(r.deepLink)
    else setError('adminActionFailed')
  }

  const status = info?.request?.status
  const canApply = info && !info.verified && status !== 'pending'

  const upload = (label, value, set) => (
    <label className="field">
      <span className="field-label">{label}</span>
      <input type="file" accept="image/*" onChange={(e) => pick(set, e.target.files?.[0])} />
      {value && <img loading="lazy" decoding="async" className="verify-preview" src={value} alt="" />}
    </label>
  )

  return (
    <div className="field verify-box">
      <strong>🛡️ {t('verTitle')}</strong>
      {info?.verified && <p className="verify-ok verify-sticker"><VerifiedTick size={26} /> {t('shopVerified')}</p>}
      {!info?.verified && status === 'pending' && <p className="field-note">⏳ {t('verPending')}</p>}
      {!info?.verified && status === 'rejected' && <p className="form-error">❌ {t('verRejected')}: {info.request.reason}</p>}

      {canApply && !open && <button type="button" className="btn btn-ghost sm" onClick={() => setOpen(true)}>{t('verApply')}</button>}

      {canApply && open && (
        <>
          <p className="field-note">{t('verPrivate')}</p>
          <label className="field">
            <span className="field-label">{t('verType')}</span>
            <select value={type} onChange={(e) => setType(e.target.value)}>
              {['yatt', 'mchj', 'individual'].map((k) => <option key={k} value={k}>{t('verType_' + k)}</option>)}
            </select>
          </label>
          <label className="field">
            <span className="field-label">{t('verStir')}</span>
            <input value={stir} onChange={(e) => setStir(e.target.value.replace(/\D/g, '').slice(0, 14))} inputMode="numeric" />
          </label>
          {upload(t('verDoc') + (type === 'individual' ? ` (${t('verOptional')})` : ' *'), document_, setDocument)}
          {upload(t('verPhoto') + ' *', photo, setPhoto)}
          <button type="button" className="btn btn-primary" onClick={send} disabled={busy}>📤 {t('verSend')}</button>
        </>
      )}

      {info && !info.verified && !info.telegramLinked && (
        <button type="button" className="btn btn-ghost sm" onClick={linkTelegram}>🔔 {t('verLinkTg')}</button>
      )}
      {error && <p className="form-error">{t(error)}</p>}
    </div>
  )
}
