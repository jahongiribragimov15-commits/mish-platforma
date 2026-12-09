// v17: @username — сервер ёрдамчилари (бандлигини текшириш, қидирув).
import { supaFetch } from '@/lib/telegramServer'
import { usernameProblem } from '@/lib/username'

const enc = encodeURIComponent
// supabase_v17.sql ҳали ишга туширилмаган (устун ёки жадвал йўқ).
export const notReadyText = (text) => /PGRST204|PGRST205|42P01|42703|Could not find|does not exist|schema cache/i.test(text || '')
// Ноёблик бузилди: индекс ёки жадваллараро триггер (username_taken).
export const usernameConflict = (text) => /23505|username_taken/.test(text || '') && /username/i.test(text || '')

async function read(path) {
  const r = await supaFetch(path).catch(() => null)
  if (r?.ok) return { rows: await r.json() }
  const text = r ? await r.text().catch(() => '') : ''
  return { rows: [], notReady: notReadyText(text), error: true }
}

// Ким олган: { kind:'user', uid } | { kind:'shop', id, ownerKey } | null;  { notReady } — SQL ишга туширилмаган.
export async function usernameOwner(name) {
  const [p, s] = await Promise.all([
    read(`/profiles?username=eq.${enc(name)}&select=uid&limit=1`),
    read(`/shops?username=eq.${enc(name)}&select=id,owner_key&limit=1`),
  ])
  if (p.notReady || s.notReady) return { notReady: true }
  if (p.error || s.error) return { error: true }
  if (p.rows[0]) return { kind: 'user', uid: p.rows[0].uid }
  if (s.rows[0]) return { kind: 'shop', id: s.rows[0].id, ownerKey: s.rows[0].owner_key }
  return null
}

// 'free' | 'mine' | 'taken' | 'short' | 'format' | 'reserved' | 'not_ready' | 'error'
export async function usernameStatus(name, uid, kind) {
  const problem = usernameProblem(name)
  if (problem) return problem
  const owner = await usernameOwner(name)
  if (!owner) return 'free'
  if (owner.notReady) return 'not_ready'
  if (owner.error) return 'error'
  if (owner.kind === kind && (kind === 'user' ? owner.uid === uid : owner.ownerKey === uid)) return 'mine'
  return 'taken'
}

// Профил ёки дўкон сақланишидан олдин: { value } (null — ўчириш) ёки { error, status }.
// Устун ҳали йўқ бўлса — қолган маълумот сақланади, username эса { skip } билан ташлаб кетилади.
export async function claimCheck(name, uid, kind) {
  if (!name) return { value: null }
  const st = await usernameStatus(name, uid, kind)
  if (st === 'free' || st === 'mine') return { value: name }
  if (st === 'not_ready') return { skip: true }
  if (st === 'taken') return { error: 'username_taken', status: 409 }
  if (st === 'error') return { error: 'db_error', status: 502 }
  return { error: 'username_' + st, status: 400 }
}

// «_» LIKE'да битта белги ўрнида ишлайди — натижа кейин startsWith билан аниқ сараланади.
const like = (v) => enc(v + '*')
const fullName = (p) => [p.first_name, p.last_name].filter(Boolean).join(' ') || p.name || ''
const photoOf = (v) => {
  const s = String(v || '')
  return s && !s.includes('api.telegram.org') && s.length < 150000 ? s : ''
}

// Чатдаги қидирув. Махфийлик: одамлар фақат @username бўйича (Telegram'дагидек),
// дўконлар эса очиқ — номи бўйича ҳам топилади. Ўзи ва ўз дўкони чиқмайди.
export async function searchPeople(query, me) {
  const raw = String(query || '').trim().slice(0, 40)
  const handle = raw.replace(/^@+/, '').toLowerCase()
  const isHandle = /^[a-z0-9_]{2,32}$/.test(handle)
  const words = raw.replace(/^@+/, '').replace(/[%*,()\\"'.:]/g, ' ').trim()
  const out = []

  const users = isHandle && handle.length >= 3
    ? await read(`/profiles?username=like.${like(handle)}&blocked=eq.false&select=uid,username,first_name,last_name,name,photo_url,is_verified&order=username.asc&limit=8`)
    : { rows: [] }
  for (const p of users.rows) {
    if (p.uid === me || !String(p.username || '').startsWith(handle)) continue
    out.push({ kind: 'user', username: p.username, name: fullName(p) || '@' + p.username, photo: photoOf(p.photo_url), verified: !!p.is_verified, peer: p.uid })
  }

  if (words.length >= 2 || isHandle) {
    const cols = 'id,owner_key,slug,name,logo,verified,category'
    const byName = words.length >= 2 ? [`name.ilike."*${words}*"`] : []
    const byHandle = isHandle ? [`username.like.${handle}*`] : []
    const or = (groups) => 'or=' + enc(`(${groups.join(',')})`)
    let shops = { rows: [] }
    if (byName.length + byHandle.length) {
      shops = await read(`/shops?hidden=eq.false&${or([...byHandle, ...byName])}&select=${cols},username&order=verified.desc,created_at.desc&limit=8`)
      // supabase_v17.sql ҳали йўқ — фақат номи бўйича.
      if (shops.notReady && byName.length) shops = await read(`/shops?hidden=eq.false&${or(byName)}&select=${cols}&order=verified.desc,created_at.desc&limit=8`)
    }
    for (const s of shops.rows) {
      if (s.owner_key === me) continue
      // Фақат username бўйича топилган бўлса — аниқ бошланиши шарт.
      if (!byName.length && !String(s.username || '').startsWith(handle)) continue
      out.push({ kind: 'shop', username: s.username || '', name: s.name, photo: photoOf(s.logo), verified: !!s.verified, peer: s.owner_key, shopId: s.id, slug: s.slug, category: s.category })
    }
  }

  // Аниқ мос келган @username энг юқорида, кейин тасдиқланганлар.
  const rank = (x) => (x.username && x.username === handle ? 0 : x.username && x.username.startsWith(handle) ? 1 : 2) * 2 + (x.verified ? 0 : 1)
  return { results: out.sort((a, b) => rank(a) - rank(b)).slice(0, 12), notReady: !!users.notReady }
}
