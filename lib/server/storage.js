// v14: катта файлларни (видео, ҳужжат) браузердан тўғридан-тўғри Supabase Storage'га юклаш.
// Сервер фақат бир марталик имзоланган манзил беради — файл Vercel орқали ўтмайди (4.5 МБ чеклови йўқ).
import crypto from 'crypto'
import { supaConfig } from '@/lib/telegramServer'
import { CHAT_TYPES, STORY_TYPES, IMAGE_TYPES, VIDEO_TYPES, normalizeType, typeOfExt } from '@/lib/fileTypes'
import { contentMatches, HEAD_BYTES } from './fileType'

export const MAX_UPLOAD_BYTES = 25 * 1024 * 1024
export const MAX_VIDEO_UPLOAD_BYTES = 50 * 1024 * 1024

export const BUCKETS = {
  chat: 'chat-media',
  story: 'stories',
  official: 'stories', // расмий MIŞ историяси («official/» папкаси, муддатсиз)
  saved: 'vault', // v1.8.5: «Shaxsiy seyf» — ЁПИҚ bucket, очиқ манзили йўқ
}

// v1.8.3: ҳар мақсад учун рухсат этилган турлар (lib/fileTypes.js). Бошқа ҳамма файл рад этилади:
// exe, php, html, svg, js, docx, xlsx, zip, txt ва ҳ.к.
const ALLOWED = { chat: CHAT_TYPES, story: STORY_TYPES, official: STORY_TYPES, saved: CHAT_TYPES }

export const publicPrefix = (bucket) => `${supaConfig().url}/storage/v1/object/public/${bucket}/`

// v1.8.5: seyf файли базада манзил эмас, «vault:<uid>/<номи>» белгиси бўлиб сақланади.
// Уни очиш учун сервер фақат эгасига ва seyf очиқ бўлганда вақтинчалик ҳавола беради (signVault).
export const VAULT = 'vault'
export const VAULT_REF = 'vault:'
const prefixOf = (bucket) => (bucket === VAULT ? VAULT_REF : publicPrefix(bucket))
export const isVaultRef = (v) => String(v || '').startsWith(VAULT_REF)

const PATH_RE = /^[A-Za-z0-9_-]{1,64}\/[a-f0-9]{32}\.[a-z0-9]{1,8}$/

// Фойдаланувчи юборган манзил унинг ўз папкасидаги файл эканини текширади.
export function ownFileUrl(bucket, url, uid) {
  const s = String(url || '')
  const prefix = prefixOf(bucket)
  if (!s.startsWith(prefix)) return ''
  const path = s.slice(prefix.length)
  return PATH_RE.test(path) && path.startsWith(uid + '/') ? s : ''
}

export function kindOf(type) {
  const t = String(type || '').toLowerCase()
  if (IMAGE_TYPES[t]) return 'image'
  if (VIDEO_TYPES[t]) return 'video'
  return 'file'
}

// purpose: 'chat' | 'story' | 'official' | 'saved'. Қайтаради: { signedUrl, publicUrl, contentType } ёки { error }.
// 'saved' учун publicUrl — очиқ манзил эмас, «vault:...» белгиси.
export async function signUpload({ purpose, uid, name, type, size }) {
  const bucket = BUCKETS[purpose]
  const { url, key } = supaConfig()
  if (!bucket) return { error: 'bad_input' }
  if (!process.env.SUPABASE_SERVICE_ROLE_KEY || !url) return { error: 'not_configured' }
  const bytes = Number(size) || 0
  if (bytes <= 0) return { error: 'bad_input' }

  // Тур рўйхатда бўлмаса — рад. Кенгайтма файл номидан эмас, турдан олинади.
  const contentType = normalizeType(type, name)
  const ext = ALLOWED[purpose][contentType]
  if (!ext) return { error: 'bad_format' }
  if (bytes > (kindOf(contentType) === 'video' ? MAX_VIDEO_UPLOAD_BYTES : MAX_UPLOAD_BYTES)) return { error: 'too_big' }

  const path = `${uid}/${crypto.randomBytes(16).toString('hex')}.${ext}`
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
    publicUrl: prefixOf(bucket) + path,
    contentType,
  }
}

