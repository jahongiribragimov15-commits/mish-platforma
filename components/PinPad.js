'use client'
import { useCallback, useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { useStore } from '@/lib/store'
import { api } from '@/lib/api'
import { setVault, lockVault } from '@/lib/vault'
import Icon from './Icon'
import VaultLogo from './VaultLogo'

// v18: замонавий 4 хонали PIN ойнаси («Shaxsiy seyf» ва яширин чатлар учун).
// mode: 'unlock' — очиш;  'set' — янги PIN;  'change' — алмаштириш;  'remove' — ўчириш.
// PIN фақат серверда (хэш ҳолида) текширилади; бу ерда ҳеч қаерга сақланмайди.

const LEN = 4
const ERRORS = {
  pin_wrong: 'pinWrong', pin_locked: 'pinLocked', too_many: 'pinLocked', pin_format: 'pinFormat',
  vault_not_ready: 'vaultNotReady', auth: 'errRelogin', not_configured: 'chatNotReady',
}
const STEPS = { unlock: ['current'], set: ['new', 'confirm'], change: ['current', 'new', 'confirm'], remove: ['current'] }
const KEYS = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '', '0', 'del']

export default function PinFlow({ mode = 'unlock', purpose = 'saved', onDone, onCancel }) {
  const { t, account } = useStore()
  const steps = STEPS[mode] || STEPS.unlock
  const [step, setStep] = useState(0)
  const [code, setCode] = useState('')
  const [kept, setKept] = useState({}) // { current, new }
  const [error, setError] = useState('')
  const [note, setNote] = useState('')
  const [busy, setBusy] = useState(false)
  const [shake, setShake] = useState(0)
  const [ok, setOk] = useState(false)
  const busyRef = useRef(false)
  const codeRef = useRef('')
  const kind = steps[step]
  // Терилган рақамлар: ref (дарҳол) ва state (кўриниш) бир хил бўлиши учун.
  const put = (v) => { codeRef.current = v; setCode(v) }

  const fail = (key, back = step) => {
    setError(key)
    setShake((n) => n + 1)
    put('')
    setStep(back)
    if (navigator.vibrate) navigator.vibrate([40, 40, 40])
  }

  const finish = (result) => {
    setOk(true)
    if (navigator.vibrate) navigator.vibrate(25)
    setTimeout(() => onDone?.(result), 260)
  }

  const submit = useCallback(async (value) => {
    if (busyRef.current) return
    setError('')
    setNote('')
    if (kind === 'current' && mode !== 'unlock') {
      setKept((k) => ({ ...k, current: value }))
      if (mode === 'remove') return send({ action: 'remove', current: value })
      setStep(step + 1)
      put('')
      return
    }
    if (kind === 'new') {
      setKept((k) => ({ ...k, new: value }))
      setStep(step + 1)
      put('')
      return
    }
    if (kind === 'confirm') {
      if (value !== kept.new) { fail('pinMismatch', steps.indexOf('new')); return }
      return send({ action: 'set', pin: value, ...(mode === 'change' ? { current: kept.current } : {}) })
    }
    return send({ action: 'unlock', pin: value })
  }, [kind, mode, step, kept]) // eslint-disable-line react-hooks/exhaustive-deps

  async function send(body) {
    busyRef.current = true
    setBusy(true)
    const r = await api('/api/vault', { account, method: 'POST', body })
    busyRef.current = false
    setBusy(false)
    if (!r.ok) {
      // Аввалги PIN нотўғри бўлса — бошидан (жорий PIN қадамидан).
      const back = r.error === 'pin_wrong' ? Math.max(0, steps.indexOf('current')) : step
      fail(ERRORS[r.error] || 'chatError', back)
      return
    }
    if (r.token) setVault(r.token, r.minutes)
    if (body.action === 'remove') lockVault()
    finish({ pin: body.action === 'remove' ? false : true, open: !!r.token || !!r.open })
  }

  const forgot = async () => {
    if (busyRef.current) return
    busyRef.current = true
    setBusy(true)
    const r = await api('/api/vault', { account, method: 'POST', body: { action: 'reset' } })
    busyRef.current = false
    setBusy(false)
    if (r.ok) { lockVault(); finish({ pin: false, reset: true }); return }
    if (r.error === 'pin_relogin') { setError(''); setNote(t('pinReloginHint', { n: r.minutes || 15 })); return }
    fail(ERRORS[r.error] || 'chatError')
  }

  const press = useCallback((k) => {
    if (busyRef.current || ok) return
    const c = codeRef.current
    if (k === 'del') { put(c.slice(0, -1)); return }
    if (!/^\d$/.test(k) || c.length >= LEN) return
    setError('')
    const next = c + k
    put(next)
    if (next.length === LEN) setTimeout(() => submit(next), 120)
  }, [submit, ok]) // eslint-disable-line react-hooks/exhaustive-deps

  // Компьютер клавиатураси: рақамлар, Backspace, Escape.
  useEffect(() => {
    const onKey = (e) => {
      if (/^\d$/.test(e.key)) { e.preventDefault(); press(e.key) }
      else if (e.key === 'Backspace') { e.preventDefault(); press('del') }
      else if (e.key === 'Escape') onCancel?.()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [press, onCancel])

  const title = {
    current: mode === 'unlock' ? (purpose === 'hidden' ? 'pinTitleHidden' : 'pinTitleUnlock') : 'pinTitleCurrent',
    new: 'pinTitleNew',
    confirm: 'pinTitleConfirm',
  }[kind]
  const sub = kind === 'new' ? 'pinSubNew' : kind === 'confirm' ? 'pinSubConfirm' : purpose === 'hidden' ? 'pinSubHidden' : 'pinSubUnlock'

  return createPortal(
    <div className={'pin-screen' + (ok ? ' done' : '')} role="dialog" aria-modal="true" aria-label={t(title)}>
      <button type="button" className="pin-close" onClick={onCancel} aria-label={t('close')}><Icon name="close" size={22} /></button>
      <div className="pin-top">
        <VaultLogo size={68} className="pin-logo" />
        <h2>{t(title)}</h2>
        <p>{t(sub)}</p>
        <div key={shake} className={'pin-dots' + (shake ? ' shake' : '') + (ok ? ' ok' : '')} aria-live="polite" aria-label={t('pinDigits', { n: code.length })}>
          {Array.from({ length: LEN }, (_, i) => <i key={i} className={i < code.length ? 'on' : ''} />)}
        </div>
        <p className={'pin-msg' + (error ? ' err' : '')} role={error ? 'alert' : undefined}>
          {busy ? <span className="spin light" /> : error ? t(error) : note || (steps.length > 1 ? t('pinStep', { a: step + 1, b: steps.length }) : '')}
        </p>
      </div>
      <div className="pin-keys">
        {KEYS.map((k, i) => (k === '' ? (
          <span key={i} />
        ) : (
          <button
            key={i}
            type="button"
            className={'pin-key' + (k === 'del' ? ' del' : '')}
            onClick={() => press(k)}
            disabled={busy}
            aria-label={k === 'del' ? t('pinDelete') : k}
          >
            {k === 'del' ? <Icon name="backspace" size={26} strokeWidth={1.7} /> : k}
          </button>
        )))}
      </div>
      <div className="pin-foot">
        {kind === 'current' && <button type="button" className="pin-link" onClick={forgot} disabled={busy}>{t('pinForgot')}</button>}
        <button type="button" className="pin-link muted" onClick={onCancel}>{t('cancel')}</button>
      </div>
    </div>,
    document.body
  )
}
