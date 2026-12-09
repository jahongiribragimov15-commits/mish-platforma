// v17: @username — браузер ва сервер учун умумий қоидалар.
// Кичик лотин ҳарфлари, рақам ва «_», 4–32 белги, ҳарф билан бошланади.
// Фойдаланувчи ва дўкон битта умумий номлар майдонида: @baraka фақат биттага тегишли.

export const USERNAME_RE = /^[a-z][a-z0-9_]{3,31}$/

// Расмий ва тизим номлари — ҳеч ким ола олмайди (MIŞ номидан алдашнинг олдини олиш).
const RESERVED = new Set([
  'admin', 'administrator', 'root', 'system', 'support', 'help', 'helpdesk', 'moderator', 'official', 'security',
  'api', 'auth', 'login', 'logout', 'signup', 'register', 'settings', 'profile', 'account', 'saved', 'savedmessages',
  'shop', 'shops', 'store', 'chat', 'chats', 'messages', 'search', 'listing', 'listings', 'null', 'undefined', 'user',
  'username', 'telegram', 'apple', 'google', 'icloud', 'uzum', 'olx', 'payme', 'click', 'test', 'everyone', 'here',
])

// «@Baraka_Savdo » → «baraka_savdo». Рухсат этилмаган белгилар олиб ташланади (майдонда ёзиш учун).
export function cleanUsername(v) {
  return String(v || '').trim().replace(/^@+/, '').toLowerCase().replace(/[^a-z0-9_]/g, '').slice(0, 32)
}

// Серверда қатъий: белгилар олиб ташланмайди, фақат «@» ва катта ҳарф тўғриланади.
export const normalizeUsername = (v) => String(v ?? '').trim().replace(/^@/, '').toLowerCase()

// '' — тўғри;  акс ҳолда сабаб: 'short' | 'format' | 'reserved'
export function usernameProblem(name) {
  const v = String(name || '')
  if (v.length < 4) return 'short'
  if (!USERNAME_RE.test(v)) return 'format'
  if (RESERVED.has(v) || /^mish(uz)?(_|\d|$)/.test(v)) return 'reserved'
  return ''
}

export const usernameLink = (origin, name) => `${String(origin || '').replace(/\/$/, '')}/u/${name}`
