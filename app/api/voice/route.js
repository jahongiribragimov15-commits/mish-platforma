import crypto from 'crypto'
import { getIdentity, rateLimit, fail, secureServer } from '@/lib/server/session'
import { VOICE_EXT, MAX_VOICE_BYTES, uploadVoiceFile } from '@/lib/server/voice'
import { contentMatches } from '@/lib/server/fileType'

// Овозли ёзувни қабул қилиб, «voices» bucket'га юклайди.
export async function POST(req) {
  const identity = await getIdentity(req)
  if (!identity) return fail(secureServer() ? 'auth' : 'not_configured', secureServer() ? 401 : 503)
  if (!(await rateLimit('voice:' + identity.uid, 12, 60000))) return fail('too_many', 429)

  const type = String(req.headers.get('content-type') || '').split(';')[0].trim().toLowerCase()
  const ext = VOICE_EXT[type]
  if (!ext) return fail('voice_format', 415)
  if (Number(req.headers.get('content-length') || 0) > MAX_VOICE_BYTES) return fail('voice_too_big', 413)
  const bytes = Buffer.from(await req.arrayBuffer())
  if (!bytes.length) return fail('bad_input')
  if (bytes.length > MAX_VOICE_BYTES) return fail('voice_too_big', 413)
  // v1.8.3: ичи ҳам айтилган аудио турига мос бўлиши керак.
  if (!contentMatches(bytes, type)) return fail('voice_format', 415)

  const path = `${identity.uid}/${crypto.randomBytes(16).toString('hex')}.${ext}`
  // v1.8.5: ?to=saved — seyf учун ёпиқ «vault» bucket'га.
  const bucket = new URL(req.url).searchParams.get('to') === 'saved' ? 'vault' : 'voices'
  const r = await uploadVoiceFile(path, bytes, type, identity.token, bucket).catch(() => ({ error: 'voice_failed' }))
  return r.error ? fail(r.error, 502) : Response.json({ ok: true, url: r.url })
}
