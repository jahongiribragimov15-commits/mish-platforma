import { getIdentity, fail, secureServer, rateLimit, clip } from '@/lib/server/session'
import { signUpload } from '@/lib/server/storage'
import { supaFetch } from '@/lib/telegramServer'
import { verifyAdmin } from '@/lib/ownerServer'

export const dynamic = 'force-dynamic'

const STATUS = { not_configured: 503, too_big: 413, bad_format: 415, media_not_ready: 503, upload_failed: 502, bad_input: 400 }

// Чат файли, seyf файли (v1.8.5, ёпиқ «vault») ёки дўкон историяси учун бир марталик юклаш манзили.
export async function POST(req) {
  if (!secureServer()) return fail('not_configured', 503)
  const identity = await getIdentity(req)
  if (!identity) return fail('auth', 401)
  if (!(await rateLimit('upload:' + identity.uid, 30, 60000))) return fail('too_many', 429)
  const b = await req.json().catch(() => ({}))
  const purpose = ['story', 'official', 'saved'].includes(b.purpose) ? b.purpose : 'chat'

  // Расмий MIŞ историяси — фақат админ.
  if (purpose === 'official' && !(await verifyAdmin(req, identity))) return fail('forbidden', 403)

  // История фақат дўкон эгалари учун.
  if (purpose === 'story') {
    const r = await supaFetch(`/shops?owner_key=eq.${encodeURIComponent(identity.uid)}&select=id,hidden&limit=1`)
    const shop = r?.ok ? (await r.json())[0] : null
    if (!shop || shop.hidden) return fail('no_shop', 403)
  }

  const out = await signUpload({ purpose, uid: purpose === 'official' ? 'official' : identity.uid, name: clip(b.name, 120), type: clip(b.type, 100), size: b.size })
  if (out.error) return fail(out.error, STATUS[out.error] || 400)
  return Response.json({ ok: true, ...out })
}
