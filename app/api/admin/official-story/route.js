import { supaFetch } from '@/lib/telegramServer'
import { verifyAdmin } from '@/lib/ownerServer'
import { getIdentity, fail, secureServer, clip } from '@/lib/server/session'
import { BUCKETS, ownFileUrl, removeFiles, checkStoryFiles } from '@/lib/server/storage'
import { listOfficial, pubOfficial } from '@/lib/server/official'
import { UUID_RE } from '@/lib/server/follows'

export const dynamic = 'force-dynamic'

const notReady = (text) => /PGRST205|42P01|schema cache|does not exist/i.test(text || '')

async function guard(req) {
  if (!secureServer()) return fail('not_configured', 503)
  const identity = await getIdentity(req)
  return (await verifyAdmin(req, identity)) ? null : fail('forbidden', 403)
}

export async function GET(req) {
  const denied = await guard(req)
  if (denied) return denied
  const list = await listOfficial()
  return list ? Response.json({ ok: true, stories: list }) : fail('official_not_ready', 503)
}

export async function POST(req) {
  const denied = await guard(req)
  if (denied) return denied
  const b = await req.json().catch(() => ({}))
  const mediaUrl = ownFileUrl(BUCKETS.official, b.mediaUrl, 'official')
  const overlayUrl = b.overlayUrl ? ownFileUrl(BUCKETS.official, b.overlayUrl, 'official') : ''
  if (!mediaUrl || (b.overlayUrl && !overlayUrl)) return fail('bad_input')
  const mediaType = b.mediaType === 'video' ? 'video' : 'image'
  // v1.8.3: файл ичи бўйича текширилади.
  const badFile = await checkStoryFiles('official', mediaUrl, overlayUrl, mediaType, 'official')
  if (badFile) return fail(badFile, badFile === 'bad_format' ? 415 : 502)
  const trim = Array.isArray(b.trim) && b.trim.length === 2 ? b.trim.map(Number) : null
  const okTrim = trim && trim.every((n) => Number.isFinite(n) && n >= 0) && trim[1] > trim[0] && trim[1] - trim[0] <= 60.5
  const res = await supaFetch('/official_stories', {
    method: 'POST',
    headers: { Prefer: 'return=representation' },
    body: JSON.stringify({
      media_url: mediaUrl,
      media_type: mediaType,
      overlay_url: overlayUrl || null,
      caption: clip(b.caption, 200) || null,
      trim_start: okTrim ? trim[0] : null,
      trim_end: okTrim ? trim[1] : null,
      duration: mediaType === 'video' ? Math.min(60, Math.max(0, Number(b.duration) || 0)) : null,
    }),
  })
  if (!res?.ok) {
    const text = res ? await res.text().catch(() => '') : ''
    return fail(notReady(text) ? 'official_not_ready' : 'db_error', 502)
  }
  return Response.json({ ok: true, story: pubOfficial((await res.json())[0]) })
}

export async function DELETE(req) {
  const denied = await guard(req)
  if (denied) return denied
  const id = new URL(req.url).searchParams.get('id') || ''
  if (!UUID_RE.test(id)) return fail('bad_input')
  const r = await supaFetch(`/official_stories?id=eq.${id}`, { method: 'DELETE', headers: { Prefer: 'return=representation' } })
  if (!r?.ok) return fail('db_error', 502)
  const gone = await r.json()
  await removeFiles(BUCKETS.official, gone.flatMap((s) => [s.media_url, s.overlay_url]), 'official')
  return Response.json({ ok: true, deleted: gone.length })
}