// Эгасининг папкасидаги файлларни ўчириш. false — ўчириб бўлмади (кейинроқ қайта уриниш керак).
export async function removeFiles(bucket, urls, owner) {
  const { url, key } = supaConfig()
  if (!owner || !process.env.SUPABASE_SERVICE_ROLE_KEY) return false
  const prefix = prefixOf(bucket)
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

// Файлнинг биринчи байтлари (бутун файлни юклаб олмасдан). null — Storage'дан ўқиб бўлмади.
async function readHead(bucket, path) {
  const { url, key } = supaConfig()
  const res = await fetch(`${url}/storage/v1/object/${bucket}/${path}`, {
    cache: 'no-store',
    headers: { apikey: key, Authorization: 'Bearer ' + key, Range: `bytes=0-${HEAD_BYTES - 1}` },
  }).catch(() => null)
  if (!res?.ok || !res.body) return null
  const reader = res.body.getReader()
  const parts = []
  let size = 0
  try {
    while (size < HEAD_BYTES) {
      const { done, value } = await reader.read()
      if (done) break
      parts.push(value)
      size += value.length
    }
  } catch {
    return null
  } finally {
    reader.cancel().catch(() => {})
  }
  const out = new Uint8Array(size)
  let at = 0
  for (const p of parts) { out.set(p, at); at += p.length }
  return out.subarray(0, HEAD_BYTES)
}

// v1.8.3: браузер Storage'га тўғридан-тўғри юклаган файлни хабарга (ёки историяга) бириктиришдан олдин
// ИЧИ бўйича текшириш. Манзил аввал ownFileUrl() билан текширилган бўлиши керак.
// Қайтаради: { type } — тўғри; { error: 'bad_format' } — ичи мос эмас (файл ўчирилади);
// { error: 'upload_failed' } — Storage жавоб бермади (мижоз қайта уринади).
export async function checkUpload(purpose, fileUrl, owner) {
  const bucket = BUCKETS[purpose]
  const path = String(fileUrl || '').slice(prefixOf(bucket).length)
  const type = typeOfExt(path.split('.').pop())
  if (!type || !ALLOWED[purpose][type]) {
    await removeFiles(bucket, [fileUrl], owner)
    return { error: 'bad_format' }
  }
  const head = await readHead(bucket, path)
  if (!head) return { error: 'upload_failed' }
  if (!contentMatches(head, type)) {
    console.error('upload rejected: content does not match', bucket, type)
    await removeFiles(bucket, [fileUrl], owner)
    return { error: 'bad_format' }
  }
  return { type }
}

// v1.8.3: история файли (ва устидаги расм) ичи бўйича; «видео» деб юборилгани ҳақиқатан видео бўлиши керак.
// Қайтаради: null — жойида, ёки хато коди ('bad_format' | 'upload_failed').
export async function checkStoryFiles(purpose, mediaUrl, overlayUrl, mediaType, owner) {
  // v1.8.4: бирор файл рад этилса — асосий файл ҳам, чизма ҳам ўчирилади.
  const reject = async () => { await removeFiles(BUCKETS[purpose], [mediaUrl, overlayUrl], owner); return 'bad_format' }
  const main = await checkUpload(purpose, mediaUrl, owner)
  if (main.error === 'bad_format') return reject()
  if (main.error) return main.error
  if (kindOf(main.type) !== (mediaType === 'video' ? 'video' : 'image')) return reject()
  if (overlayUrl) {
    const over = await checkUpload(purpose, overlayUrl, owner)
    if (over.error === 'bad_format' || (!over.error && kindOf(over.type) !== 'image')) return reject()
    if (over.error) return over.error
  }
  return null
}

// v1.8.5: seyf файллари учун вақтинчалик ҳаволалар (битта сўровда). Фақат шу эгасининг папкасидаги
// белгилар имзоланади. Қайтаради: { 'vault:...': 'https://...?token=...' } ёки {} (имзолаб бўлмаса).
export const VAULT_LINK_SECONDS = 15 * 60
export async function signVault(refs, owner) {
  const { url, key } = supaConfig()
  const mine = [...new Set((refs || []).filter((r) => ownFileUrl(VAULT, r, owner)))]
  if (!mine.length || !owner || !process.env.SUPABASE_SERVICE_ROLE_KEY) return {}
  const res = await fetch(`${url}/storage/v1/object/sign/${VAULT}`, {
    method: 'POST',
    cache: 'no-store',
    headers: { apikey: key, Authorization: 'Bearer ' + key, 'Content-Type': 'application/json' },
    body: JSON.stringify({ expiresIn: VAULT_LINK_SECONDS, paths: mine.map((r) => r.slice(VAULT_REF.length)) }),
  }).catch(() => null)
  if (!res?.ok) return {}
  const list = await res.json().catch(() => [])
  const out = {}
  for (const x of Array.isArray(list) ? list : []) {
    const rel = String(x?.signedURL || x?.signedUrl || '')
    if (x?.path && rel && !x.error) out[VAULT_REF + x.path] = `${url}/storage/v1${rel.startsWith('/') ? rel : '/' + rel}`
  }
  return out
}

// v1.8.5: чатдаги (ёки овоз) очиқ файлни Storage ичида seyf'га нусхалаш — chat хабари ўчирилса ҳам
// seyf'даги нусха қолади. Манзил базадан олинган (текширилган) бўлиши керак.
// Қайтаради: 'vault:<owner>/...' ёки '' (нусхалаб бўлмади — масалан, эски файл тури vault'га тўғри келмайди).
export async function copyToVault(fileUrl, owner) {
  const { url, key } = supaConfig()
  const s = String(fileUrl || '')
  const m = /^\/storage\/v1\/object\/public\/(chat-media|voices)\/([A-Za-z0-9_-]{1,64}\/[A-Za-z0-9_-]{1,64}\.([a-z0-9]{1,8}))$/.exec(s.slice(url.length))
  if (!s.startsWith(url) || !m || !owner || !process.env.SUPABASE_SERVICE_ROLE_KEY) return ''
  const dest = `${owner}/${crypto.randomBytes(16).toString('hex')}.${m[3]}`
  const res = await fetch(`${url}/storage/v1/object/copy`, {
    method: 'POST',
    cache: 'no-store',
    headers: { apikey: key, Authorization: 'Bearer ' + key, 'Content-Type': 'application/json' },
    body: JSON.stringify({ bucketId: m[1], sourceKey: m[2], destinationBucket: VAULT, destinationKey: dest }),
  }).catch(() => null)
  if (!res?.ok) {
    console.error('vault copy', m[1], res?.status)
    return ''
  }
  return VAULT_REF + dest
}
