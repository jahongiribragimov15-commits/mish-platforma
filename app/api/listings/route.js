import { supaFetch, supaConfig } from '@/lib/telegramServer'
import { getIdentity, rateLimit, fail, secureServer } from '@/lib/server/session'
import { buildRow, insertWithFallback } from '@/lib/server/listingRow'
import { cleanupExpiredUrgent } from '@/lib/server/cleanup'
import { findShop } from '@/lib/server/shops'

// Эълонни сақлаш. Барча кириш усуллари (Gmail, Google, Telegram, телефон) учун ишлайди.
export async function POST(req) {
  const { url, anonKey, ok } = supaConfig()
  if (!ok) return fail('not_configured', 503)

  const identity = await getIdentity(req)
  if (!identity) return fail(secureServer() ? 'auth' : 'not_configured', secureServer() ? 401 : 503)
  if (!rateLimit('post:' + identity.uid, 10, 60000)) return fail('too_many', 429)

  let body
  try { body = await req.json() } catch { return fail('bad_input') }
  const { row, error } = buildRow(body?.listing, identity)
  if (error) return fail(error)

  // Дўкон товари: фақат дўкон эгаси қўша олади.
  const shopId = String(body.listing.shopId || '')
  if (shopId) {
    if (!secureServer()) return fail('not_configured', 503)
    if (!/^[0-9a-f-]{36}$/i.test(shopId)) return fail('bad_input')
    const r = await findShop(`id=eq.${shopId}&owner_key=eq.${encodeURIComponent(identity.uid)}`)
    if (r.error) return r.error
    if (!r.shop) return fail('forbidden', 403)
    row.shop_id = shopId
    // Дўкон товарлари бир йил фаол туради.
    if (!row.urgent) row.expires_at = new Date(Date.now() + 365 * 86400000).toISOString()
  }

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
  await cleanupExpiredUrgent()
  return Response.json({ ok: true, listing: result.saved })
}
