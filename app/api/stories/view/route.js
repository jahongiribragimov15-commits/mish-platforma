import { supaConfig, supaFetch } from '@/lib/telegramServer'
import { getIdentity, rateLimit, clientIp } from '@/lib/server/session'
import { UUID_RE } from '@/lib/server/follows'

export const dynamic = 'force-dynamic'

const DEVICE_RE = /^[A-Za-z0-9_-]{12,64}$/

// Историяни кўрди: { id, device }. Бир киши (аккаунт ёки қурилма) бир историяни бир марта ҳисоблайди.
// Эгасининг ўзи кўрганлари ҳисобланмайди. Хато бўлса ҳам кўрувчига халақит бермайди.
export async function POST(req) {
  if (!supaConfig().ok) return Response.json({ ok: true })
  const b = await req.json().catch(() => ({}))
  const id = String(b.id || '')
  if (!UUID_RE.test(id)) return Response.json({ ok: false, error: 'bad_input' }, { status: 400 })
  const identity = await getIdentity(req).catch(() => null)
  const device = String(b.device || '')
  const viewer = identity ? 'u:' + identity.uid : DEVICE_RE.test(device) ? 'd:' + device : ''
  if (!viewer) return Response.json({ ok: true })
  if (!(await rateLimit('story-view:' + clientIp(req), 400, 3600000))) return Response.json({ ok: true })
  try {
    const r = await supaFetch(`/shop_stories?id=eq.${id}&select=owner_key,expires_at&limit=1`)
    const [story] = r?.ok ? await r.json() : []
    if (!story || Date.parse(story.expires_at) <= Date.now()) return Response.json({ ok: true })
    if (identity && story.owner_key === identity.uid) return Response.json({ ok: true, own: true })
    await supaFetch('/story_views', {
      method: 'POST',
      headers: { Prefer: 'resolution=ignore-duplicates,return=minimal' },
      body: JSON.stringify({ story_id: id, viewer_key: viewer.slice(0, 140) }),
    })
  } catch {}
  return Response.json({ ok: true })
}
