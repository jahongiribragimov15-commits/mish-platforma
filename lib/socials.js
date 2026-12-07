// Telegram, Instagram, WhatsApp: «@nik», ҳавола ёки рақам → тоза қиймат ва тўғри ҳавола.
// Браузер ва сервер учун умумий.

export const SOCIALS = ['telegram', 'instagram', 'whatsapp']

const digits = (v) => String(v || '').replace(/\D/g, '')
const uzPhone = (d) => (d.length === 9 ? '998' + d : d)

// Сақланадиган қиймат: telegram — ник ёки +рақам, instagram — ник, whatsapp — рақам. Нотўғри бўлса null.
export function cleanSocial(kind, value) {
  const v = String(value || '').trim()
  if (!v) return ''
  if (kind === 'telegram') {
    const m = /(?:t\.me|telegram\.me|telegram\.dog)\/(?:s\/)?@?([A-Za-z0-9_+]{4,33})/i.exec(v)
    const raw = (m ? m[1] : v).replace(/^@/, '')
    if (/^[A-Za-z][A-Za-z0-9_]{3,31}$/.test(raw)) return raw
    const d = uzPhone(digits(raw))
    return /^\+?[\d\s()-]{9,20}$/.test(raw) && d.length >= 10 && d.length <= 15 ? '+' + d : null
  }
  if (kind === 'instagram') {
    const m = /instagram\.com\/([A-Za-z0-9_.]{1,30})/i.exec(v)
    const raw = (m ? m[1] : v).replace(/^@/, '').replace(/\/$/, '')
    return /^[A-Za-z0-9_](?:[A-Za-z0-9_.]{0,28}[A-Za-z0-9_])?$/.test(raw) ? raw.toLowerCase() : null
  }
  if (kind === 'whatsapp') {
    const m = /(?:wa\.me|whatsapp\.com\/send\?phone=)\/?\+?(\d{7,15})/i.exec(v)
    const d = uzPhone(m ? m[1] : digits(v))
    return d.length >= 10 && d.length <= 15 ? '+' + d : null
  }
  return null
}

// Иловани тўғридан-тўғри очадиган универсал ҳавола.
export function socialUrl(kind, value) {
  const v = cleanSocial(kind, value)
  if (!v) return ''
  if (kind === 'telegram') return 'https://t.me/' + v
  if (kind === 'instagram') return 'https://instagram.com/' + v
  if (kind === 'whatsapp') return 'https://wa.me/' + v.replace(/\D/g, '')
  return ''
}

export const socialLabel = (kind, value) => {
  const v = cleanSocial(kind, value)
  if (!v) return ''
  return kind === 'whatsapp' || v.startsWith('+') ? v : '@' + v
}
