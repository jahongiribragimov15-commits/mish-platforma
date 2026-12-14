// Бюджет қидируви: «3 mln so'mga Andijondan yaxshi telefon» → базадаги реал эълонлар.
// Қидирувни сервер қилади, AI эса фақат топилганларини солиштириб тавсия беради (ўйлаб топа олмайди).
import { supaFetch } from '@/lib/telegramServer'
import { parseQuery } from '@/lib/ai'
import { plain } from '@/lib/budget'
import { REGIONS } from '@/lib/data'
import { toCyrillic } from '@/lib/translit'
import { listingFilters } from './query'
import { usdRate } from './usdRate'

const PER_CURRENCY = 20
const MAX_RESULTS = 16

// «telefon» деган одамга «iPhone 13» ҳам керак: бир маъноли номлар.
const GROUPS = [
  [/telefon|smartfon|ayfon|phone/, ['telefon', 'smartfon', 'iphone', 'samsung', 'galaxy', 'redmi', 'xiaomi', 'poco', 'honor', 'huawei', 'tecno', 'infinix', 'vivo', 'oppo', 'realme', 'айфон']],
  [/noutbuk|laptop|macbook/, ['noutbuk', 'notebook', 'laptop', 'macbook', 'lenovo', 'asus', 'acer', 'dell']],
  [/televizor/, ['televizor', 'smart tv', 'artel tv']],
  [/muzlatgich|xolodilnik/, ['muzlatgich', 'xolodilnik', 'холодильник']],
  [/kir yuv|stiraln/, ['kir yuv', 'стиральн']],
  [/velosiped|velik/, ['velosiped', 'velik', 'велосипед']],
]
// Қидирувга ёрдам бермайдиган сўзлар (лотинда, апострофсиз).
const STOP = new Set(`va yoki bilan uchun men menga bizga kerak edi bor bormi top topib ber bering bersin toping qidir qidiryapman olmoqchiman olaman olsam sotib narx narxi narxda
  boladi bolsa bolsin mumkin nimalar narsa narsalar buyum sovga pulim pulga olish xarid byudjet byudjetim byudjetga
  yaxshi zor sifatli arzon qimmat eng mos togri tavsiya maslahat qil qiling qaysi qanday nima iltimos salom gacha dan da ga ichida atrofida taxminan kamida ortiq
  som sum somga somgacha sumga dollar dollarga mln million ming yarim bir ikki uch tort besh olti yetti sakkiz toqqiz on yigirma ottiz qirq ellik yuz viloyat viloyati viloyatidan tuman tumani shahar shahri
  xoroshiy xoroshaya xoroshuyu nujen nujna nujno kupit xochu nayti naydi do ot za v na iz dlya tisyach good best find need want under from for in the a me buy`.split(/\s+/))
const SUFFIX = /(larni|larga|lar|ning|ni|ga|da|dan)$/

const PLACES = REGIONS.flatMap((r) => [r.name, ...r.districts]).map(plain)

// Тур аниқ бўлмаса ёки Market бўлса — саволдаги муҳим сўзлар билан қидирилади.
function keywords(question) {
  const text = plain(question)
  const group = GROUPS.find(([re]) => re.test(text))
  if (group) return { words: group[1], known: true }
  const words = [...new Set((text.match(/[a-z]{4,}/g) || [])
    .filter((w) => !STOP.has(w) && !PLACES.some((p) => w.startsWith(p)) && !/^(mln|million|ming|som|sum|dollar|tis)/.test(w))
    .map((w) => (w.length > 5 ? w.replace(SUFFIX, '') : w)))].slice(0, 4)
  return { words, known: false }
}

async function fetchRound({ params, caps, words }) {
  const filters = listingFilters(new URLSearchParams(params))
  const text = words.flatMap((w) => [...new Set([w, toCyrillic(w)])]).flatMap((w) => ['profession', 'description', 'car_brand', 'car_model'].map((c) => `${c}.ilike.*${w}*`))
  // Валюталар алоҳида: 900 $ билан 3 000 000 сўм битта устунда солиштирилмайди.
  const parts = await Promise.all(caps.map(async ({ currency, min, max }) => {
    const r = await supaFetch('/listings?' + [
      'select=id,type,profession,region,district,price,currency,rent_type,rooms,area,description,attrs,created_at,verified,likes_count,car_brand,car_model,car_year,car_mileage,car_fuel,car_transmission,shop_id,shop:shops(name,verified,hidden)',
      'order=price.desc,created_at.desc',
      'limit=' + PER_CURRENCY,
      ...filters,
      'currency=eq.' + encodeURIComponent(currency),
      'price=gt.0',
      ...(max ? ['price=lte.' + max] : []),
      ...(min ? ['price=gte.' + min] : []),
      ...(text.length ? ['or=' + encodeURIComponent(`(${text.join(',')})`)] : []),
    ].join('&')).catch(() => null)
    return r?.ok ? r.json() : []
  }))
  return parts.flat().filter((l) => !l.shop_id || (l.shop && !l.shop.hidden))
}

