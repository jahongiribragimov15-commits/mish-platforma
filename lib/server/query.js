// Эълонларни серверда қидириш, фильтрлаш ва 12 тадан саҳифалаш.
import { supaFetch } from '@/lib/telegramServer'
import { attrFields } from '@/lib/attrs'
import { LISTING_TYPES, FUEL_TYPES, TRANSMISSIONS } from '@/lib/categories'
import { groupItems } from '@/lib/professions'
import { toCyrillic } from '@/lib/translit'
import { toLatin } from '@/lib/translitLatin'
import { PAGE_SIZE } from '@/lib/shops'
import { clip, isId } from './session'

const enc = encodeURIComponent
const quoted = (v) => '"' + String(v).replace(/["\\]/g, '') + '"'
const list = (values) => enc('(' + values.map(quoted).join(',') + ')')
const isUuid = (v) => /^[0-9a-f-]{36}$/i.test(v)

export function searchText(v) {
  return clip(v, 60).replace(/[%*,()\\"'.:]/g, ' ').replace(/\s+/g, ' ').trim()
}

// q — URLSearchParams. scope: { admin, ownerKey, authId }
export function listingFilters(q, scope = {}, { top = false } = {}) {
  const parts = []
  const and = []
  const num = (key) => {
    const n = Number(q.get(key))
    return q.get(key) && Number.isFinite(n) && n >= 0 ? n : null
  }
  const eq = (key, column = key) => {
    const v = clip(q.get(key), 80)
    if (v) parts.push(`${column}=eq.${enc(v)}`)
  }

  const types = clip(q.get('type'), 60).split(',').filter((t) => LISTING_TYPES.includes(t))
  if (types.length === 1) parts.push('type=eq.' + types[0])
  else if (types.length) parts.push(`type=in.(${types.join(',')})`)

  const ids = clip(q.get('ids'), 4000).split(',').filter(isId).slice(0, 100)
  if (q.has('ids')) parts.push(`id=in.${list(ids.length ? ids : ['-'])}`)

  const shop = q.get('shop')
  if (shop && isUuid(shop)) parts.push('shop_id=eq.' + shop)
  else if (q.get('noshop')) parts.push('shop_id=is.null')

  if (scope.ownerKey) {
    const own = [`owner_key.eq.${scope.ownerKey}`]
    if (scope.authId) own.push(`owner_auth_id.eq.${scope.authId}`)
    and.push(`or(${own.join(',')})`)
    // «Менинг эълонларим»: фаол ва архив (муддати тугаган) алоҳида. Шошилинч эълон архивга тушмайди.
    const now = new Date().toISOString()
    if (q.get('state') === 'archive') parts.push('urgent=not.is.true', 'expires_at=lte.' + now)
    else if (q.get('state') === 'active') and.push(`or(urgent.is.true,expires_at.is.null,expires_at.gt.${now})`)
  } else if (!scope.admin) {
    // Оммавий рўйхат: яширилмаган ва муддати ўтмаган.
    const now = new Date().toISOString()
    parts.push('hidden=eq.false')
    and.push(`or(expires_at.is.null,expires_at.gt.${now})`, `or(urgent_expires_at.is.null,urgent_expires_at.gt.${now})`)
  }

  eq('region')
  eq('district')
  eq('profession')
  eq('brand', 'car_brand')
  eq('model', 'car_model')
  // «Шошилинч» филтрида бепул TOP'даги эълонлар ҳам чиқади.
  if (q.get('urgent')) {
    if (top) and.push(`or(urgent.eq.true,top_until.gt.${new Date().toISOString()})`)
    else parts.push('urgent=eq.true')
  }

  const rent = q.get('rent')
  if (rent === 'rent') parts.push('rent_type=in.(daily,monthly)')
  else if (['daily', 'monthly', 'sale'].includes(rent)) parts.push('rent_type=eq.' + rent)

  const group = groupItems(q.get('group'))
  if (group.length) parts.push('profession=in.' + list(group))

  const min = num('priceMin')
  const max = num('priceMax')
  const jobs = types.length > 0 && types.every((t) => t === 'work' || t === 'employer')
  // Маош диапазони: «гача» қиймати ҳам ҳисобга олинади.
  if (min !== null) {
    if (jobs && q.get('range')) and.push(`or(price.gte.${min},price_max.gte.${min})`)
    else parts.push('price=gte.' + min)
  }
  if (max !== null) parts.push('price=lte.' + max)

  if (['$', "so'm"].includes(q.get('cur'))) parts.push('currency=eq.' + enc(q.get('cur')))

  if (FUEL_TYPES.includes(q.get('fuel'))) parts.push('car_fuel=eq.' + q.get('fuel'))
  if (TRANSMISSIONS.includes(q.get('gear'))) parts.push('car_transmission=eq.' + q.get('gear'))
  if (num('yearMin') !== null) parts.push('car_year=gte.' + num('yearMin'))
  if (num('mileageMax') !== null) parts.push('car_mileage=lte.' + num('mileageMax'))
  if (num('roomsMin') !== null) parts.push('rooms=gte.' + num('roomsMin'))
  if (num('areaMin') !== null) parts.push('area=gte.' + num('areaMin'))

  for (const type of types.slice(0, 1)) {
    for (const f of attrFields(type)) {
      const v = q.get('a_' + f.key)
      if (!v) continue
      if (f.kind === 'bool') parts.push(`attrs->>${f.key}=eq.true`)
      else if (f.kind === 'select' && f.options.some((o) => o.v === v)) parts.push(`attrs->>${f.key}=eq.${enc(v)}`)
    }
  }

  const text = searchText(q.get('q'))
  if (text) {
    const variants = [...new Set([text, toCyrillic(text), toLatin(text.toLowerCase()), text.replace(/mish/gi, 'miş')])]
    const columns = ['name', 'profession', 'description', 'district', 'region', 'car_brand', 'car_model']
    and.push(`or(${variants.flatMap((v) => columns.map((c) => `${c}.ilike.*${v}*`)).join(',')})`)
  }

  if (q.get('map')) parts.push('latitude=not.is.null')
  if (and.length) parts.push('and=' + enc(`(${and.join(',')})`))
  return parts
}

const ORDERS = { cheap: 'price.asc,created_at.desc', expensive: 'price.desc,created_at.desc', new: 'urgent.desc,created_at.desc' }
// Муддати ўтган TOP'ни cleanup бўшатади, шунинг учун бўш бўлмаган қиймат — фаол TOP.
const TOP_ORDER = 'top_until.desc.nullslast,'

// Дўкон маълумоти эълон билан битта сўровда олинади (PostgREST embedding, listings.shop_id → shops.id).
const SHOP_EMBED = 'shop:shops(id,slug,name,verified,hidden)'

// Дўкон номи ва тасдиқ белгиси; яширилган дўкон товарлари очиқ рўйхатдан чиқарилади.
function shapeShops(rows, publicOnly) {
  return rows
    .filter((r) => !publicOnly || !r.shop_id || (r.shop && !r.shop.hidden))
    .map(({ shop, ...r }) => (shop ? { ...r, shop: { id: shop.id, slug: shop.slug, name: shop.name, verified: !!shop.verified } } : r))
}

// Захира йўл: embedding ишламаса (supabase_shops.sql ҳали ишламаган), дўконлар алоҳида сўровда олинади.
async function attachShops(rows, publicOnly) {
  const ids = [...new Set(rows.map((r) => r.shop_id).filter(Boolean))]
  if (!ids.length) return rows
  const res = await supaFetch(`/shops?id=in.(${ids.join(',')})&select=id,slug,name,verified,hidden`)
  if (!res?.ok) return rows
  const map = new Map((await res.json()).map((s) => [s.id, s]))
  return shapeShops(rows.map((r) => ({ ...r, shop: map.get(r.shop_id) || null })), publicOnly)
}

export async function queryListings(q, scope = {}) {
  const map = !!q.get('map')
  const size = map ? 300 : PAGE_SIZE
  const page = map ? 1 : Math.min(2000, Math.max(1, Math.round(Number(q.get('page')) || 1)))
  const select = map ? 'id,type,price,currency,rooms,district,region,phone,latitude,longitude' : '*'
  const sort = ORDERS[q.get('sort')] || ORDERS.new
  let top = true
  let noShopColumn = false
  // Харита рўйхатида дўкон керак эмас.
  let embed = !map
  const run = () => {
    let parts = listingFilters(q, scope, { top })
    if (noShopColumn) parts = parts.filter((p) => p !== 'shop_id=is.null')
    const order = top && sort === ORDERS.new ? TOP_ORDER + sort : sort
    const columns = embed ? `${select},${SHOP_EMBED}` : select
    return supaFetch(
      `/listings?${[`select=${columns}`, 'order=' + order, `offset=${(page - 1) * size}`, `limit=${size}`, ...parts].join('&')}`,
      { headers: { Prefer: 'count=exact' } }
    )
  }
  let res = await run()
  for (let retry = 0; res && !res.ok && res.status !== 416; retry++) {
    const text = await res.text().catch(() => '')
    // supabase_v11.sql / supabase_shops.sql ҳали ишламаган бўлса, ўша устунсиз қайта уринамиз.
    if (top && /top_until/.test(text) && retry < 2) top = false
    else if (embed && /relationship|'shops'/.test(text)) embed = false
    else if (/shop_id/.test(text) && q.get('noshop') && !noShopColumn) noShopColumn = true
    else if (/attrs|price_max/.test(text)) return { error: 'v8_not_ready' }
    else { console.error('listings query', res.status, text.slice(0, 200)); return { error: 'db_error' } }
    res = await run()
  }
  if (res?.status === 416) return { rows: [], total: 0, page, pages: 1 }
  if (!res?.ok) return { error: 'db_error' }
  const rows = await res.json()
  const total = Number((res.headers.get('content-range') || '').split('/')[1]) || (page - 1) * size + rows.length
  const publicOnly = !scope.admin && !scope.ownerKey
  return {
    rows: embed ? shapeShops(rows, publicOnly) : await attachShops(rows, publicOnly),
    total,
    page,
    pages: Math.max(1, Math.ceil(total / size)),
  }
}
