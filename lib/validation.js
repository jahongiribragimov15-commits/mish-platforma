// Эълонларни сохта киритишдан ҳимоя қилувчи текширувлар.

// Ҳақоратли/нолойиқ сўзлар (ўзбек + рус + инглиз аралаш).
// «дунё» (олам) ҳақорат эмас: у «Дунёхон» исмини ва «дунё бўйлаб» каби матнни блоклаб қўяр эди.
const BAD_WORDS = [
  'ахмоқ', 'ахмок', 'эсиз', 'эсиз', 'ҳайвон', 'хайвон', 'итвочча', 'жоҳил', 'жохил',
  'манқурт', 'лаънати', 'қўтир', 'қотил', 'қотил', 'фоҳиша', 'фохиша',
  'ахмак', 'ахмоқ', 'тупой', 'дурак', 'идиот', 'кретин', 'дебил', 'мудак', 'сука',
  'бляд', 'хуй', 'пизд', 'ебат', 'ебал', 'срак', 'гандон', 'чмо',
  'fuck', 'fuck', 'shit', 'bitch', 'asshole', 'bastard', 'dick', 'pussy', 'whore',
  'seks', 'sex', 'porn', 'porno', 'порн',
]

// Сўкиниш ўзаклари: исмда шу ўзак билан бошланган сўз ҳам ушланади (қўшимча олган шакли).
const BAD_ROOTS = ['хуй', 'пизд', 'ебат', 'ебал', 'бляд', 'гандон', 'fuck', 'bitch', 'whore', 'porn']

// Клавиатурада кетма-кет териш (bema'nilik) — ҳақиқий исмда учрамайди.
const KEY_RUNS = ['asdf', 'qwer', 'zxcv', 'sdfg', 'dfgh', 'фыва', 'йцук', 'ячсм']

// Унли ҳарфлар (лотин, кирилл ва уларнинг белгили шакллари).
const VOWEL_RE = /[aeiouyäöüıəāēīōūаеёиоуыэюяўөүіә]/

function normalize(text) {
  return String(text || '').toLowerCase().replace(/[`'‘’ʻʼ]/g, "'").trim()
}

// «с» ↔ «c», «х» ↔ «x», «о» ↔ «o» каби аралаш ёзилишни бир хил кўринишга келтирамиз.
function loose(text) {
  return text
    .replace(/c/g, 'с').replace(/x/g, 'х').replace(/a/g, 'а').replace(/o/g, 'о')
    .replace(/e/g, 'е').replace(/p/g, 'р').replace(/k/g, 'к')
}

const LOOSE_BAD = BAD_WORDS.map((w) => loose(normalize(w)))
const LOOSE_BAD_SET = new Set(LOOSE_BAD)
const LOOSE_ROOTS = BAD_ROOTS.map((w) => loose(normalize(w)))

// Исмни сўзларга ажратамиз: ҳарф (ҳар қандай алифбо) ва апостроф сўз ичида қолади,
// пробел, дефис, нуқта, рақам ва бошқа белгилар сўзларни ажратади.
function nameWords(text) {
  return normalize(text)
    .split(/[^\p{L}\p{M}']+/u)
    .map((w) => w.replace(/'/g, ''))
    .filter(Boolean)
}

// Исмда ҳақорат борми? Матн ичидаги бўлакни эмас, бутун сўзни текширамиз:
// «Abdurashitov» ичидаги «shit», «Seksenbayev» ичидаги «seks» исмни блокламайди.
export function nameHasProfanity(text) {
  return nameWords(text).some((w) => {
    const l = loose(w)
    return LOOSE_BAD_SET.has(l) || LOOSE_ROOTS.some((r) => l.startsWith(r))
  })
}

// Исм ёки ном текшируви (эълондаги исм, рўйхатдан ўтишдаги исм).
// Лотин ва кирилл ҳарфлари, пробел, апостроф (oʻ, gʻ, ʼ) ва дефисдан иборат оддий исм-фамилия доим ўтади;
// корхона/дўкон номидаги рақам ва белгилар ҳам аввалгидек рухсат.
// Натижа: '' — тўғри, 'nonsense' — бемаъни ёзув, 'profanity' — ҳақоратли сўз.
export function nameProblem(text) {
  const words = nameWords(text)
  if (words.join('').length < 2) return 'nonsense'
  if (nameHasProfanity(text)) return 'profanity'
  for (const w of words) {
    // 4+ та бир хил ҳарф (аааа), «test» ёки клавиатурада кетма-кет териш (asdf, qwer)
    if (/(.)\1{3,}/u.test(w) || w === 'test' || w === 'тест' || KEY_RUNS.some((k) => w.includes(k))) return 'nonsense'
    // Унли ҳарфсиз узун «сўз» (bcdfgh)
    if (w.length >= 5 && !VOWEL_RE.test(w)) return 'nonsense'
  }
  return ''
}

// Ҳақоратли сўз борми? (тавсиф, сарлавҳа каби эркин матн учун)
export function hasProfanity(text) {
  const s = loose(normalize(text))
  if (!s) return false
  return LOOSE_BAD.some((w) => s.includes(w))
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
  // Исм алоҳида (сўзма-сўз) текширилади, қолган матнлар — ҳақоратли сўзга.
  const name = fields.find((f) => f[0] === 'name')?.[1] || ''
  const problem = nameProblem(name)
  if (problem) return { ok: false, code: problem, label: 'name' }
  for (const [label, value] of fields) {
    if (label !== 'name' && hasProfanity(value)) {
      return { ok: false, code: 'profanity', label }
    }
  }
  return { ok: true }
}
