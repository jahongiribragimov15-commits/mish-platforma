import { supaFetch } from '@/lib/telegramServer'
import { getIdentity, fail, secureServer, rateLimit } from '@/lib/server/session'
import { vapid, safeEndpoint, pushNotReady, MAX_DEVICES } from '@/lib/server/push'
import { PUSH_LANGS } from '@/lib/server/pushText'

export const dynamic = 'force-dynamic'

const enc = encodeURIComponent
const B64 = /^[A-Za-z0-9_-]+={0,2}$/

async function guard(req) {
  if (!secureServer()) return { error: fail('not_configured', 503) }
  const me = await getIdentity(req)
  if (!me) return { error: fail('auth', 401) }
  if (!(await rateLimit('push:' + me.uid, 20, 60000))) return { error: fail('too_many', 429) }
  return { me }
}

// Очиқ (public) VAPID калити — браузер обуна бўлиши учун. Жадвал ёки калит ҳали йўқ бўлса: push_not_ready.
export async function GET(req) {
  const { me, error } = await guard(req)
  if (error) return error
  const keys = vapid()
  if (!keys) return fail('push_not_ready', 503)
  const r = await supaFetch(`/push_subscriptions?uid=eq.${enc(me.uid)}&select=id&limit=1`).catch(() => null)
  if (!r?.ok) return fail(r && pushNotReady(await r.text().catch(() => '')) ? 'push_not_ready' : 'db_error', 503)
  return Response.json({ ok: true, key: keys.publicKey })
}

// { subscription: { endpoint, keys: { p256dh, auth } }, lang } — шу қурилмани аккаунтга боғлаш.
// Қурилмада бошқа аккаунт очилса, обуна янги эгасига ўтади (endpoint ягона).
export async function POST(req) {
  const { me, error } = await guard(req)
  if (error) return error
  if (!vapid()) return fail('push_not_ready', 503)
  const b = await req.json().catch(() => ({}))
  const endpoint = safeEndpoint(b.subscription?.endpoint)
  const p256dh = String(b.subscription?.keys?.p256dh || '')
  const auth = String(b.subscription?.keys?.auth || '')
  if (!endpoint || p256dh.length < 80 || p256dh.length > 120 || !B64.test(p256dh) || auth.length < 16 || auth.length > 40 || !B64.test(auth)) return fail('bad_input')
  const r = await supaFetch('/push_subscriptions?on_conflict=endpoint', {
    method: 'POST',
    headers: { Prefer: 'resolution=merge-duplicates,return=minimal' },
    body: JSON.stringify([{ uid: me.uid, endpoint, p256dh, auth, lang: PUSH_LANGS.includes(b.lang) ? b.lang : 'lat', updated_at: new Date().toISOString() }]),
  }).catch(() => null)
  if (!r?.ok) return r && pushNotReady(await r.text().catch(() => '')) ? fail('push_not_ready', 503) : fail('db_error', 502)
  // Бир одамга энг янги 5 қурилма қолади.
  const old = await supaFetch(`/push_subscriptions?uid=eq.${enc(me.uid)}&select=id&order=updated_at.desc&offset=${MAX_DEVICES}&limit=20`).catch(() => null)
  const extra = old?.ok ? await old.json().catch(() => []) : []
  if (extra.length) await supaFetch(`/push_subscriptions?id=in.(${extra.map((x) => x.id).join(',')})`, { method: 'DELETE' }).catch(() => null)
  return Response.json({ ok: true })
}

// { endpoint } — шу қурилмада билдиришномани ўчириш (аккаунтдан чиқишда ҳам).
export async function DELETE(req) {
  const { me, error } = await guard(req)
  if (error) return error
  const b = await req.json().catch(() => ({}))
  const endpoint = safeEndpoint(b.endpoint)
  if (!endpoint) return fail('bad_input')
  const r = await supaFetch(`/push_subscriptions?endpoint=eq.${enc(endpoint)}&uid=eq.${enc(me.uid)}`, { method: 'DELETE' }).catch(() => null)
  return r?.ok ? Response.json({ ok: true }) : fail('db_error', 502)
}
