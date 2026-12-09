'use client'
// v17: @username — танлаш майдони, «Bo'sh / Band» текшируви ва нусхаланадиган чип.
import { useEffect, useState } from 'react'
import { useStore } from '@/lib/store'
import { api } from '@/lib/api'
import { cleanUsername, usernameProblem, usernameLink } from '@/lib/username'
import Icon from './Icon'

// Сақлашга тўсқинлик қиладиган ҳолатлар.
export const USERNAME_BLOCKING = ['taken', 'short', 'format', 'reserved']
export const USERNAME_ERRORS = {
  username_taken: 'usernameTakenMsg', username_short: 'usernameRules', username_format: 'usernameRules',
  username_reserved: 'usernameReserved', username_not_ready: 'usernameNotReady',
}

// '' | 'checking' | 'free' | 'mine' | 'taken' | 'short' | 'format' | 'reserved' | 'not_ready' | 'error'
export function useUsernameStatus(value, original, kind) {
  const { account } = useStore()
  const [remote, setRemote] = useState({ name: '', status: '' })
  const local = !value ? '' : value === original ? 'mine' : usernameProblem(value)

  useEffect(() => {
    if (!value || local) return undefined
    let alive = true
    const id = setTimeout(async () => {
      const r = await api(`/api/username?check=${encodeURIComponent(value)}&for=${kind}`, { account })
      if (!alive) return
      setRemote({ name: value, status: r.ok ? r.state : r.error === 'username_not_ready' ? 'not_ready' : 'error' })
    }, 400)
    return () => { alive = false; clearTimeout(id) }
  }, [value, local, kind]) // eslint-disable-line react-hooks/exhaustive-deps

  if (!value) return ''
  if (local) return local
  return remote.name === value ? remote.status : 'checking'
}

export function UsernameStatus({ status, value, hint }) {
  const { t } = useStore()
  const map = {
    checking: ['muted', '', t('usernameChecking')],
    free: ['ok', 'check', `@${value} — ${t('usernameFree')}`],
    mine: ['ok', 'check', `@${value} — ${t('usernameMine')}`],
    taken: ['bad', 'close', `@${value} — ${t('usernameTaken')}`],
    short: ['muted', 'info', t('usernameRules')],
    format: ['bad', 'info', t('usernameRules')],
    reserved: ['bad', 'close', t('usernameReserved')],
    not_ready: ['warn', 'alert', t('usernameNotReady')],
  }
  const [tone, icon, text] = map[status] || ['muted', '', hint]
  if (!text) return null
  return (
    <span className={'uname-status ' + tone} role="status" aria-live="polite">
      {status === 'checking' ? <span className="spin" /> : icon ? <Icon name={icon} size={14} strokeWidth={2.4} /> : null}
      <span>{text}</span>
    </span>
  )
}

// Дўкон муҳаррири учун тўлиқ майдон (сарлавҳа + @ + ҳолат).
export default function UsernameField({ kind, value, original, status, onChange }) {
  const { t } = useStore()
  return (
    <label className="field uname-field">
      <span className="field-label">{t('usernameLabel')}</span>
      <span className="uname-input">
        <b aria-hidden="true">@</b>
        <input
          value={value}
          onChange={(e) => onChange(cleanUsername(e.target.value))}
          placeholder="username"
          inputMode="text"
          autoCapitalize="none"
          autoCorrect="off"
          autoComplete="off"
          spellCheck={false}
          maxLength={32}
        />
      </span>
      <UsernameStatus status={status} value={value} hint={t(kind === 'shop' ? 'usernameShopHint' : 'usernameHint')} />
      {original && value === original && <span className="field-note">{usernameLink('mish.uz', original)}</span>}
    </label>
  )
}

// Профил ва дўкон саҳифасида: «@username» — босилганда ҳавола нусхаланади.
export function UsernameChip({ username, className = '' }) {
  const { t, showNotice } = useStore()
  if (!username) return null
  const copy = async (e) => {
    e.preventDefault()
    e.stopPropagation()
    const link = usernameLink(window.location.origin, username)
    try {
      await navigator.clipboard.writeText(link)
      showNotice(t('usernameCopied', { name: '@' + username }))
    } catch {
      showNotice('@' + username + ' · ' + link)
    }
  }
  return (
    <button type="button" className={'uname-chip ' + className} onClick={copy} title={t('usernameCopyHint')} aria-label={t('usernameCopyHint') + ': @' + username}>
      <span>@{username}</span>
      <Icon name="copy" size={14} strokeWidth={2} />
    </button>
  )
}
