import { supaFetch, supaConfig } from '@/lib/telegramServer'
import { getIdentity, fail, secureServer, rateLimit, clip } from '@/lib/server/session'
import { buildShop, publicShop, findShop, dbError, isAdmin, LIST_COLS } from '@/lib/server/shops'
import { PAGE_SIZE, SHOP_CATEGORIES } from '@/lib/shops'
import { storeImage, removeImages } from '@/lib/server/images'
import { REGIONS } from '@/lib/data'
import { localize } from '@/lib/translit'

// Манзил матнида жой номини қидириш учун вариантлар: лотин ва кирилл ёзуви,
// «shahri/viloyati» сўзларисиз, апостроф ўрнида ҳар қандай белги (ʻ ’ ' ёки умуман йўқ).
const placeWords = (name) => {
  const base = name.replace(/\s+(shahri|viloyati|tumani)$/i, '').trim()
  // Кўпчилик «x» ва «h» ни алмаштириб ёзади: Marhamat ~ Marxamat.
  const soft = base.replace(/(?<![sc])h/gi, 'x')
  const hard = base.replace(/x/gi, 'h')
  return [...new Set([base, soft, hard, localize(base, 'cyr')])].map((v) => v.replace(/["'ʻʼ’‘`]/g, '*').replace(/[%,()\\]/g, ' ').trim()).filter((v) => v.length >= 3)
}

export const dynamic = 'force-dynamic'

// ?mine=1 → ўз дўконим;  ?admin=1 → барчаси (эга);  акс ҳолда очиқ рўйхат (12 тадан).
export async function GET(req) {
  if (!supaConfig().ok) return fail('not_configured', 503)
  const q = new URL(req.url).searchParams

  if (q.get('mine')) {
    const identity = await getIdentity(req)
    if (!identity) return fail(secureServer() ? 'auth' : 'not_configured', secureServer() ? 401 : 503)
    const r = await findShop(`owner_key=eq.${encodeURIComponent(identity.uid)}`)
    return r.error || Response.json({ ok: true, shop: r.shop ? publicShop(r.shop) : null })
  }

  const admin = !!q.get('admin')
  if (admin && !(await isAdmin(req, await getIdentity(req)))) return fail('forbidden', 403)

  const page = Math.min(1000, Math.max(1, Math.round(Number(q.get('page')) || 1)))
  const parts = [`offset=${(page - 1) * PAGE_SIZE}`, `limit=${PAGE_SIZE + 1}`]
  if (!admin) parts.push('hidden=eq.false')
  const category = q.get('category')
  if (SHOP_CATEGORIES.some((c) => c.key === category)) parts.push('category=eq.' + category)
  if (q.get('verified') === '1') parts.push('verified=eq.true')
  // Бир нечта «ёки» гуруҳи бўлса, улар and=(...) ичида бирлаштирилади.
  const groups = []
  const search = clip(q.get('q'), 40).replace(/[%*,()\\"]/g, ' ').trim()
  if (search) {
    // «mish» деб ёзилганда «MIŞ» ҳам топилади.
    const variants = [...new Set([search, search.replace(/mish/gi, 'miş'), search.replace(/miş/gi, 'mish')])]
    groups.push(variants.map((v) => `name.ilike."*${v}*"`))
  }
  // Вилоят/туман: дўконда алоҳида устун йўқ, шунинг учун манзил матнидан қидирилади.
  // Фақат рўйхатдаги номлар қабул қилинади; вилоят танланса унинг туманлари ҳам ҳисобга олинади.
  const region = REGIONS.find((r) => r.name === q.get('region'))
  const district = region?.districts.includes(q.get('district')) ? q.get('district') : ''
  if (region) {
    const names = district ? [district] : [region.name, ...region.districts]
    groups.push([...new Set(names.flatMap(placeWords))].map((v) => `address.ilike."*${v}*"`))
  }
  if (groups.length === 1) parts.push('or=' + encodeURIComponent(`(${groups[0].join(',')})`))
  else if (groups.length > 1) parts.push('and=' + encodeURIComponent(`(${groups.map((g) => `or(${g.join(',')})`).join(',')})`))

  // v16 рақобат: тасдиқланганлар, кейин энг кўп лайк ва обуначи йиққанлар юқорида.
  // SQL файллар (v15/v16) ҳали ишга туширилмаган бўлса — ўша устунларсиз.
  const run = (cols, order) => supaFetch('/shops?' + [`select=${LIST_COLS}${cols}`, 'order=' + order, ...parts].join('&'))
  let res = await run(',subscribers_count,likes_count', 'verified.desc,likes_count.desc,subscribers_count.desc,created_at.desc')
  if (res && res.status === 400) res = await run(',subscribers_count', 'verified.desc,created_at.desc')
  if (res && res.status === 400) res = await run('', 'verified.desc,created_at.desc')
  if (!res?.ok) return dbError(res)
  const list = await res.json()
  return Response.json({ ok: true, page, hasMore: list.length > PAGE_SIZE, shops: list.slice(0, PAGE_SIZE).map(publicShop) })
}

// Ўз дўконини очиш ёки таҳрирлаш.
export async function POST(req) {
  if (!secureServer()) return fail('not_configured', 503)
  const identity = await getIdentity(req)
  if (!identity) return fail('auth', 401)
  if (!(await rateLimit('shop:' + identity.uid, 10, 60000))) return fail('too_many', 429)
  const { row, error } = buildShop(await req.json().catch(() => null))
  if (error) return fail(error)

  const mine = await findShop(`owner_key=eq.${encodeURIComponent(identity.uid)}`)
  if (mine.error) return mine.error
  row.logo = await storeImage('shops', identity.uid, row.logo)
  row.banner = await storeImage('shops', identity.uid, row.banner)
  const save = (data) => supaFetch(mine.shop ? `/shops?id=eq.${mine.shop.id}` : '/shops', {
    method: mine.shop ? 'PATCH' : 'POST',
    headers: { Prefer: 'return=representation' },
    body: JSON.stringify(mine.shop ? data : { ...data, owner_key: identity.uid }),
  })
  let res = await save(row)
  // supabase_v14.sql ҳали ишга туширилмаган бўлса — ижтимоий тармоқларсиз сақланади.
  if (res && !res.ok && /PGRST204|Could not find the/i.test(await res.clone().text().catch(() => ''))) {
    const { telegram, instagram, whatsapp, ...rest } = row
    res = await save(rest)
  }
  if (!res?.ok) return dbError(res)
  // Алмаштирилган эски расмлар ўчирилади.
  if (mine.shop) await removeImages('shops', [mine.shop.logo, mine.shop.banner].filter((u) => u && u !== row.logo && u !== row.banner), identity.uid)
  return Response.json({ ok: true, shop: publicShop((await res.json())[0]) })
}
