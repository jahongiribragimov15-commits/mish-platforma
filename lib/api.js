'use client'
import { supabase } from './supabase'

// Сервер API чақируви: жорий аккаунтга мос шахсни тасдиқловчи сарлавҳалар билан.
export async function api(path, { account, method = 'GET', body, blob } = {}) {
  try {
    const headers = {}
    if (body !== undefined) headers['Content-Type'] = 'application/json'
    if (blob) headers['Content-Type'] = blob.type
    if (account?.session) headers['x-mish-session'] = account.session
    else if (account && supabase) {
      const token = (await supabase.auth.getSession()).data?.session?.access_token
      if (token) headers.Authorization = 'Bearer ' + token
    }
    if (account?.ownerProof) headers['x-mish-owner'] = account.ownerProof
    const res = await fetch(path, {
      method,
      headers,
      cache: 'no-store',
      body: blob || (body === undefined ? undefined : JSON.stringify(body)),
    })
    const j = await res.json().catch(() => null)
    return j ? { ...j, status: res.status } : { ok: false, error: res.status === 413 ? 'too_big' : 'network', status: res.status }
  } catch {
    return { ok: false, error: 'network', status: 0 }
  }
}

export const VOICE_ERRORS = { voice_not_ready: 'voiceNotReady', voice_failed: 'voiceFailed', voice_format: 'voiceUnsupported', voice_too_big: 'voiceFailed' }

// Ёзилган овозни юклаб, унинг манзилини қайтаради.
export async function uploadVoice(account, voice) {
  const r = await api('/api/voice', { account, method: 'POST', blob: voice.blob })
  return r.ok ? { ok: true, voiceUrl: r.url, voiceSeconds: voice.seconds } : r
}

export function uidOf(account) {
  if (!account) return ''
  if (account.uid) return account.uid
  return account.authId && !['phone', 'telegram'].includes(account.provider) ? 'sb_' + account.authId : ''
}
