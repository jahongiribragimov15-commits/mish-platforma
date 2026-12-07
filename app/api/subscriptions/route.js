import { supaConfig, supaFetch } from '@/lib/telegramServer'
import { getIdentity, fail, rateLimit, secureServer } from '@/lib/server/session'
import { followRows, subscriberCount, UUID_RE, LANGS } from '@/lib/server/follows'

export const dynamic = 'force-dynamic'

const enc = encodeURIComponent

const failWith = (e) => (e.message === 'subs_not_ready' ? fail('subs_not_ready', 503) : fail('db_error', 502))

// Мен обуна бўлган дўконлар (id рўйхати).
export async function GET(req) {
  if (!supaConfig().ok) return Response.json({ ok: true, shops: [] })
  const identity = await getIdentity(req).catch(() => null)
  if (!identity) return Response.json({ ok: true, shops: [] })
  try {
    const list = await followRows(`/shop_subscriptions?user_key=eq.${enc(identity.uid)}&select=shop_id&order=created_at.desc&limit=1000`)
    return Response.json({ ok: true, shops: list.map((x) => x.shop_id) })
  } catch (e) {
    return Response.json({ ok: true, shops: [], notReady: e.message === 'subs_not_ready' })
  }
}

// Обуна бўлиш: { shopId, lang }.
export async function POST(req) {
  if (!secureServer()) return fail('not_configured', 503)
  const identity = await getIdentity(req)
  if (!identity) return fail('auth', 401)
  if (!(await rateLimit('follow-btn:' + identity.uid, 40, 60000))) return fail('too_many', 429)
  const b = await req.json().catch(() => ({}))
  const shopId = String(b.shopId || '')
  if (!UUID_RE.test(shopId)) return fail('bad_input')
  try {
    const [shop] = await followRows(`/shops?id=eq.${shopId}&select=id,owner_key,hidden&limit=1`)
    if (!shop || shop.hidden) return fail('not_found', 404)
    if (shop.owner_key === identity.uid) return fail('own_shop')
    const res = await supaFetch('/shop_subscriptions', {
      method: 'POST',
      headers: { Prefer: 'resolution=ignore-duplicates,return=minimal' },
      body: JSON.stringify({ shop_id: shopId, user_key: identity.uid, lang: LANGS.includes(b.lang) ? b.lang : 'lat' }),
    })
    if (!res?.ok) {
      const text = await res?.text().catch(() => '')
      throw new Error(/PGRST205|42P01|schema cache|does not exist/i.test(text || '') ? 'subs_not_ready' : 'db_error')
    }
    return Response.json({ ok: true, following: true, count: await subscriberCount(shopId) })
  } catch (e) {
    return failWith(e)
  }
}

// Обунани бекор қилиш: ?shopId=
export async function DELETE(req) {
  if (!secureServer()) return fail('not_configured', 503)
  const identity = await getIdentity(req)
  if (!identity) return fail('auth', 401)
  if (!(await rateLimit('follow-btn:' + identity.uid, 40, 60000))) return fail('too_many', 429)
  const shopId = new URL(req.url).searchParams.get('shopId') || ''
  if (!UUID_RE.test(shopId)) return fail('bad_input')
  try {
    await followRows(`/shop_subscriptions?shop_id=eq.${shopId}&user_key=eq.${enc(identity.uid)}`, { method: 'DELETE' })
    return Response.json({ ok: true, following: false, count: await subscriberCount(shopId) })
  } catch (e) {
    return failWith(e)
  }
}
