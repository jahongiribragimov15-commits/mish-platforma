// Сақланган қидирувлар: мос эълон жойланганда @mish_authbot Telegram'га хабар юборади.
import crypto from 'crypto'
import { supaFetch, tg } from '@/lib/telegramServer'
import { LISTING_TYPES } from '@/lib/categories'
import { attrFields } from '@/lib/attrs'
import { makeT } from '@/lib/i18n'
import { listingFilters } from './query'
import { listingSummary } from './publicSeo'
import { getProfile } from './profiles'
import { clip, rateLimit, secureServer } from './session'

export const MAX_ALERTS = 10
const LANGS = ['lat', 'cyr', 'ru', 'en']
const KEYS = ['q', 'region', 'district', 'group', 'profession', 'brand', 'model', 'fuel', 'gear', 'yearMin', 'mileageMax', 'roomsMin', 'areaMin', 'priceMin', 'priceMax', 'rent', 'range', 'urgent']
const MAX_SENDS = 500                 // битта эълон учун кўпи билан
const enc = encodeURIComponent
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))

export async function alertRows(path, options) {
  const r = await supaFetch(path, options)
  if (!r?.ok) {
    const text = r ? await r.text().catch(() => '') : ''
    const err = new Error(/PGRST205|42P01|schema cache/i.test(text) ? 'v11_not_ready' : 'db_error')
    err.status = r?.status
    throw err
  }
  return r.status === 204 ? [] : r.json().catch(() => [])
}

// Браузердан келган филтрлардан фақат таниш калитлар олинади.
export function cleanSearch(input, lang) {
  const src = input && typeof input === 'object' ? input : {}
  const params = {}
  const types = clip(src.type, 60).split(',').filter((x) => LISTING_TYPES.includes(x))
  if (types.length) params.type = types.join(',')
  const keys = [...KEYS, ...(types.length ? attrFields(types[0]).map((f) => 'a_' + f.key) : [])]
  for (const k of keys) {
    const v = src[k] === true ? '1' : src[k] === false ? '' : clip(src[k], 60)
    if (v) params[k] = v
  }
  // Бўлим ҳам, қидирув сўзи ҳам йўқ бўлса — ҳамма эълонга обуна бўлиб қолмасин.
  if (!params.type && !(params.q && params.q.length >= 2)) return null

  const sorted = Object.fromEntries(Object.keys(params).sort().map((k) => [k, params[k]]))
  const code = LANGS.includes(lang) ? lang : 'lat'
  return {
    params: sorted,
    params_key: crypto.createHash('sha256').update(JSON.stringify(sorted)).digest('hex'),
    types,
    region: params.region || null,
    lang: code,
    label: searchLabel(sorted, code),
  }
}

const SECTION = { work: 'tabWork', employer: 'tabWork', house: 'tabHouse', market: 'catMarket', auto: 'catAuto', build: 'catBuild', service: 'catService' }

function searchLabel(p, lang) {
  const t = makeT(lang)
  const section = p.type ? t(SECTION[p.type.split(',')[0]]) : ''
  const price = p.priceMin || p.priceMax ? `${p.priceMin || '0'}–${p.priceMax || '∞'}` : ''
  const rooms = p.roomsMin ? `${p.roomsMin}+ ${t('roomsWord')}` : ''
  return clip([section, p.q && `«${p.q}»`, p.profession, p.brand, p.model, p.district || p.region, rooms, price].filter(Boolean).join(' · '), 120)
}

const TEXT = {
  lat: ['🔔 Qidiruvingizga mos yangi e’lon', '👀 E’lonni ko’rish', '🔕 Obunani bekor qilish'],
  cyr: ['🔔 Қидирувингизга мос янги эълон', '👀 Эълонни кўриш', '🔕 Обунани бекор қилиш'],
  ru: ['🔔 Новое объявление по вашему поиску', '👀 Открыть объявление', '🔕 Отписаться'],
  en: ['🔔 A new listing matches your search', '👀 View listing', '🔕 Unsubscribe'],
}

