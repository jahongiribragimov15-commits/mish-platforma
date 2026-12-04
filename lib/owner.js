// Платформа эгаси (админ) аккаунтларини аниқлаш.
// "🛡️ Админ панель" тугмаси ва /admin манзили ФАҚАТ шу аккаунтлар учун ишлайди.

export const OWNER_EMAILS = ['jahongiribragimov15@gmail.com']

// Фақат рақамларга келтирилган кўриниш: +998331007070 / 998331007070 / +998-33-100-70-70
export const OWNER_PHONES = ['998331007070']

// Телефонни фақат рақамлардан иборат кўринишга келтирамиз.
export function ownerPhoneDigits(phone) {
  return String(phone || '').replace(/\D/g, '')
}

// Киритилган аккаунт эга (админ) эканини текширади.
export function isOwnerAccount(account) {
  if (!account) return false
  const email = String(account.email || '').trim().toLowerCase()
  if (email && OWNER_EMAILS.includes(email)) return true
  const digits = ownerPhoneDigits(account.phone)
  if (digits && OWNER_PHONES.includes(digits)) return true
  return false
}
