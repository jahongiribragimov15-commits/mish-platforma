import { supaFetch, supaConfig } from '@/lib/telegramServer'
import { getIdentity, rateLimit, fail, secureServer } from '@/lib/server/session'
import { buildRow, insertWithFallback } from '@/lib/server/listingRow'
import { cleanupExpiredUrgent } from '@/lib/server/cleanup'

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
