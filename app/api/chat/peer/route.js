import { supaFetch } from '@/lib/telegramServer'
import { getIdentity, fail, secureServer, rateLimit, isId } from '@/lib/server/session'
import { rows, DIRECT_ID, SAVED_ID } from '@/lib/server/chat'
import { isBlockedBetween } from '@/lib/server/blocks'
import { readPresence } from '@/lib/server/presence'
import { listingSummary } from '@/lib/server/publicSeo'
import { GROUP_ID } from '@/lib/server/groups'
import { SUPPORT_ID, SUPPORT_UID } from '@/lib/server/support'

export const dynamic = 'force-dynamic'

const enc = encodeURIComponent
const MAX = 8

const photoOf = (l) => (Array.isArray(l.images) ? l.images : []).find((u) => /^https?:\/\//.test(String(u || '')) && !String(u).includes('api.telegram.org')) || ''

// v1.7: суҳбатдош профили — ?listing=..&peer=.. → фаоллик, фаол эълонлари ва дўкони. Фақат ойна очилганда сўралади.
// Чатни кўра оладиган одамгагина берилади; телефон рақами берилмайди.
export async function GET(req) {
  if (!secureServer()) return fail('not_configured', 503)
  const me = await getIdentity(req)
  if (!me) return fail('auth', 401)
  if (!(await rateLimit('peer:' + me.uid, 40, 60000))) return fail('too_many', 429)
  const q = new URL(req.url).searchParams
  const listing = q.get('listing')
  const peer = q.get('peer')
  if (!isId(listing) || !isId(peer) || peer === me.uid || [SAVED_ID, GROUP_ID, SUPPORT_ID].includes(listing) || peer === SUPPORT_UID) return fail('bad_input')
  try {
    const p = enc(peer)
    const u = enc(me.uid)
    const shopId = listing.startsWith('shop-') ? listing.slice(5) : ''
    const [toMe, fromMe, shops, block] = await Promise.all([
      rows(`/messages?listing_id=eq.${listing}&sender_uid=eq.${p}&receiver_uid=eq.${u}&select=id&limit=1`),
      rows(`/messages?listing_id=eq.${listing}&sender_uid=eq.${u}&receiver_uid=eq.${p}&select=id&limit=1`),
      rows(`/shops?owner_key=eq.${p}&hidden=eq.false&select=id,slug,name,logo,verified,category&limit=1`).catch(() => []),
      isBlockedBetween(me.uid, peer),
    ])
    const shop = shops[0] || null
    const viaShop = !!shopId && shop?.id === shopId
    if (!toMe.length && !fromMe.length) {
      const allowed = shopId ? viaShop
        : listing === DIRECT_ID ? !!(await rows(`/profiles?uid=eq.${p}&select=username&limit=1`))[0]?.username
          : (await rows(`/listings?id=eq.${listing}&owner_key=eq.${p}&select=id&limit=1`)).length > 0
      if (!allowed) return fail('forbidden', 403)
    }
    const blocked = block.mine || block.theirs
    // Фаоллик: фақат шу одам менга ўзи ёзган бўлса. Дўкон чатларида икки томоннинг ҳам фаоллиги кўрсатилмайди.
    const seen = toMe.length && !blocked && !shopId ? readPresence(peer) : null
    const now = enc(new Date().toISOString())
    const scope = viaShop ? `shop_id=eq.${shop.id}` : `owner_key=eq.${p}&shop_id=is.null`
    // Дўкон чати, лекин дўкон кўринмайди (яширилган ёки сўров хатоси): шахсий эълонлари очилмасин.
    const res = blocked || (shopId && !viaShop) ? null : await supaFetch(
      `/listings?${scope}&hidden=eq.false&and=(or(expires_at.is.null,expires_at.gt.${now}),or(urgent_expires_at.is.null,urgent_expires_at.gt.${now}))&select=*&order=created_at.desc&limit=${MAX}`,
      { headers: { Prefer: 'count=exact' } }
    )
    const list = res?.ok ? await res.json() : []
    return Response.json({
      ok: true,
      presence: await seen,
      listings: list.map((l) => { const s = listingSummary(l); return { id: l.id, title: s.title, price: s.price, image: photoOf(l) } }),
      total: Number((res?.headers.get('content-range') || '').split('/')[1]) || list.length,
      shop: shop && !blocked ? { slug: shop.slug, name: shop.name, logo: shop.logo || '', verified: !!shop.verified } : null,
    })
  } catch {
    return fail('db_error', 502)
  }
}
