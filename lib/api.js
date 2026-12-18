'use client'
import { supabase } from './supabase'
import { vaultToken } from './vault'
import { netOk, netFail } from './net'

// Админ панелга парол билан киргандан кейин сервер берган имзо (12 соат, фақат шу вкладкада).
export const ADMIN_KEY = 'mish_admin_ok'

export function adminToken() {
  try {
    const v = sessionStorage.getItem(ADMIN_KEY) || ''
    const [tag, exp] = v.split('.')
    return tag === 'adm' && Number(exp) > Date.now() ? v : ''
  } catch {
    return ''
  }
}

// Сервер API чақируви: жорий аккаунтга мос шахсни тасдиқловчи сарлавҳалар билан.
// timeout (мс) — жавоб келмаса, «network» хатоси қайтади.
export async function api(path, { account, method = 'GET', body, blob, timeout } = {}) {
  try {
    const headers = {}
    if (body !== undefined) headers['Content-Type'] = 'application/json'
    if (blob) headers['Content-Type'] = blob.type
    if (account?.session) headers['x-mish-session'] = account.session
    else if (account && supabase) {
      // Интернетсиз: сессияни янгилашга уринилмайди (у узоқ кутади).
      if (navigator.onLine === false) { netFail(); return { ok: false, error: 'network', status: 0 } }
      const { data, error } = await supabase.auth.getSession()
      const token = data?.session?.access_token
      if (!token && error?.name === 'AuthRetryableFetchError') { netFail(); return { ok: false, error: 'network', status: 0 } }
      if (token) headers.Authorization = 'Bearer ' + token
    }
    if (account?.ownerProof) headers['x-mish-owner'] = account.ownerProof
    // v18: «Shaxsiy seyf» PIN билан очилган бўлса — 15 дақиқалик белги.
    const vault = account ? vaultToken() : ''
    if (vault) headers['x-mish-vault'] = vault
    const admin = account ? adminToken() : ''
    if (admin) headers['x-mish-admin'] = admin
    const res = await fetch(path, {
      method,
      headers,
      cache: 'no-store',
      ...(timeout && AbortSignal.timeout ? { signal: AbortSignal.timeout(timeout) } : {}),
      body: blob || (body === undefined ? undefined : JSON.stringify(body)),
    })
    netOk()
    const j = await res.json().catch(() => null)
    return j ? { ...j, status: res.status } : { ok: false, error: res.status === 413 ? 'too_big' : 'network', status: res.status }
  } catch {
    netFail()
    return { ok: false, error: 'network', status: 0 }
  }
}

export const VOICE_ERRORS = { voice_not_ready: 'voiceNotReady', voice_failed: 'voiceFailed', voice_format: 'voiceUnsupported', voice_too_big: 'voiceFailed' }

// Ёзилган овозни юклаб, унинг манзилини қайтаради.
// v1.8.5: saved=true — seyf учун ёпиқ «vault»га (жавобда очиқ манзил эмас, «vault:...» белгиси).
export async function uploadVoice(account, voice, { saved = false } = {}) {
  const r = await api(saved ? '/api/voice?to=saved' : '/api/voice', { account, method: 'POST', blob: voice.blob, timeout: 60000 })
  return r.ok ? { ok: true, voiceUrl: r.url, voiceSeconds: voice.seconds } : r
}

export function uidOf(account) {
  if (!account) return ''
  if (account.uid) return account.uid
  return account.authId && !['phone', 'telegram'].includes(account.provider) ? 'sb_' + account.authId : ''
}
