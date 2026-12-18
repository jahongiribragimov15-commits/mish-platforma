'use client'
// Файлни имзоланган манзил орқали тўғридан-тўғри Supabase Storage'га юклаш (жараён фоизи билан).
import { api } from './api'
import { CHAT_TYPES, STORY_TYPES, normalizeType } from './fileTypes'

export const MAX_FILE_BYTES = 25 * 1024 * 1024
export const MAX_VIDEO_BYTES = 50 * 1024 * 1024
export const limitFor = (type) => (String(type || '').startsWith('video/') ? MAX_VIDEO_BYTES : MAX_FILE_BYTES)

export const UPLOAD_ERRORS = {
  too_big: 'fileTooBig', not_configured: 'mediaNotReady', media_not_ready: 'mediaNotReady', bad_format: 'fileNotAllowed', build_failed: 'mediaBadFormat',
  no_shop: 'storyOnlyShops', too_many: 'errTooMany', auth: 'errRelogin', network: 'errNetwork', upload_failed: 'uploadFailed',
}

function put(url, blob, contentType, onProgress, signal) {
  return new Promise((resolve) => {
    const xhr = new XMLHttpRequest()
    xhr.open('PUT', url)
    xhr.setRequestHeader('Content-Type', contentType)
    xhr.setRequestHeader('x-upsert', 'false')
    xhr.setRequestHeader('cache-control', 'max-age=31536000')
    const anon = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
    if (anon) xhr.setRequestHeader('apikey', anon)
    // 45 сония ҳеч нарса силжимаса — уланиш осилган, қайта уринилади.
    let idle = 0
    const alive = () => { clearTimeout(idle); idle = setTimeout(() => xhr.abort(), 45000) }
    const done = (ok) => { clearTimeout(idle); resolve(ok) }
    xhr.upload.onprogress = (e) => { alive(); if (e.lengthComputable) onProgress?.(e.loaded / e.total) }
    xhr.onload = () => done(xhr.status >= 200 && xhr.status < 300)
    xhr.onerror = () => done(false)
    xhr.onabort = () => done(false)
    alive()
    signal?.addEventListener('abort', () => xhr.abort(), { once: true })
    xhr.send(blob)
  })
}

// purpose: 'chat' | 'saved' | 'story' | 'official'. Қайтаради: { ok, url } ёки { ok:false, error }.
// 'saved' учун url — очиқ манзил эмас, «vault:...» белгиси (сервер кейин вақтинчалик ҳавола беради).
export async function uploadFile(account, blob, { purpose = 'chat', name = '', onProgress, signal } = {}) {
  if (!blob) return { ok: false, error: 'bad_input' }
  if (blob.size > limitFor(blob.type)) return { ok: false, error: 'too_big' }
  // v1.8.3: рухсат этилмаган турни серверга юбормасдан рад этамиз (асл текширув — серверда, файл ичи бўйича).
  const type = normalizeType(blob.type, name || blob.name)
  if (!(purpose === 'chat' || purpose === 'saved' ? CHAT_TYPES : STORY_TYPES)[type]) return { ok: false, error: 'bad_format' }
  const r = await api('/api/upload', {
    account,
    method: 'POST',
    timeout: 30000,
    body: { purpose, name: name || blob.name || '', type, size: blob.size },
  })
  if (!r.ok) return r
  if (signal?.aborted) return { ok: false, error: 'upload_failed' }
  const done = await put(r.signedUrl, blob, r.contentType, onProgress, signal)
  return done ? { ok: true, url: r.publicUrl } : { ok: false, error: 'upload_failed' }
}

export const fileSize = (n) => {
  const b = Number(n) || 0
  if (b < 1024) return b + ' B'
  if (b < 1024 * 1024) return Math.round(b / 1024) + ' KB'
  return (b / 1024 / 1024).toFixed(b < 10 * 1024 * 1024 ? 1 : 0) + ' MB'
}
