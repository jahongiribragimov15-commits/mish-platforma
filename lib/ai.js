import { REGIONS, DEFAULT_PROFESSIONS } from './data'
import { toCyrillic } from './translit'
import { parseBudget } from './budget'

// ---------- AI билан чиройли эълон матни ёзиш ----------
export function beautifyDescription(text, ctx = {}) {
  const raw = (text || '').trim()
  const base = raw.charAt(0).toUpperCase() + raw.slice(1)
  const { type, profession, rooms, region, district, rentType } = ctx

  if (type === 'market' || type === 'auto' || type === 'build') {
    const place = [region, district].filter(Boolean).join(', ')
    return (
      `Sotiladi: ${ctx.title || 'mahsulot'}. ${raw ? base + '. ' : 'Holati yaxshi. '}` +
      (place ? `Manzili: ${place}. ` : '') +
      `Batafsil ma'lumot uchun qo'ng'iroq qiling yoki Telegram orqali yozing.`
    )
  }

  if (type === 'house') {
    const rentPhrase =
      rentType === 'daily' ? 'kunlik ijaraga taklif etiladi'
        : rentType === 'monthly' ? 'oylik ijaraga taklif etiladi'
          : 'sotuvga taklif etiladi'
    const roomsPart = rooms ? `${rooms} xonali ` : ''
    const place = [region, district].filter(Boolean).join(', ')
    const body = raw
      ? `${base}.`
      : 'Uy zamonaviy va shinam, barcha zarur sharoitlarga ega.'
    return (
      `Zamonaviy ${roomsPart}uy ${rentPhrase}. ${body} ` +
      (place ? `Manzili: ${place}. ` : '') +
      `Uy sharoitlari qulay, toza va ozoda. Batafsil ma'lumot va ko'rik uchun qo'ng'iroq qiling — mamnuniyat bilan javob beraman!`
    )
  }

  if (type === 'employer') {
    const prof = profession ? `${profession} ` : ''
    const place = [region, district].filter(Boolean).join(', ')
    const body = raw ? `${base}.` : 'Ish sharoitlari qulay, maosh o‘z vaqtida beriladi.'
    return (
      `Xodim kerak! ${prof}yo'nalishida tajribali mutaxassis izlayapmiz. ${body} ` +
      (place ? `Ish joyi: ${place}. ` : '') +
      `Talablar: mas'uliyatli, o'z ishini biladigan va halol ishlaydigan bo'lishi kerak. ` +
      `Maosh haqida kelishamiz. Batafsil ma'lumot uchun qo'ng'iroq qiling yoki Telegram orqali yozing!`
    )
  }

  const prof = profession ? `${profession} yo'nalishida ` : ''
  const body = raw
    ? `${base}.`
    : 'Ishni tez va sifatli bajaraman.'
  return (
    `Salom! Men ${prof}tajribali mutaxassis. ${body} ` +
    `Ishni toza, o'z vaqtida va kafolat bilan bajaraman, narxlar kelishilgan holda. ` +
    `Batafsil ma'lumot uchun qo'ng'iroq qiling yoki Telegram orqali yozing — doim aloqadaman!`
  )
}

// ---------- AI Ёрдамчи: сўровни таҳлил қилиш ----------
const NUM_WORDS = {
  'бир': 1, 'икки': 2, 'уч': 3, 'тўрт': 4, 'беш': 5, 'олти': 6, 'етти': 7,
  bir: 1, ikki: 2, uch: 3, tort: 4, "to'rt": 4, besh: 5,
}

function norm(s) {
  return toCyrillic(s).toLowerCase()
}

// Жой номи сўз бошида бўлиши керак: «Pop» тумани «популярный» ичидан топилмасин.
const hasPlace = (text, name) => {
  const n = name.toLowerCase().replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
  return new RegExp(`(^|[^\\p{L}'])${n}${n.length <= 4 ? "($|[^\\p{L}']|da|dan|ga|lik|да|дан|га|лик)" : ''}`, 'u').test(text)
}

// Вилоятнинг русча/инглизча ёки қисқа ёзилиши («В Андижане», «Toshkentdan» — шаҳар деб олинади).
const PLACE_ALIASES = [
  ['Toshkent viloyati', /(тошкент вилоят|toshkent viloyat|ташкентск\S* обл)/],
  ['Toshkent shahri', /(тошкент|toshkent|ташкент|tashkent)/],
  ['Andijon', /(андижан|andijan)/],
  ["Farg'ona", /(ферган|fergana)/],
  ['Buxoro', /(бухар|bukhara|buhoro)/],
  ['Samarqand', /(самарканд|samarkand)/],
  ['Jizzax', /(джизак|jizzakh)/],
  ['Navoiy', /(навои|navoi)/],
  ['Xorazm', /(хорезм|khorezm|horazm)/],
  ['Qashqadaryo', /(кашкадар)/],
  ['Surxondaryo', /(сурхандар)/],
  ['Sirdaryo', /(сырдар)/],
  ["Qoraqalpog'iston", /(каракалпак)/],
].filter(([name]) => REGIONS.some((r) => r.name === name))

