// Эълонларни сохта киритишдан ҳимоя қилувчи текширувлар.

// Ҳақоратли/нолойиқ сўзлар (ўзбек + рус + инглиз аралаш).
const BAD_WORDS = [
  'ахмоқ', 'ахмок', 'эсиз', 'эсиз', 'ҳайвон', 'хайвон', 'итвочча', 'жоҳил', 'жохил',
  'дунё', 'манқурт', 'лаънати', 'қўтир', 'қотил', 'қотил', 'фоҳиша', 'фохиша',
  'ахмак', 'ахмоқ', 'тупой', 'дурак', 'идиот', 'кретин', 'дебил', 'мудак', 'сука',
  'бляд', 'хуй', 'пизд', 'ебат', 'ебал', 'срак', 'гандон', 'чмо',
  'fuck', 'fuck', 'shit', 'bitch', 'asshole', 'bastard', 'dick', 'pussy', 'whore',
  'seks', 'sex', 'porn', 'porno', 'порн',
]

// Клавиатурада кетма-кет териш (bema'nilik) намуналари.
const GIBBERISH = [
  'asdf', 'asdfg', 'asdfgh', 'qwer', 'qwerty', 'zxcv', 'zxcvb', 'sdfg', 'dfgh',
  '1234', '12345', '1111', '0000', 'aaaa', 'ssss', 'dddd', 'фффф', 'ааааа', 'test', 'тест',
]

function normalize(text) {
  return String(text || '').toLowerCase().replace(/[`'’ʻʼ]/g, "'").trim()
}

// Бемаъни ёзувми (asdfg, 11111, оооо каби)?
export function isNonsense(text) {
  const s = normalize(text)
  if (!s) return true
  const letters = s.replace(/[^a-zа-яё\u0400-\u04ff]/gi, '')
  const digits = s.replace(/\D/g, '')

  // Фақат рақам — 3+ та бир хил ёки кетма-кет
  if (letters.length === 0) {
    if (digits.length >= 3 && /^(\d)\1+$/.test(digits)) return true
    if (/1234|4321|1111|0000|2222|3333/.test(digits)) return true
    return false
  }
  // 4+ та бир хил ҳарф (ооооо, аааа)
  if (/(.)\1{3,}/.test(s)) return true
  // Клавиатурада кетма-кет
  for (const g of GIBBERISH) {
    if (s.includes(g)) return true
  }
  // Унли ҳарфларсиз узун "сўз" (латин ёки кирилл)
  const words = letters.split(/[^a-zа-яё\u0400-\u04ff]+/).filter((w) => w.length >= 5)
  for (const w of words) {
    if (!/[aeiouаеёиоуыэюяў]/i.test(w)) return true
  }
  return false
}

// Ҳақоратли сўз борми?
export function hasProfanity(text) {
  const s = normalize(text)
  if (!s) return false
  // "с" ↔ "c", "х" ↔ "x", "о" ↔ "o" аралашиб ёзилишини ҳисобга оламиз
  const loose = s
    .replace(/c/g, 'с')
    .replace(/x/g, 'х')
    .replace(/a/g, 'а')
    .replace(/o/g, 'о')
    .replace(/e/g, 'е')
    .replace(/p/g, 'р')
    .replace(/k/g, 'к')
  for (const w of BAD_WORDS) {
    const wl = w
      .replace(/c/g, 'с').replace(/x/g, 'х').replace(/a/g, 'а').replace(/o/g, 'о')
      .replace(/e/g, 'е').replace(/p/g, 'р').replace(/k/g, 'к')
      .replace(/[`'’ʻʼ]/g, "'")
    if (loose.includes(wl)) return true
  }
  return false
}

// Тўғри ўзбек телефон рақами: +998 билан бошланиши ва 12 рақам бўлиши шарт.
export function normalizePhone(phone) {
  const raw = String(phone || '').trim()
  let digits = raw.replace(/\D/g, '')
  if (digits.startsWith('998')) digits = digits.slice(0, 12)
  else if (digits.length === 9) digits = '998' + digits
  if (digits.length !== 12 || !digits.startsWith('998')) return { ok: false, value: '' }
  const value = `+998 ${digits.slice(3, 5)} ${digits.slice(5, 8)} ${digits.slice(8, 10)} ${digits.slice(10, 12)}`
  return { ok: true, value, digits }
}

export function isValidPhone(phone) {
  return normalizePhone(phone).ok
}

// Эълоннинг барча матн майдонларини текшириш.
export function validateTextFields(fields) {
  for (const [label, value] of fields) {
    if (hasProfanity(value)) {
      return { ok: false, code: 'profanity', label }
    }
  }
  // Фақат асосий матнлар учун "бемаънили"кни текширамиз
  const name = fields.find((f) => f[0] === 'name')?.[1] || ''
  if (isNonsense(name.replace(/\s+/g, ''))) {
    return { ok: false, code: 'nonsense', label: 'name' }
  }
  return { ok: true }
}
