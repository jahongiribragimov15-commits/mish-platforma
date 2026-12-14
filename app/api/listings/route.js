import { after } from 'next/server'
import { supaFetch, supaConfig, siteOrigin } from '@/lib/telegramServer'
import { notifyMatches } from '@/lib/server/alerts'
import { notifyFollowers } from '@/lib/server/follows'
import { SITE_URL } from '@/lib/siteUrl'
import { getIdentity, rateLimit, fail, secureServer } from '@/lib/server/session'
import { buildRow, insertWithFallback } from '@/lib/server/listingRow'
import { cleanupExpiredUrgent } from '@/lib/server/cleanup'
import { findShop, isAdmin } from '@/lib/server/shops'
import { queryListings } from '@/lib/server/query'
import { storeImages } from '@/lib/server/images'
import { getProfile } from '@/lib/server/profiles'

export const dynamic = 'force-dynamic'
// Обуначиларга хабар жавобдан кейин юборилади — унга қўшимча вақт.
export const maxDuration = 60

// Рўйхат: фильтр + 12 тадан саҳифалаш.  ?mine=1 — ўзимники;  ?admin=1 — барчаси (эга).
export async function GET(req) {
  if (!supaConfig().ok) return fail('not_configured', 503)
  const q = new URL(req.url).searchParams
  const scope = {}
  if (q.get('mine')) {
    const identity = await getIdentity(req)
    if (!identity) return fail(secureServer() ? 'auth' : 'not_configured', secureServer() ? 401 : 503)
    scope.ownerKey = identity.uid
    scope.authId = identity.authId
  } else if (q.get('admin')) {
    if (!(await isAdmin(req, await getIdentity(req)))) return fail('forbidden', 403)
    scope.admin = true
  }
  const r = await queryListings(q, scope).catch(() => ({ error: 'db_error' }))
  if (r.error) return fail(r.error, 502)
  // Очиқ рўйхат ҳамма учун бир хил: Vercel CDN уни 15 сония сақлайди, кейинги 60 сонияда эскисини бериб,
  // орқада янгилайди. Шахсий (mine) ва админ рўйхатлари кешланмайди.
  const headers = { 'Cache-Control': scope.ownerKey || scope.admin ? 'private, no-store' : 'public, s-maxage=15, stale-while-revalidate=60' }
  return Response.json({ ok: true, listings: r.rows, total: r.total, page: r.page, pages: r.pages }, { headers })
}

// Эълонни сақлаш. Барча кириш усуллари (Gmail, Google, Telegram, телефон) учун ишлайди.
export async function POST(req) {
  const { url, anonKey, ok } = supaConfig()
  if (!ok) return fail('not_configured', 503)

  const identity = await getIdentity(req)
  if (!identity) return fail(secureServer() ? 'auth' : 'not_configured', secureServer() ? 401 : 503)
  if (!(await rateLimit('post:' + identity.uid, 10, 60000))) return fail('too_many', 429)
  // Админ шикоят бўйича блоклаган фойдаланувчи эълон бера олмайди.
  if ((await getProfile(identity.uid).catch(() => null))?.blocked) return fail('banned', 403)

  let body
  try { body = await req.json() } catch { return fail('bad_input') }
  const { row, error } = buildRow(body?.listing, identity)
  if (error) return fail(error)

  // Дўкон товари: фақат дўкон эгаси қўша олади.
  const shopId = String(body.listing.shopId || '')
  let shop = null
  if (shopId) {
    if (!secureServer()) return fail('not_configured', 503)
    if (!/^[0-9a-f-]{36}$/i.test(shopId)) return fail('bad_input')
    const r = await findShop(`id=eq.${shopId}&owner_key=eq.${encodeURIComponent(identity.uid)}`)
    if (r.error) return r.error
    if (!r.shop) return fail('forbidden', 403)
    shop = r.shop
    row.shop_id = shopId
    // Тасдиқланган дўкон товари муддатсиз, бошқа дўконники бир йил фаол туради.
    if (!row.urgent) row.expires_at = shop.verified ? null : new Date(Date.now() + 365 * 86400000).toISOString()
  }

  row.images = await storeImages('images', identity.uid, row.images)

  // Service role бўлса сервер ёзади; бўлмаса фойдаланувчининг ўз Supabase токени билан.
  const send = (data) => {
    const init = { method: 'POST', headers: { Prefer: 'return=representation' }, body: JSON.stringify(data) }
    if (secureServer()) return supaFetch('/listings', init)
    return fetch(url + '/rest/v1/listings', {
      ...init,
      cache: 'no-store',
      headers: { ...init.headers, apikey: anonKey, Authorization: 'Bearer ' + identity.token, 'Content-Type': 'application/json' },
    })
  }

  const result = await insertWithFallback(row, send).catch(() => ({ error: 'db_error' }))
  if (result.error) return fail(result.error, 502, { code: result.code })
  // Тозалаш жавобни кутдирмайди: жавоб юборилгандан кейин ишлайди.
  after(() => cleanupExpiredUrgent().catch((e) => console.error('cleanup', e?.message)))
  const origin = siteOrigin(req) || SITE_URL
  after(() => notifyMatches(result.saved, origin).catch((e) => console.error('alerts', e?.message)))
  if (shop && !result.saved?.hidden) after(() => notifyFollowers(shop, 'product', result.saved, origin).catch((e) => console.error('follows', e?.message)))
  return Response.json({ ok: true, listing: result.saved })
}