export function parseQuery(query, extraProfessions = []) {
  // Овоз ва телефон клавиатураси турли апостроф ёзади (Farg‘ona, Fargʻona).
  query = String(query || '').replace(/[‘’ʻʼ`´]/g, "'")
  const lat = (query || '').toLowerCase()
  const cyr = norm(query || '')
  const both = lat + ' ' + cyr

  const parsed = {
    urgent: /шошилинч|shoshilinch|urgent|🔥/.test(both),
    rentType: null,
    rooms: null,
    budget: null,
    budgetMin: null,
    currency: null,
    profession: null,
    region: null,
    district: null,
    type: null,
  }

  // Ижара тури
  if (/кунлик|kunlik/.test(both)) parsed.rentType = 'daily'
  else if (/ойлик|oylik/.test(both)) parsed.rentType = 'monthly'
  else if (/сотилади|сотилади|сотув|sotuv|sotiladi|олди-сотди|oldi-sotdi/.test(both)) parsed.rentType = 'sale'

  // Хоналар сони
  const roomMatch = lat.match(/(\d+)\s*(xona|xonali)/) || cyr.match(/(\d+)\s*(хона|хонали)/)
  if (roomMatch) parsed.rooms = parseInt(roomMatch[1], 10)
  else {
    for (const w of Object.keys(NUM_WORDS)) {
      if (new RegExp(w + '\\s*(хона|xona)', 'i').test(both)) { parsed.rooms = NUM_WORDS[w]; break }
    }
  }

  // Нарх / бюджет (гача = юқори чегара)
  const money = parseBudget(query)
  if (money) {
    parsed.budget = money.max || null
    parsed.budgetMin = money.min || null
    parsed.currency = money.currency
  }

  // Касб
  const allProf = [...DEFAULT_PROFESSIONS, ...extraProfessions]
  for (const p of allProf) {
    if (both.includes(p.toLowerCase()) || both.includes(norm(p))) { parsed.profession = p; break }
  }

  // Вилоят / туман
  for (const r of REGIONS) {
    if (hasPlace(lat, r.name) || hasPlace(cyr, norm(r.name))) {
      parsed.region = r.name
      for (const d of r.districts) {
        // «Andijon» — вилоят номи: туман деб олинмайди, акс ҳолда вилоятнинг бошқа туманлари йўқолади.
        if (d !== r.name && (hasPlace(lat, d) || hasPlace(cyr, norm(d)))) { parsed.district = d }
      }
      break
    }
  }
  if (!parsed.region) parsed.region = PLACE_ALIASES.find(([, re]) => re.test(lat))?.[0] || null
  if (!parsed.region) {
    for (const r of REGIONS) {
      for (const d of r.districts) {
        if (hasPlace(lat, d) || hasPlace(cyr, norm(d))) {
          parsed.region = r.name
          parsed.district = d
          break
        }
      }
      if (parsed.region) break
    }
  }

  // Тур аниқлаш
  if (/кир юв|kir yuv|стиральн/.test(both)) parsed.type = 'market'
  else if (/машина|mashina|автомобил|avtomobil|(^|\s)(авто|avto)(\s|$)|cobalt|nexia|gentra|damas/.test(both)) parsed.type = 'auto'
  else if (/қурилиш материал|qurilish material|цемент|sement|ғишт|g'isht|арматура|armatura|жиҳоз|jihoz/.test(both)) parsed.type = 'build'
  else if (/маркет|market|телефон|telefon|смартфон|smartfon|айфон|iphone|samsung|самсунг|redmi|xiaomi|телевизор|televizor|компьютер|kompyuter|велосипед|velosiped|техника|texnika|ноутбук|noutbuk|музлатгич|muzlatgich/.test(both)) parsed.type = 'market'
  else if (/иш берувчи|иш берувчи|вакансия|vakansiya|xodim kerak|ишчи керак|ишчи керак|менага|menga ishchi/.test(both)) parsed.type = 'employer'
  else if (parsed.profession || /уста|usta|ишчи|ishchi|мастер|master|электрик|электрик|сантехник/.test(both)) parsed.type = 'work'
  else if (parsed.rooms || parsed.rentType || /уй|uy|квартира|kvartira|ижара|ijara|хона|xona/.test(both.replace(/(куй|kuy|suy|суй)\S*/g, ''))) parsed.type = 'house'

  return parsed
}

export function hasCriteria(p) {
  return !!(['auto', 'build', 'market'].includes(p.type) || p.urgent || p.rentType || p.rooms || p.budget || p.profession || p.region || p.district)
}

function matches(lst, p) {
  if (p.type && lst.type !== p.type) return false
  if (p.urgent && !lst.urgent) return false
  if (p.rentType && lst.rentType !== p.rentType) return false
  if (p.rooms && (lst.rooms || 0) < p.rooms) return false
  if (p.budget && lst.price && lst.currency === p.currency && lst.price > p.budget) return false
  if (p.profession && (lst.profession || '').toLowerCase() !== p.profession.toLowerCase()) return false
  if (p.region && lst.region !== p.region) return false
  if (p.district && lst.district !== p.district) return false
  return true
}

export function searchListings(listings, parsed) {
  const exact = listings.filter((l) => matches(l, parsed))
  let close = []
  if (exact.length === 0) {
    // Яқин вариантлар: ҳудуд ёки тур бўйича
    const regionOnly = listings.filter((l) =>
      (!parsed.type || l.type === parsed.type) &&
      (!parsed.region || l.region === parsed.region))
    close = regionOnly.length ? regionOnly : listings.filter((l) => !parsed.type || l.type === parsed.type)
  }
  const score = (l) => (l.urgent ? 2 : 0) + (l.rating?.avg || 0)
  const sortFn = (a, b) => score(b) - score(a)
  return {
    exact: exact.sort(sortFn).slice(0, 6),
    close: close.sort(sortFn).slice(0, 6),
  }
}
