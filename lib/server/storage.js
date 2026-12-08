// v14: катта файлларни (видео, ҳужжат) браузердан тўғридан-тўғри Supabase Storage'га юклаш.
// Сервер фақат бир марталик имзоланган манзил беради — файл Vercel орқали ўтмайди (4.5 МБ чеклови йўқ).
import crypto from 'crypto'
import { supaConfig } from '@/lib/telegramServer'

export const MAX_UPLOAD_BYTES = 25 * 1024 * 1024
export const MAX_VIDEO_UPLOAD_BYTES = 50 * 1024 * 1024

export const BUCKETS = {
  chat: 'chat-media',
  story: 'stories',
  official: 'stories', // расмий MIŞ историяси («official/» папкаси, муддатсиз)
}

const MEDIA = {
  'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp', 'image/gif': 'gif', 'image/heic': 'heic',
  'video/mp4': 'mp4', 'video/webm': 'webm', 'video/quicktime': 'mov',
}
// Брузерда хавфсиз очиладиган турлар; бошқа ҳамма файл «application/octet-stream» бўлиб юклаб олинади.
const INLINE = new Set([...Object.keys(MEDIA), 'application/pdf', 'audio/mpeg', 'audio/mp4', 'audio/ogg', 'audio/webm', 'text/plain'])

export const publicPrefix = (bucket) => `${supaConfig().url}/storage/v1/object/public/${bucket}/`

const PATH_RE = /^[A-Za-z0-9_-]{1,64}\/[a-f0-9]{32}\.[a-z0-9]{1,8}$/

// Фойдаланувчи юборган манзил унинг ўз папкасидаги файл эканини текширади.
export function ownFileUrl(bucket, url, uid) {
  const s = String(url || '')
  const prefix = publicPrefix(bucket)
  if (!s.startsWith(prefix)) return ''
  const path = s.slice(prefix.length)
  return PATH_RE.test(path) && path.startsWith(uid + '/') ? s : ''
}

export function kindOf(type) {
  const t = String(type || '').toLowerCase()
  if (t.startsWith('image/') && MEDIA[t]) return 'image'
  if (t.startsWith('video/') && MEDIA[t]) return 'video'
  return 'file'
}

function extOf(name, type) {
  const t = String(type || '').toLowerCase()
  if (MEDIA[t]) return MEDIA[t]
  const m = /\.([A-Za-z0-9]{1,8})$/.exec(String(name || ''))
  return m ? m[1].toLowerCase() : 'bin'
}

// purpose: 'chat' | 'story' | 'official'. Қайтаради: { signedUrl, publicUrl, contentType } ёки { error }.
export async function signUpload({ purpose, uid, name, type, size }) {
  const bucket = BUCKETS[purpose]
  const { url, key } = supaConfig()
  if (!bucket) return { error: 'bad_input' }
  if (!process.env.SUPABASE_SERVICE_ROLE_KEY || !url) return { error: 'not_configured' }
  const bytes = Number(size) || 0
  if (bytes <= 0) return { error: 'bad_input' }

  let contentType = String(type || '').toLowerCase().split(';')[0].trim()
  if (bytes > (kindOf(contentType) === 'video' ? MAX_VIDEO_UPLOAD_BYTES : MAX_UPLOAD_BYTES)) return { error: 'too_big' }
  if (purpose !== 'chat' && !(contentType in MEDIA)) return { error: 'bad_format' }
  if (!INLINE.has(contentType)) contentType = 'application/octet-stream'

  const path = `${uid}/${crypto.randomBytes(16).toString('hex')}.${extOf(name, contentType)}`
  const res = await fetch(`${url}/storage/v1/object/upload/sign/${bucket}/${path}`, {
    method: 'POST',
    cache: 'no-store',
    headers: { apikey: key, Authorization: 'Bearer ' + key, 'Content-Type': 'application/json' },
    body: '{}',
  }).catch(() => null)
  if (!res?.ok) {
    const text = res ? await res.text().catch(() => '') : ''
    console.error('sign upload', bucket, res?.status, text.slice(0, 160))
    return { error: /bucket not found|not found/i.test(text) ? 'media_not_ready' : 'upload_failed' }
  }
  const j = await res.json().catch(() => ({}))
  const rel = String(j.url || j.signedURL || '')
  if (!rel) return { error: 'upload_failed' }
  return {
    signedUrl: `${url}/storage/v1${rel.startsWith('/') ? rel : '/' + rel}`,
    publicUrl: publicPrefix(bucket) + path,
    contentType,
  }
}

// Эгасининг папкасидаги файлларни ўчириш. false — ўчириб бўлмади (кейинроқ қайта уриниш керак).
export async function removeFiles(bucket, urls, owner) {
  const { url, key } = supaConfig()
  if (!owner || !process.env.SUPABASE_SERVICE_ROLE_KEY) return false
  const prefix = publicPrefix(bucket)
  const prefixes = (urls || []).filter((u) => String(u || '').startsWith(prefix)).map((u) => u.slice(prefix.length))
    .filter((p) => p.startsWith(owner + '/') && !p.includes('..'))
  if (!prefixes.length) return true
  const res = await fetch(`${url}/storage/v1/object/${bucket}`, {
    method: 'DELETE',
    cache: 'no-store',
    headers: { apikey: key, Authorization: 'Bearer ' + key, 'Content-Type': 'application/json' },
    body: JSON.stringify({ prefixes }),
  }).catch(() => null)
  return !!res?.ok
}
