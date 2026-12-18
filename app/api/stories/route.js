import { after } from 'next/server'
import { supaFetch, supaConfig, siteOrigin } from '@/lib/telegramServer'
import { notifyFollowers, UUID_RE } from '@/lib/server/follows'
import { SITE_URL } from '@/lib/siteUrl'
import { getIdentity, fail, secureServer, rateLimit, clip, isId } from '@/lib/server/session'
import { BUCKETS, ownFileUrl, removeFiles, checkStoryFiles } from '@/lib/server/storage'
import { hasProfanity } from '@/lib/validation'
import { listOfficial } from '@/lib/server/official'

export const dynamic = 'force-dynamic'
// Обуначиларга хабар жавобдан кейин юборилади — унга қўшимча вақт.
export const maxDuration = 60

const HOUR = 3600 * 1000
const HOURS = [24, 48, 72]
const MAX_ACTIVE = 10

const notReady = (text) => /PGRST205|42P01|schema cache|does not exist/i.test(text)

async function rows(path) {
  const r = await supaFetch(path)
  if (!r?.ok) {
    const text = r ? await r.text().catch(() => '') : ''
    throw new Error(notReady(text) ? 'stories_not_ready' : 'db_error')
  }
  return r.json()
}

async function myShop(uid) {
  const list = await rows(`/shops?owner_key=eq.${encodeURIComponent(uid)}&select=id,slug,name,logo,verified,hidden,owner_key&limit=1`)
  return list[0] || null
}

// Кўрганлар сони фақат дўкон эгасига кўринади; лайклар сони — ҳаммага.
const pubStory = (s, own = false) => ({
  id: s.id,
  mediaUrl: s.media_url,
  mediaType: s.media_type,
  overlayUrl: s.overlay_url || '',
  caption: s.caption || '',
  price: s.price || '',
  trim: s.trim_start != null && s.trim_end != null ? [s.trim_start, s.trim_end] : null,
  duration: s.duration || 0,
  at: s.created_at,
  expiresAt: s.expires_at,
  hours: Math.round((Date.parse(s.expires_at) - Date.parse(s.created_at)) / HOUR) || 24,
  likes: Number(s.likes_count) || 0,
  ...(own ? { views: Number(s.views_count) || 0 } : {}),
})

// v18: story_views'даги «u:<uid>» ёзувлари. Хато бўлса — бўш рўйхат (локал белгилар ишлайверади).
async function seenBy(uid, ids) {
  if (!ids.length) return []
  const r = await supaFetch(`/story_views?viewer_key=eq.${encodeURIComponent('u:' + uid)}&story_id=in.(${ids.slice(0, 400).join(',')})&select=story_id`).catch(() => null)
  return r?.ok ? (await r.json()).map((x) => x.story_id) : []
}

// Фаол историялар (24, 48 ёки 72 соат) — дўконлар бўйича, тасдиқланган дўконлар биринчи.
export async function GET(req) {
  if (!supaConfig().ok) return Response.json({ ok: true, shops: [], mine: null })
  const identity = await getIdentity(req).catch(() => null)
  try {
    const now = encodeURIComponent(new Date().toISOString())
    // ?shop=<id> — фақат битта дўконнинг историялари (дўкон саҳифаси учун).
    const one = new URL(req.url).searchParams.get('shop') || ''
    const only = UUID_RE.test(one) ? `&shop_id=eq.${one}` : ''
    const [list, mine, official] = await Promise.all([
      rows(`/shop_stories?expires_at=gt.${now}${only}&select=*&order=created_at.asc&limit=400`),
      identity ? myShop(identity.uid).catch(() => null) : null,
      only ? [] : listOfficial(),
    ])
    const ids = [...new Set(list.map((s) => s.shop_id))]
    const shops = ids.length
      ? await rows(`/shops?id=in.(${ids.join(',')})&hidden=eq.false&select=id,slug,name,logo,verified,owner_key,telegram,instagram,whatsapp`)
        .catch(() => rows(`/shops?id=in.(${ids.join(',')})&hidden=eq.false&select=id,slug,name,logo,verified,owner_key`))
      : []
    const byId = new Map(shops.map((s) => [s.id, { shopId: s.id, slug: s.slug, name: s.name, logo: s.logo || '', verified: !!s.verified, ownerKey: s.owner_key, socials: { telegram: s.telegram || '', instagram: s.instagram || '', whatsapp: s.whatsapp || '' }, stories: [] }]))
    for (const s of list) byId.get(s.shop_id)?.stories.push(pubStory(s, !!identity && s.owner_key === identity.uid))
    const out = [...byId.values()].filter((g) => g.stories.length)
      .sort((a, b) => (b.verified - a.verified) || (Date.parse(b.stories.at(-1).at) - Date.parse(a.stories.at(-1).at)))
    // v18: шу аккаунт қайси историяларни кўрган (бошқа қурилмада кўрганлари ҳам кулранг ҳалқада чиқади).
    const seen = identity ? await seenBy(identity.uid, out.flatMap((g) => g.stories.map((s) => s.id))) : []
    return Response.json({
      ok: true,
      shops: out,
      seen,
      official: official || [],
      mine: mine && !mine.hidden ? { shopId: mine.id, slug: mine.slug, name: mine.name, logo: mine.logo || '', verified: !!mine.verified } : null,
    })
  } catch (e) {
    // Дўкон историялари жадвали бўлмаса ҳам расмий MIŞ историяси кўринсин.
    const official = (await listOfficial().catch(() => null)) || []
    return Response.json({ ok: true, shops: [], mine: null, official, notReady: e.message === 'stories_not_ready' })
  }
}