// → null (бюджет саволи эмас) ёки { budget, listings, relaxed: '' | 'region' | 'price' | 'other' }
export async function budgetSearch(question) {
  const p = parseQuery(question)
  // Иш қидирувида пул — маош, маслаҳат саволида (бизнес, кредит) — сармоя: булар бюджет қидируви эмас.
  if ((!p.budget && !p.budgetMin) || p.type === 'employer' || /\b(ish|ishga|maosh\w*|vakansiy\w*|rabot\w*|biznes\w*|kredit\w*|sarmoya\w*|invest\w*|business|loan)\b/.test(plain(question))) return null
  const { words, known } = !p.type || p.type === 'market' || p.type === 'build' ? keywords(question) : { words: [], known: true }
  if (!p.type && !words.length && !p.region) return null

  const rate = await usdRate()
  const som = (price, currency) => (currency === '$' ? price * rate : price)
  const caps = (extra = 1) => {
    const min = p.budgetMin || 0
    const max = (p.budget || 0) * extra
    const own = { currency: p.currency, min: Math.floor(min), max: Math.ceil(max) }
    if (!rate) return [own]
    const k = p.currency === '$' ? rate : 1 / rate
    return [own, { currency: p.currency === '$' ? "so'm" : '$', min: Math.floor(min * k), max: max ? Math.max(1, Math.floor(max * k)) : 0 }]
  }
  const base = {
    type: p.type || 'market,auto,build,house,service',
    ...(p.profession && p.type === 'work' ? { profession: p.profession } : {}),
    ...(p.rentType && p.type === 'house' ? { rent: p.rentType } : {}),
    ...(p.rooms ? { roomsMin: p.rooms } : {}),
  }
  const place = { ...(p.region ? { region: p.region } : {}), ...(p.district ? { district: p.district } : {}) }

  const rounds = [
    ['', { ...base, ...place }, 1, words],
    ...(p.region ? [['region', base, 1, words]] : []),
    ...(p.budget ? [['price', { ...base, ...place }, 1.25, words]] : []),
    // Номи бошқача ёзилган бўлиши мумкин (akkumulyator / akumlyator): шу бюджетдаги бошқа эълонлар, мосини AI ажратади.
    ...(!known && words.length ? [['other', { ...base, ...place }, 1, []]] : []),
  ]
  for (const [relaxed, params, extra, terms] of rounds) {
    const rows = await fetchRound({ params, caps: caps(extra), words: terms })
    if (!rows.length) continue
    const listings = rows
      .map((l) => ({ ...l, som: Math.round(som(Number(l.price), l.currency)) }))
      .sort((a, b) => b.som - a.som)
      .slice(0, MAX_RESULTS)
    return { budget: p, relaxed, listings }
  }
  return { budget: p, relaxed: '', listings: [] }
}

const fmt = (n) => String(Math.round(n)).replace(/\B(?=(\d{3})+$)/g, ' ')
export function budgetText({ budget: p }) {
  const one = (n) => (p.currency === '$' ? fmt(n) + ' $' : fmt(n) + " so'm")
  return [p.budgetMin && 'камида ' + one(p.budgetMin), p.budget && 'кўпи билан ' + one(p.budget)].filter(Boolean).join(', ')
}

// AI эълонни танлайди ва сабабини ёзади; ном ва нархни сервер базадан қўяди — йўқ товарни кўрсата олмайди.
// → { best, why, alt, altWhy, tip } (id'лар фақат рўйхатдан) ёки null (жавоб тушунарсиз).
export function readPick(text, listings) {
  let raw
  try { raw = JSON.parse(text.slice(text.indexOf('{'), text.lastIndexOf('}') + 1)) } catch { return null }
  if (!raw || typeof raw !== 'object') return null
  const find = (id) => listings.find((l) => String(l.id) === String(id || ''))
  const line = (v, max) => String(v ?? '').replace(/[*#`]/g, '').replace(/\s+/g, ' ').trim().slice(0, max)
  // Изоҳдаги ҳар бир сон эълоннинг ўзида ёзилган бўлиши шарт, акс ҳолда изоҳ ташланади.
  const reason = (v, l) => {
    const said = line(v, 260)
    const own = new Set(JSON.stringify([l.profession, l.description, l.attrs, l.rooms, l.area, l.car_brand, l.car_model, l.car_year, l.car_mileage]).match(/\d+/g) || [])
    return (said.match(/\d+/g) || []).every((n) => own.has(n)) ? said : ''
  }
  const best = find(raw.best)
  // Бўш best — «мос эълон йўқ»; рўйхатда йўқ id — бузуқ жавоб (кейинги AI ёки оддий рўйхат ишлайди).
  if (!best) return raw.best ? null : { best: null }
  const alt = find(raw.alt)
  const tip = line(raw.tip, 160)
  return {
    best, why: reason(raw.why, best),
    alt: alt && alt !== best ? alt : null, altWhy: alt ? reason(raw.altWhy, alt) : '',
    tip: /\d/.test(tip) ? '' : tip,
  }
}

// AI'га юбориладиган қисқа кўриниш (исм, телефон ва расмсиз).
export function forAI(listings) {
  return listings.map(({ shop, shop_id, created_at, som, likes_count, verified, description, attrs, ...l }) => ({
    ...Object.fromEntries(Object.entries(l).filter(([, v]) => v !== null && v !== '' && v !== 0)),
    ...(l.currency === '$' && som ? { price_som: som } : {}),
    ...(attrs && Object.keys(attrs).length ? { attrs } : {}),
    ...(shop?.verified ? { verified_shop: shop.name } : {}),
    posted: String(created_at || '').slice(0, 10),
    description: String(description || '').slice(0, 200),
  }))
}
