// Қидирув тизимлари ва Telegram preview учун очиқ маълумот (фақат сервер).
//   undefined — база жавоб бермади;  null — бундай саҳифа йўқ ёки яширилган.
import { cache } from 'react'
import { supaFetch, supaConfig } from '@/lib/telegramServer'
import { fromRow } from '@/lib/fromRow'
import { makeT } from '@/lib/i18n'
import { formatPrice } from '@/lib/format'
import { listingTitle } from '@/lib/listingTitle'
import { SLUG_RE } from '@/lib/shops'
import { listingFilters } from './query'
import { isId } from './session'

const t = makeT('lat')
const oneLine = (v) => String(v || '').replace(/\s+/g, ' ').trim()
const short = (v, max) => (v.length > max ? v.slice(0, max - 1).trimEnd() + '…' : v)

async function first(path) {
  if (!supaConfig().ok) return undefined
  const r = await supaFetch(path).catch(() => null)
  if (!r?.ok) return undefined
  return (await r.json())[0] || null
}

export const getListingRow = cache(async (id) => {
  if (!isId(id)) return null
  const filters = listingFilters(new URLSearchParams({ ids: id }))
  const row = await first(`/listings?select=*&limit=1&${filters.join('&')}`)
  if (!row?.shop_id) return row
  // Яширилган дўкон товари preview'да ҳам кўринмайди.
  const shop = await first(`/shops?id=eq.${row.shop_id}&select=hidden&limit=1`)
  return shop?.hidden ? null : row
})

export const getShopRow = cache(async (slug) => {
  if (!SLUG_RE.test(slug)) return null
  return first(`/shops?slug=eq.${slug}&hidden=eq.false&select=slug,name,category,description,address,hours,logo,banner&limit=1`)
})

function priceText(l) {
  if (!l.price) return 'Kelishiladi'
  const from = formatPrice(l.price, l.currency)
  return l.priceMax > l.price ? `${from} – ${formatPrice(l.priceMax, l.currency)}` : from
}

export function listingSummary(row) {
  const l = fromRow(row)
  const title = oneLine(listingTitle(l, t))
  const price = priceText(l)
  const place = [l.district, l.region].filter(Boolean).join(', ')
  const text = oneLine(l.desc)
  return {
    title,
    price,
    place,
    text: short(text, 600),
    headline: short(`${title} — ${price}`, 90),
    description: short([price, place && '📍 ' + place, text].filter(Boolean).join(' · '), 200),
  }
}

export function shopSummary(s) {
  const category = t('shopCat_' + s.category)
  const text = oneLine(s.description)
  return {
    title: oneLine(s.name),
    price: '',
    place: oneLine(s.address),
    text: short(text, 600),
    headline: short(`${oneLine(s.name)} — onlayn do'kon`, 90),
    description: short([category, s.address && '📍 ' + oneLine(s.address), text].filter(Boolean).join(' · '), 200),
  }
}