// Фақат дўкон эгаси история жойлай олади.
export async function POST(req) {
  if (!secureServer()) return fail('not_configured', 503)
  const identity = await getIdentity(req)
  if (!identity) return fail('auth', 401)
  if (!(await rateLimit('story:' + identity.uid, 12, 3600000))) return fail('too_many', 429)
  const b = await req.json().catch(() => ({}))
  try {
    const shop = await myShop(identity.uid)
    if (!shop || shop.hidden) return fail('no_shop', 403)
    const bucket = BUCKETS.story
    const mediaType = b.mediaType === 'video' ? 'video' : 'image'
    const mediaUrl = ownFileUrl(bucket, b.mediaUrl, identity.uid)
    const overlayUrl = b.overlayUrl ? ownFileUrl(bucket, b.overlayUrl, identity.uid) : ''
    if (!mediaUrl || (b.overlayUrl && !overlayUrl)) return fail('bad_input')
    // v1.8.3: файл ичи бўйича текширилади.
    const badFile = await checkStoryFiles('story', mediaUrl, overlayUrl, mediaType, identity.uid)
    if (badFile) return fail(badFile, badFile === 'bad_format' ? 415 : 502)
    const caption = clip(b.caption, 200)
    const price = clip(b.price, 40)
    if (hasProfanity(caption + ' ' + price)) return fail('profanity')
    const duration = Math.min(30, Math.max(0, Number(b.duration) || 0))
    const trim = Array.isArray(b.trim) && b.trim.length === 2 ? b.trim.map(Number) : null
    const okTrim = trim && trim.every((n) => Number.isFinite(n) && n >= 0) && trim[1] > trim[0] && trim[1] - trim[0] <= 30.5
    // Муддатни дўкон эгаси танлайди: 24, 48 ёки 72 соат.
    const hours = HOURS.includes(Number(b.hours)) ? Number(b.hours) : 24

    const now = encodeURIComponent(new Date().toISOString())
    const active = await rows(`/shop_stories?shop_id=eq.${shop.id}&expires_at=gt.${now}&select=id`)
    if (active.length >= MAX_ACTIVE) return fail('story_limit', 429)

    const res = await supaFetch('/shop_stories', {
      method: 'POST',
      headers: { Prefer: 'return=representation' },
      body: JSON.stringify({
        shop_id: shop.id,
        owner_key: identity.uid,
        media_url: mediaUrl,
        media_type: mediaType,
        overlay_url: overlayUrl || null,
        caption: caption || null,
        price: price || null,
        trim_start: okTrim ? trim[0] : null,
        trim_end: okTrim ? trim[1] : null,
        duration: mediaType === 'video' ? duration : null,
        expires_at: new Date(Date.now() + hours * HOUR).toISOString(),
      }),
    })
    if (!res?.ok) {
      const text = await res?.text().catch(() => '')
      // 48/72 соат учун база чеклови ҳали янгиланмаган (supabase_v16.sql).
      if (hours > 24 && /23514/.test(text || '')) return fail('v16_not_ready', 503)
      return fail(notReady(text || '') ? 'stories_not_ready' : 'db_error', 502)
    }
    const origin = siteOrigin(req) || SITE_URL
    after(() => notifyFollowers(shop, 'story', { caption, price }, origin).catch((e) => console.error('follows', e?.message)))
    return Response.json({ ok: true, story: pubStory((await res.json())[0], true) })
  } catch (e) {
    return fail(e.message === 'stories_not_ready' ? 'stories_not_ready' : 'db_error', 502)
  }
}

export async function DELETE(req) {
  if (!secureServer()) return fail('not_configured', 503)
  const identity = await getIdentity(req)
  if (!identity) return fail('auth', 401)
  const id = new URL(req.url).searchParams.get('id')
  if (!isId(id)) return fail('bad_input')
  try {
    const r = await supaFetch(`/shop_stories?id=eq.${id}&owner_key=eq.${encodeURIComponent(identity.uid)}`, { method: 'DELETE', headers: { Prefer: 'return=representation' } })
    if (!r?.ok) return fail('db_error', 502)
    const gone = await r.json()
    await removeFiles(BUCKETS.story, gone.flatMap((s) => [s.media_url, s.overlay_url]), identity.uid)
    return Response.json({ ok: true, deleted: gone.length })
  } catch {
    return fail('db_error', 502)
  }
}