// Қидирув билан айнан бир хил филтрлар янги эълонга базада қўлланади.
async function matches(params, id) {
  const filters = listingFilters(new URLSearchParams(params))
  const r = await supaFetch(`/listings?select=id&limit=1&id=eq.${enc(id)}&${filters.join('&')}`)
  return !!r?.ok && (await r.json()).length > 0
}

export async function notifyMatches(listing, origin) {
  if (!secureServer() || !listing?.id || listing.hidden) return 0
  const region = listing.region ? `or(region.is.null,region.eq."${String(listing.region).replace(/["\\]/g, '')}")` : 'region.is.null'
  const filter = `and=${enc(`(or(types.cs.{${listing.type}},types.eq.{}),${region})`)}`

  const subs = []
  for (let page = 0; page < 20; page++) {
    const part = await alertRows(`/saved_searches?select=id,uid,params,params_key,lang,label&${filter}&order=created_at.asc&offset=${page * 1000}&limit=1000`)
    subs.push(...part)
    if (part.length < 1000) break
  }

  const checked = new Map()           // бир хил қидирув базадан бир марта сўралади
  const targets = new Map()           // бир одамга бир эълон ҳақида бир марта
  for (const s of subs) {
    if (s.uid === listing.owner_key || targets.has(s.uid)) continue
    if (!checked.has(s.params_key)) checked.set(s.params_key, await matches(s.params, listing.id).catch(() => false))
    if (checked.get(s.params_key)) targets.set(s.uid, s)
    if (targets.size >= MAX_SENDS) break
  }
  if (!targets.size) return 0

  const uids = [...targets.keys()]
  const chats = new Map()
  for (let i = 0; i < uids.length; i += 100) {
    const list = uids.slice(i, i + 100).map((u) => `"${u.replace(/["\\]/g, '')}"`).join(',')
    const part = await alertRows(`/profiles?uid=in.${enc(`(${list})`)}&telegram_id=not.is.null&select=uid,telegram_id`)
    for (const p of part) chats.set(p.uid, p.telegram_id)
  }

  const s = listingSummary(listing)
  const url = `${origin}/listing/${listing.id}`
  const queue = uids.filter((u) => chats.has(u))
  let sent = 0
  // Telegram чеклови: сонияда ~30 хабар.
  for (let i = 0; i < queue.length; i += 25) {
    if (i) await sleep(1100)
    await Promise.all(queue.slice(i, i + 25).map(async (uid) => {
      const sub = targets.get(uid)
      // Кўп эълон ташлаб обуначиларни безовта қилиб бўлмайди: соатига 20 тагача.
      if (!(await rateLimit('alert:' + uid, 20, 3600000))) return
      const [head, view, stop] = TEXT[sub.lang] || TEXT.lat
      const keyboard = [[{ text: view, url }], [{ text: stop, callback_data: 'unsub:' + sub.id }]]
      // Telegram localhost ҳаволали тугмани рад этади.
      if (!url.startsWith('https://')) keyboard.shift()
      const r = await tg('sendMessage', {
        chat_id: chats.get(uid),
        text: [head, sub.label, '', s.title, '💰 ' + s.price, s.place && '📍 ' + s.place, '', url].filter((x) => x !== false && x !== undefined && x !== null).join('\n'),
        reply_markup: { inline_keyboard: keyboard },
      })
      if (r?.ok) sent++
    }))
  }
  return sent
}

// Ботдаги «Обунани бекор қилиш» тугмаси: фақат обуна эгасининг Telegram'идан.
export async function removeAlertByTelegram(id, telegramId) {
  if (!/^[0-9a-f-]{36}$/i.test(id) || !telegramId) return false
  const [sub] = await alertRows(`/saved_searches?id=eq.${id}&select=uid&limit=1`)
  if (!sub) return true
  const profile = await getProfile(sub.uid)
  if (String(profile?.telegram_id) !== String(telegramId)) return false
  await alertRows(`/saved_searches?id=eq.${id}`, { method: 'DELETE' })
  return true
}
