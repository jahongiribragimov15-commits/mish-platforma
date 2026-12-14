import { supaFetch } from '@/lib/telegramServer'
import { getIdentity, fail, secureServer, isId } from '@/lib/server/session'
import { isAdmin } from '@/lib/server/shops'

export const dynamic = 'force-dynamic'

async function guard(req) {
  if (!secureServer()) return fail('not_configured', 503)
  return (await isAdmin(req, await getIdentity(req))) ? null : fail('forbidden', 403)
}

// Очиқ шикоятлар (янгилари олдинда). Фақат админ.
export async function GET(req) {
  const denied = await guard(req)
  if (denied) return denied
  const r = await supaFetch('/reports?status=eq.open&select=id,target_type,target_id,target_uid,reason,details,created_at,listing_id&order=created_at.desc&limit=100')
  if (!r?.ok) return fail('reports_not_ready', 503)
  const rows = await r.json()
  const ids = [...new Set(rows.filter((x) => x.listing_id).map((x) => x.listing_id))].filter(isId)
  let titles = {}
  if (ids.length) {
    const l = await supaFetch(`/listings?id=in.(${ids.join(',')})&select=id,name,profession,car_brand,car_model,hidden`)
    if (l?.ok) titles = Object.fromEntries((await l.json()).map((x) => [x.id, { title: [x.car_brand, x.car_model].filter(Boolean).join(' ') || x.profession || x.name, hidden: !!x.hidden }]))
  }
  return Response.json({
    ok: true,
    reports: rows.map((x) => ({
      id: x.id, type: String(x.target_id || '').startsWith('ai-') ? 'ai' : x.target_type || 'listing', target: x.target_id || x.listing_id, targetUid: x.target_uid || '',
      reason: x.reason, details: x.details || '', at: x.created_at, listing: titles[x.listing_id] || null,
    })),
  })
}

// { id, action: 'dismiss' | 'hide' | 'ban' }
//   hide — эълон/дўконни яшириш;  ban — фойдаланувчини блоклаш (кира олмайди, эълонлари яширилади).
export async function POST(req) {
  const denied = await guard(req)
  if (denied) return denied
  const b = await req.json().catch(() => ({}))
  if (!/^[0-9a-f-]{36}$/i.test(String(b.id || '')) || !['dismiss', 'hide', 'ban'].includes(b.action)) return fail('bad_input')
  const g = await supaFetch(`/reports?id=eq.${b.id}&select=*&limit=1`)
  const row = g?.ok ? (await g.json())[0] : null
  if (!row) return fail('not_found', 404)
  const type = row.target_type || 'listing'
  const target = row.target_id || row.listing_id

  if (b.action === 'hide') {
    if (type === 'listing') await supaFetch(`/listings?id=eq.${encodeURIComponent(target)}`, { method: 'PATCH', body: JSON.stringify({ hidden: true }) })
    else if (type === 'shop') await supaFetch(`/shops?id=eq.${encodeURIComponent(target)}`, { method: 'PATCH', body: JSON.stringify({ hidden: true }) })
    else return fail('bad_input')
  }
  if (b.action === 'ban') {
    if (!row.target_uid) return fail('bad_input')
    const u = encodeURIComponent(row.target_uid)
    await supaFetch(`/profiles?uid=eq.${u}`, { method: 'PATCH', body: JSON.stringify({ blocked: true }) })
    await supaFetch(`/listings?owner_key=eq.${u}`, { method: 'PATCH', body: JSON.stringify({ hidden: true }) })
    await supaFetch(`/shops?owner_key=eq.${u}`, { method: 'PATCH', body: JSON.stringify({ hidden: true }) })
  }
  // Шу нишондаги барча очиқ шикоятлар ёпилади.
  const status = b.action === 'dismiss' ? 'dismissed' : 'resolved'
  const filter = row.target_id ? `target_id=eq.${encodeURIComponent(row.target_id)}&target_type=eq.${type}` : `id=eq.${row.id}`
  const r = await supaFetch(`/reports?${filter}&status=eq.open`, { method: 'PATCH', body: JSON.stringify({ status, reviewed_at: new Date().toISOString() }) })
  return r?.ok ? Response.json({ ok: true }) : fail('db_error', 502)
}
