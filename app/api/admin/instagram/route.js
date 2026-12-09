import { supaFetch } from '@/lib/telegramServer'
import { getIdentity, fail, secureServer, clip } from '@/lib/server/session'
import { isAdmin } from '@/lib/server/shops'
import { claimInstagram } from '@/lib/server/socialVerify'
import { notReadyText } from '@/lib/server/usernames'

export const dynamic = 'force-dynamic'

async function guard(req) {
  if (!secureServer()) return fail('not_configured', 503)
  return (await isAdmin(req, await getIdentity(req))) ? null : fail('forbidden', 403)
}

// v18.2: Instagram жавоб бермаганда тушган сўровлар — админ био'да MIS-кодни ўзи кўриб тасдиқлайди.
export async function GET(req) {
  const denied = await guard(req)
  if (denied) return denied
  const r = await supaFetch('/instagram_claims?select=uid,instagram,code,created_at&order=created_at.asc&limit=30')
  if (!r?.ok) {
    const text = r ? await r.text().catch(() => '') : ''
    return fail(notReadyText(text) ? 'verify_not_ready' : 'db_error', notReadyText(text) ? 503 : 502)
  }
  const claims = await r.json()
  const uids = [...new Set(claims.map((c) => c.uid))]
  const names = new Map()
  if (uids.length) {
    const p = await supaFetch(`/profiles?uid=in.(${uids.map((u) => '"' + encodeURIComponent(String(u).replace(/"/g, '')) + '"').join(',')})&select=uid,name,first_name,last_name`).catch(() => null)
    for (const row of p?.ok ? await p.json() : []) names.set(row.uid, [row.first_name, row.last_name].filter(Boolean).join(' ') || row.name || '')
  }
  return Response.json({ ok: true, claims: claims.map((c) => ({ uid: c.uid, instagram: c.instagram, code: c.code, createdAt: c.created_at, name: names.get(c.uid) || '' })) })
}

// { uid, approve: true|false }
export async function POST(req) {
  const denied = await guard(req)
  if (denied) return denied
  const b = await req.json().catch(() => ({}))
  const uid = clip(b.uid, 128)
  if (!uid) return fail('bad_input')
  const r = await supaFetch(`/instagram_claims?uid=eq.${encodeURIComponent(uid)}&select=*&limit=1`)
  const claim = r?.ok ? (await r.json())[0] : null
  if (!claim) return fail('not_found', 404)
  if (b.approve === true) {
    const done = await claimInstagram(uid, claim.instagram)
    if (!done.ok) return fail(done.error, 502)
  } else {
    await supaFetch(`/instagram_claims?uid=eq.${encodeURIComponent(uid)}`, { method: 'DELETE' })
  }
  return Response.json({ ok: true })
}
