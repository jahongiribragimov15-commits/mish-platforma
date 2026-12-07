// Дўконга обуна: обуначилар рўйхати ва @mish_authbot орқали Telegram хабарномаси.
import { supaFetch, tg } from '@/lib/telegramServer'
import { listingSummary } from './publicSeo'
import { rateLimit, secureServer } from './session'

export const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
export const LANGS = ['lat', 'cyr', 'ru', 'en']

const MAX_SENDS = 1000                 // битта воқеа учун кўпи билан
const SHOP_PAUSE = 3 * 3600 * 1000     // бир дўкон обуначиларини 3 соатда бир марта безовта қилади
const enc = encodeURIComponent
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
const quote = (v) => `"${String(v).replace(/["\\]/g, '')}"`

export const notReady = (text) => /PGRST205|42P01|42703|PGRST204|schema cache|does not exist/i.test(text || '')

export async function followRows(path, options) {
  const r = await supaFetch(path, options)
  if (!r?.ok) {
    const text = r ? await r.text().catch(() => '') : ''
    throw new Error(notReady(text) ? 'subs_not_ready' : 'db_error')
  }
  const text = await r.text().catch(() => '')
  try { return text ? JSON.parse(text) : [] } catch { return [] }
}

// Дўконнинг жорий обуначилар сони (устун ҳали йўқ бўлса — 0).
export async function subscriberCount(shopId) {
  const r = await supaFetch(`/shops?id=eq.${shopId}&select=subscribers_count&limit=1`)
  if (!r?.ok) return 0
  const [row] = await r.json().catch(() => [])
  return Number(row?.subscribers_count) || 0
}

const TEXT = {
  lat: {
    story: (n) => `🔥 «${n}» do'koni yangi istoriya joyladi`,
    product: (n) => `🛍 «${n}» do'konida yangi tovar`,
    viewStory: "👀 Istoriyani ko'rish",
    viewProduct: "👀 Tovarni ko'rish",
    stop: '🔕 Obunani bekor qilish',
  },
  cyr: {
    story: (n) => `🔥 «${n}» дўкони янги история жойлади`,
    product: (n) => `🛍 «${n}» дўконида янги товар`,
    viewStory: '👀 Историяни кўриш',
    viewProduct: '👀 Товарни кўриш',
    stop: '🔕 Обунани бекор қилиш',
  },
  ru: {
    story: (n) => `🔥 Магазин «${n}» опубликовал новую историю`,
    product: (n) => `🛍 Новый товар в магазине «${n}»`,
    viewStory: '👀 Смотреть историю',
    viewProduct: '👀 Смотреть товар',
    stop: '🔕 Отписаться',
  },
  en: {
    story: (n) => `🔥 «${n}» posted a new story`,
    product: (n) => `🛍 New item at «${n}»`,
    viewStory: '👀 View story',
    viewProduct: '👀 View item',
    stop: '🔕 Unfollow',
  },
}

// kind: 'story' — янги история;  'product' — янги товар (listings жадвалидаги қатор).
export async function notifyFollowers(shop, kind, item, origin) {
  if (!secureServer() || !shop?.id || shop.hidden || !origin) return 0
  // Кетма-кет 10 та товар қўшилса ҳам обуначига битта хабар боради.
  if (!(await rateLimit(`follow-notify:${kind}:${shop.id}`, 1, SHOP_PAUSE))) return 0

  const subs = []
  for (let page = 0; page < MAX_SENDS / 500; page++) {
    const part = await followRows(`/shop_subscriptions?shop_id=eq.${shop.id}&select=user_key,lang&order=created_at.asc&offset=${page * 500}&limit=500`)
    subs.push(...part.filter((s) => s.user_key !== shop.owner_key))
    if (part.length < 500) break
  }
  if (!subs.length) return 0

  const chats = new Map()
  for (let i = 0; i < subs.length; i += 100) {
    const list = subs.slice(i, i + 100).map((s) => quote(s.user_key)).join(',')
    const part = await followRows(`/profiles?uid=in.${enc(`(${list})`)}&telegram_id=not.is.null&select=uid,telegram_id`)
    for (const p of part) chats.set(p.uid, p.telegram_id)
  }

  const url = kind === 'story' ? `${origin}/shop/${shop.slug}?story=1` : `${origin}/listing/${item.id}`
  let body = []
  if (kind === 'product') {
    const s = listingSummary(item)
    body = [s.title, s.price && '💰 ' + s.price, s.place && '📍 ' + s.place]
  } else {
    body = [item?.price && '🏷 ' + item.price, item?.caption]
  }

  const queue = subs.filter((s) => chats.has(s.user_key))
  let sent = 0
  // Telegram чеклови: сонияда ~30 хабар.
  for (let i = 0; i < queue.length; i += 25) {
    if (i) await sleep(1100)
    await Promise.all(queue.slice(i, i + 25).map(async (sub) => {
      // Кўп дўконга обуна бўлган одам ҳам безовта бўлмасин: соатига 12 тагача.
      if (!(await rateLimit('follow:' + sub.user_key, 12, 3600000))) return
      const L = TEXT[sub.lang] || TEXT.lat
      const keyboard = [
        [{ text: kind === 'story' ? L.viewStory : L.viewProduct, url }],
        [{ text: L.stop, callback_data: 'unfollow:' + shop.id }],
      ]
      // Telegram localhost ҳаволали тугмани рад этади.
      if (!url.startsWith('https://')) keyboard.shift()
      const r = await tg('sendMessage', {
        chat_id: chats.get(sub.user_key),
        text: [L[kind](shop.name), '', ...body.filter(Boolean), '', url].join('\n').replace(/\n{3,}/g, '\n\n'),
        reply_markup: { inline_keyboard: keyboard },
        disable_web_page_preview: kind === 'product' ? false : true,
      })
      if (r?.ok) sent++
    }))
  }
  return sent
}

// Ботдаги «Обунани бекор қилиш» тугмаси: шу Telegram'га боғланган аккаунт(лар)нинг обунаси.
export async function removeFollowByTelegram(shopId, telegramId) {
  if (!UUID_RE.test(shopId) || !telegramId) return false
  const owners = await followRows(`/profiles?telegram_id=eq.${enc(String(telegramId))}&select=uid&limit=10`)
  if (!owners.length) return false
  const list = owners.map((p) => quote(p.uid)).join(',')
  await followRows(`/shop_subscriptions?shop_id=eq.${shopId}&user_key=in.${enc(`(${list})`)}`, { method: 'DELETE' })
  return true
}
