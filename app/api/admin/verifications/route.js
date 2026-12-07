import { supaFetch, tg, siteOrigin } from '@/lib/telegramServer'
import { getIdentity, fail, secureServer, clip } from '@/lib/server/session'
import { isAdmin } from '@/lib/server/shops'
import { getProfile } from '@/lib/server/profiles'
import { signedUrl, verifyDbError } from '@/lib/server/verification'

export const dynamic = 'force-dynamic'

async function guard(req) {
  if (!secureServer()) return fail('not_configured', 503)
  return (await isAdmin(req, await getIdentity(req))) ? null : fail('forbidden', 403)
}

// Кутилаётган аризалар — ҳужжатларга вақтинчалик ҳаволалар билан. Фақат админ.
export async function GET(req) {
  const denied = await guard(req)
  if (denied) return denied
  const res = await supaFetch('/shop_verifications?status=eq.pending&select=*,shops(name,slug,address,phone)&order=created_at.asc&limit=20')
  if (!res?.ok) return verifyDbError(res)
  const requests = await Promise.all((await res.json()).map(async (r) => ({
    id: r.id,
    shop: r.shops || {},
    businessType: r.business_type,
    stir: r.stir || '',
    createdAt: r.created_at,
    document: await signedUrl(r.doc_path),
    photo: await signedUrl(r.photo_path),
  })))
  return Response.json({ ok: true, requests })
}

// { id, action: 'approve' | 'reject', reason }
export async function POST(req) {
  const denied = await guard(req)
  if (denied) return denied
  const b = await req.json().catch(() => ({}))
  const approve = b.action === 'approve'
  const reason = clip(b.reason, 300)
  if (!/^[0-9a-f-]{36}$/i.test(String(b.id || '')) || (!approve && (b.action !== 'reject' || !reason))) return fail('bad_input')

  const res = await supaFetch(`/shop_verifications?id=eq.${b.id}&status=eq.pending`, {
    method: 'PATCH',
    headers: { Prefer: 'return=representation' },
    body: JSON.stringify({ status: approve ? 'approved' : 'rejected', reason: approve ? null : reason, reviewed_at: new Date().toISOString() }),
  })
  if (!res?.ok) return verifyDbError(res)
  const row = (await res.json())[0]
  if (!row) return fail('not_found', 404)

  const shopRes = await supaFetch(`/shops?id=eq.${row.shop_id}`, {
    method: 'PATCH',
    headers: { Prefer: 'return=representation' },
    body: JSON.stringify(approve ? { verified: true } : { updated_at: new Date().toISOString() }),
  })
  const shop = shopRes?.ok ? (await shopRes.json())[0] : null
  if (!shop) {
    // Ариза қайта кўриб чиқилиши учун навбатга қайтарилади.
    await supaFetch(`/shop_verifications?id=eq.${row.id}`, { method: 'PATCH', body: JSON.stringify({ status: 'pending' }) })
    return fail('db_error', 502)
  }

  const owner = await getProfile(row.owner_key)
  const text = approve
    ? `✅ Табриклаймиз! «${shop.name}» дўкони расмий тасдиқланди. Энди дўкон номи ёнида «✓ Тасдиқланган дўкон» белгиси туради.\n${siteOrigin(req)}/shop/${shop.slug}`
    : `❌ «${shop.name}» дўконининг верификация аризаси рад этилди.\nСабаби: ${reason}\nКамчиликни тузатиб, «Дўконни бошқариш» бўлимидан қайта юборинг.`
  const notified = owner?.telegram_id ? !!(await tg('sendMessage', { chat_id: owner.telegram_id, text }))?.ok : false
  return Response.json({ ok: true, notified })
}
