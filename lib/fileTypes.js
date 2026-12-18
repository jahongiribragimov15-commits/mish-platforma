// v1.8.3: рухсат этилган файл турлари — браузер ва сервер учун умумий рўйхат.
// Чатда фақат расм, видео, аудио ва PDF; историяда фақат расм ва видео.
// Ҳар тур учун битта кенгайтма: сервер файл йўлидаги кенгайтмадан турни қайта аниқлайди.

export const IMAGE_TYPES = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp', 'image/gif': 'gif', 'image/heic': 'heic' }
export const VIDEO_TYPES = { 'video/mp4': 'mp4', 'video/webm': 'webm', 'video/quicktime': 'mov' }
export const AUDIO_TYPES = { 'audio/mpeg': 'mp3', 'audio/mp4': 'm4a', 'audio/aac': 'aac', 'audio/ogg': 'ogg', 'audio/webm': 'weba', 'audio/wav': 'wav' }
export const DOC_TYPES = { 'application/pdf': 'pdf' }

export const CHAT_TYPES = { ...IMAGE_TYPES, ...VIDEO_TYPES, ...AUDIO_TYPES, ...DOC_TYPES }
export const STORY_TYPES = { ...IMAGE_TYPES, ...VIDEO_TYPES }

// Файл танлаш ойнаси учун (📎). Асл текширув — серверда, файлнинг ичи бўйича.
export const CHAT_ACCEPT = [...Object.keys(CHAT_TYPES), '.heic', '.m4a', '.mp3', '.aac', '.ogg', '.opus', '.wav', '.pdf'].join(',')

// Браузерлар бир турни ҳар хил номлайди — битта номга келтирамиз.
const ALIAS = {
  'image/jpg': 'image/jpeg', 'image/pjpeg': 'image/jpeg', 'image/heif': 'image/heic', 'video/x-m4v': 'video/mp4',
  'audio/mp3': 'audio/mpeg', 'audio/x-mp3': 'audio/mpeg', 'audio/x-mpeg': 'audio/mpeg',
  'audio/x-m4a': 'audio/mp4', 'audio/m4a': 'audio/mp4', 'audio/x-aac': 'audio/aac', 'audio/opus': 'audio/ogg',
  'audio/x-wav': 'audio/wav', 'audio/wave': 'audio/wav', 'audio/vnd.wave': 'audio/wav',
}
// Тур бўш келса (баъзи Android'ларда шундай), фақат рухсат этилган кенгайтмалардан тахмин қилинади.
const BY_NAME = {
  jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png', webp: 'image/webp', gif: 'image/gif', heic: 'image/heic', heif: 'image/heic',
  mp4: 'video/mp4', m4v: 'video/mp4', webm: 'video/webm', mov: 'video/quicktime',
  mp3: 'audio/mpeg', m4a: 'audio/mp4', aac: 'audio/aac', ogg: 'audio/ogg', oga: 'audio/ogg', opus: 'audio/ogg', wav: 'audio/wav', pdf: 'application/pdf',
}

export function normalizeType(type, name = '') {
  let t = String(type || '').toLowerCase().split(';')[0].trim()
  t = ALIAS[t] || t
  if (t && t !== 'application/octet-stream') return t
  const m = /\.([A-Za-z0-9]{1,5})$/.exec(String(name || ''))
  return (m && BY_NAME[m[1].toLowerCase()]) || ''
}

// Файл йўлидаги кенгайтмадан тур (фақат биз берган кенгайтмалар).
const BY_EXT = Object.fromEntries(Object.entries(CHAT_TYPES).map(([t, e]) => [e, t]))
export const typeOfExt = (ext) => BY_EXT[String(ext || '').toLowerCase()] || ''
