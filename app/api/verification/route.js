import { supaFetch } from '@/lib/telegramServer'
import { getIdentity, fail, secureServer, rateLimit, clip } from '@/lib/server/session'
import { findShop } from '@/lib/server/shops'
import { getProfile } from '@/lib/server/profiles'
import { BUSINESS_TYPES, parseDoc, uploadDoc, removeDocs, verifyDbError } from '@/lib/server/verification'

export const dynamic = 'force-dynamic'

// Фақат дўкон эгаси: ўз аризасининг ҳолати (ҳужжатлар қайтарилмайди).
async function ownShop(req) {
  if (!secureServer()) return { error: fail('not_configured', 503) }
  const identity = await getIdentity(req)
  if (!identity) return { error: fail('auth', 401) }
  const r = await findShop(`owner_key=eq.${encodeURIComponent(identity.uid)}`)
  if (r.error) return { error: r.error }
  if (!r.shop) return { error: fail('not_found', 404) }
  const res = await supaFetch(`/shop_verifications?shop_id=eq.${r.shop.id}&select=*&limit=1`)
  if (!res?.ok) return { error: await verifyDbError(res) }
  return { identity, shop: r.shop, current: (await res.json())[0] || null }
}

export async function GET(req) {
  const { error, identity, shop, current } = await ownShop(req)
  if (error) return error
  const owner = await getProfile(identity.uid)
  return Response.json({
    ok: true,
    verified: !!shop.verified,
    telegramLinked: !!owner?.telegram_id,
    request: current ? { status: current.status, reason: current.reason || '', createdAt: current.created_at } : null,
  })
}

export async function POST(req) {
  const { error, identity, shop, current } = await ownShop(req)
  if (error) return error
  if (shop.verified) return fail('already_verified', 409)
  if (current?.status === 'pending') return fail('already_pending', 409)
  if (!(await rateLimit('verify:' + identity.uid, 4, 3600000))) return fail('too_many', 429)

  const b = await req.json().catch(() => ({}))
  const type = BUSINESS_TYPES.includes(b.businessType) ? b.businessType : ''
  const stir = clip(b.stir, 20).replace(/\s/g, '')
  const doc = parseDoc(b.document)
  const photo = parseDoc(b.photo)
  // Жисмоний шахсда гувоҳнома бўлмаслиги мумкин.
  if (!type || !photo || (type !== 'individual' && !doc) || (stir && !/^(\d{9}|\d{14})$/.test(stir))) return fail('bad_input')

  const docPath = doc ? await uploadDoc(shop.id, doc) : ''
  const photoPath = await uploadDoc(shop.id, photo)
  if (!photoPath || (doc && !docPath)) {
    await removeDocs([docPath, photoPath])
    return fail('verify_not_ready', 503)
  }

  const res = await supaFetch('/shop_verifications?on_conflict=shop_id', {
    method: 'POST',
    headers: { Prefer: 'resolution=merge-duplicates' },
    body: JSON.stringify([{
      shop_id: shop.id, owner_key: identity.uid, business_type: type, stir: stir || null,
      doc_path: docPath || null, photo_path: photoPath, status: 'pending', reason: null,
      created_at: new Date().toISOString(), reviewed_at: null,
    }]),
  })
  if (!res?.ok) {
    await removeDocs([docPath, photoPath])
    return verifyDbError(res)
  }
  if (current) await removeDocs([current.doc_path, current.photo_path])
  return Response.json({ ok: true })
}
