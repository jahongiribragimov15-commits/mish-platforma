import { supaConfig, supaFetch } from '@/lib/telegramServer'
import { getIdentity, fail, rateLimit, secureServer, isId } from '@/lib/server/session'
import { UUID_RE } from '@/lib/server/follows'

export const dynamic = 'force-dynamic'

const enc = encodeURIComponent
const quoted = (v) => '"' + String(v).replace(/["\\]/g, '') + '"'
// 23502 — shop_id мажбурийлиги ҳали олинмаган (supabase_v16_1.sql ишга туширилмаган).
const notReady = (text) => /PGRST205|42P01|42703|PGRST204|23502|schema cache|does not exist/i.test(text || '')

// Лайк эълон ва дўкон товарлари (listing) ҳамда дўкон историяси (story) учун.
const KINDS = {
  listing: { table: 'listing_likes', col: 'listing_id', target: 'listings', valid: isId },
  story: { table: 'story_likes', col: 'story_id', target: 'shop_stories', valid: (v) => UUID_RE.test(v) },
}

async function rows(path, options) {
  const r = await supaFetch(path, options)
  if (!r?.ok) {
    const text = r ? await r.text().catch(() => '') : ''
    throw new Error(notReady(text) ? 'likes_not_ready' : 'db_error')
  }
  const text = await r.text().catch(() => '')
  try { return text ? JSON.parse(text) : [] } catch { return [] }
}

const failWith = (e) => (e.message === 'likes_not_ready' ? fail('likes_not_ready', 503) : fail('db_error', 502))

async function likesCount(k, id) {
  const [row] = await rows(`/${k.target}?id=eq.${enc(id)}&select=likes_count&limit=1`).catch(() => [])
  return Number(row?.likes_count) || 0
}

// Мен лайк босганлар: ?kind=listing&ids=a,b,c (100 тагача) → { liked: [...] }
export async function GET(req) {
  const q = new URL(req.url).searchParams
  const k = KINDS[q.get('kind')]
  if (!k) return fail('bad_input')
  if (!supaConfig().ok) return Response.json({ ok: true, liked: [] })
  const identity = await getIdentity(req).catch(() => null)
  if (!identity) return Response.json({ ok: true, liked: [] })
  const ids = String(q.get('ids') || '').split(',').filter(k.valid).slice(0, 100)
  if (!ids.length) return Response.json({ ok: true, liked: [] })
  try {
    const list = await rows(`/${k.table}?user_key=eq.${enc(identity.uid)}&${k.col}=in.${enc('(' + ids.map(quoted).join(',') + ')')}&select=${k.col}`)
    return Response.json({ ok: true, liked: list.map((x) => x[k.col]) })
  } catch (e) {
    return Response.json({ ok: true, liked: [], notReady: e.message === 'likes_not_ready' })
  }
}

// Лайк босиш: { kind, id }. Фақат mish.uz'да рўйхатдан ўтган фойдаланувчи.
export async function POST(req) {
  if (!secureServer()) return fail('not_configured', 503)
  const identity = await getIdentity(req)
  if (!identity) return fail('auth', 401)
  if (!(await rateLimit('like:' + identity.uid, 60, 60000))) return fail('too_many', 429)
  const b = await req.json().catch(() => ({}))
  const k = KINDS[b.kind]
  const id = String(b.id || '')
  if (!k || !k.valid(id)) return fail('bad_input')
  try {
    const cols = b.kind === 'story' ? 'id,shop_id,owner_key,expires_at' : 'id,shop_id,owner_key,hidden'
    const [item] = await rows(`/${k.target}?id=eq.${enc(id)}&select=${cols}&limit=1`)
    if (!item || item.hidden || (b.kind === 'story' && !item.shop_id)) return fail('not_found', 404)
    if (b.kind === 'story' && Date.parse(item.expires_at) <= Date.now()) return fail('not_found', 404)
    // Ўз товарига лайк босиб бўлмайди — рақобат ҳалол бўлсин.
    if (item.owner_key === identity.uid) return fail('own_item')
    await rows(`/${k.table}`, {
      method: 'POST',
      headers: { Prefer: 'resolution=ignore-duplicates,return=minimal' },
      body: JSON.stringify({ [k.col]: id, shop_id: item.shop_id || null, user_key: identity.uid }),
    })
    return Response.json({ ok: true, liked: true, count: await likesCount(k, id) })
  } catch (e) {
    return failWith(e)
  }
}

// Лайкни қайтариб олиш: ?kind=listing&id=
export async function DELETE(req) {
  if (!secureServer()) return fail('not_configured', 503)
  const identity = await getIdentity(req)
  if (!identity) return fail('auth', 401)
  if (!(await rateLimit('like:' + identity.uid, 60, 60000))) return fail('too_many', 429)
  const q = new URL(req.url).searchParams
  const k = KINDS[q.get('kind')]
  const id = String(q.get('id') || '')
  if (!k || !k.valid(id)) return fail('bad_input')
  try {
    await rows(`/${k.table}?${k.col}=eq.${enc(id)}&user_key=eq.${enc(identity.uid)}`, { method: 'DELETE' })
    return Response.json({ ok: true, liked: false, count: await likesCount(k, id) })
  } catch (e) {
    return failWith(e)
  }
}
