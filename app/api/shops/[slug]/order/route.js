import { supaFetch, tg, siteOrigin } from '@/lib/telegramServer'
import { getIdentity, fail, secureServer, rateLimit, clip, isId } from '@/lib/server/session'
import { findShop, isAdmin } from '@/lib/server/shops'
import { getProfile } from '@/lib/server/profiles'
import { formatPrice } from '@/lib/format'
import { SLUG_RE } from '@/lib/shops'

export const dynamic = 'force-dynamic'

async function load(slug) {
  if (!secureServer()) return { error: fail('not_configured', 503) }
  if (!SLUG_RE.test(slug)) return { error: fail('not_found', 404) }
  const r = await findShop('slug=eq.' + slug)
  if (r.error) return { error: r.error }
  return r.shop ? { shop: r.shop } : { error: fail('not_found', 404) }
}

// Буюртма бериш: нарх ва товарлар серверда базадан текширилади.
export async function POST(req, { params }) {
  const { shop, error } = await load((await params).slug)
  if (error) return error
  if (shop.hidden) return fail('not_found', 404)
  const ip = (req.headers.get('x-forwarded-for') || 'local').split(',')[0].trim()
  if (!(await rateLimit('order:' + ip, 5, 600000)) || !(await rateLimit('order-shop:' + shop.id, 40, 3600000))) return fail('too_many', 429)

  const b = await req.json().catch(() => ({}))
  const name = clip(b.name, 60)
  const phone = clip(b.phone, 20).replace(/[^\d+]/g, '')
  const address = clip(b.address, 200)
  const note = clip(b.note, 300)
  const wanted = new Map()
  for (const i of Array.isArray(b.items) ? b.items.slice(0, 30) : []) {
    const qty = Math.round(Number(i?.qty))
    if (isId(String(i?.id || '')) && qty >= 1) wanted.set(String(i.id), Math.min(99, qty))
  }
  if (name.length < 2 || phone.replace(/\D/g, '').length < 9 || address.length < 5 || !wanted.size) return fail('bad_input')

  const ids = [...wanted.keys()].map((id) => `"${id}"`).join(',')
  // Муддати ўтган (архивдаги) товарга буюртма берилмайди.
  const live = encodeURIComponent(`(expires_at.is.null,expires_at.gt.${new Date().toISOString()})`)
  const res = await supaFetch(`/listings?shop_id=eq.${shop.id}&hidden=eq.false&or=${live}&id=in.${encodeURIComponent(`(${ids})`)}&select=*`)
  if (!res?.ok) return fail('db_error', 502)
  const found = await res.json()
  if (found.length !== wanted.size) return fail('items_changed', 409)

  const sums = {}
  const items = found.map((l) => {
    const qty = wanted.get(String(l.id))
    const price = Number(l.price) || 0
    sums[l.currency] = (sums[l.currency] || 0) + price * qty
    return { id: String(l.id), title: clip(l.profession || [l.car_brand, l.car_model].filter(Boolean).join(' ') || l.name, 80), price, currency: l.currency, qty }
  })
  const total = Object.entries(sums).map(([c, s]) => formatPrice(s, c)).join(' + ')

  const text = [
    `🛒 Янги буюртма — ${shop.name}`,
    '',
    ...items.map((i, n) => `${n + 1}. ${i.title} × ${i.qty} = ${formatPrice(i.price * i.qty, i.currency)}`),
    '',
    `💰 Жами: ${total}`,
    `👤 ${name}`,
    `📞 ${phone}`,
    `📍 ${address}`,
    ...(note ? [`💬 ${note}`] : []),
    '',
    `${siteOrigin(req)}/shop/${shop.slug}`,
  ].join('\n').slice(0, 3900)

  const owner = await getProfile(shop.owner_key)
  const notified = owner?.telegram_id ? !!(await tg('sendMessage', { chat_id: owner.telegram_id, text, disable_web_page_preview: true }))?.ok : false

  const buyer = await getIdentity(req)
  const saved = !!(await supaFetch('/orders', {
    method: 'POST',
    body: JSON.stringify({ shop_id: shop.id, buyer_uid: buyer?.uid || null, buyer_name: name, buyer_phone: phone, buyer_address: address, note: note || null, items, total, notified }),
  }))?.ok

  // Кирган харидорнинг буюртмаси сайт ичидаги чатга ҳам тушади.
  let chat = false
  if (buyer && buyer.uid !== shop.owner_key) {
    chat = !!(await supaFetch('/messages', {
      method: 'POST',
      body: JSON.stringify({ listing_id: 'shop-' + shop.id, listing_title: clip('🏪 ' + shop.name, 120), sender_uid: buyer.uid, receiver_uid: shop.owner_key, sender_name: name, receiver_name: clip(shop.name, 80), body: text.slice(0, 1500) }),
    }))?.ok
  }

  if (!notified && !saved && !chat) return fail('order_failed', 502)
  return Response.json({ ok: true, notified, saved })
}

// Буюртмалар рўйхати — фақат дўкон эгаси ва админ.
export async function GET(req, { params }) {
  const { shop, error } = await load((await params).slug)
  if (error) return error
  const identity = await getIdentity(req)
  if (identity?.uid !== shop.owner_key && !(await isAdmin(req, identity))) return fail('forbidden', 403)
  const page = Math.min(1000, Math.max(1, Math.round(Number(new URL(req.url).searchParams.get('page')) || 1)))
  const res = await supaFetch(`/orders?shop_id=eq.${shop.id}&select=*&order=created_at.desc&offset=${(page - 1) * 12}&limit=13`)
  if (!res?.ok) return fail('v8_not_ready', 503)
  const rows = await res.json()
  const owner = await getProfile(shop.owner_key)
  return Response.json({
    ok: true,
    telegramLinked: !!owner?.telegram_id,
    hasMore: rows.length > 12,
    orders: rows.slice(0, 12).map((o) => ({ id: o.id, name: o.buyer_name, phone: o.buyer_phone, address: o.buyer_address, note: o.note || '', items: o.items || [], total: o.total, at: new Date(o.created_at).getTime() })),
  })
}
