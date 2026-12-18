// Аккаунтни ва унга тегишли БАРЧА маълумотни ўчириш (Google Play талаби).
import { supaConfig, supaFetch } from '@/lib/telegramServer'

const enc = encodeURIComponent

// Storage папкасидаги барча файллар (images/<uid>/, shops/<uid>/, voices/<uid>/).
export async function purgeFolder(bucket, folder) {
  const { url, key } = supaConfig()
  if (!folder || folder.includes('..') || !process.env.SUPABASE_SERVICE_ROLE_KEY) return
  const headers = { apikey: key, Authorization: 'Bearer ' + key, 'Content-Type': 'application/json' }
  for (let round = 0; round < 10; round++) {
    const res = await fetch(`${url}/storage/v1/object/list/${bucket}`, {
      method: 'POST', cache: 'no-store', headers,
      body: JSON.stringify({ prefix: folder + '/', limit: 1000, offset: 0 }),
    }).catch(() => null)
    const items = res?.ok ? await res.json().catch(() => []) : []
    const prefixes = items.filter((x) => x?.name && x.id).map((x) => `${folder}/${x.name}`)
    if (!prefixes.length) return
    await fetch(`${url}/storage/v1/object/${bucket}`, { method: 'DELETE', cache: 'no-store', headers, body: JSON.stringify({ prefixes }) }).catch(() => null)
    if (prefixes.length < 1000) return
  }
}

async function del(path) {
  const r = await supaFetch(path, { method: 'DELETE' }).catch(() => null)
  // Жадвал ҳали яратилмаган бўлса (эски база) — ўтказиб юборамиз.
  if (r && !r.ok && r.status !== 404) {
    const text = await r.text().catch(() => '')
    if (!/PGRST205|42P01|does not exist/i.test(text)) throw new Error('db ' + r.status + ' ' + path.split('?')[0])
  }
}

async function list(path) {
  const r = await supaFetch(path).catch(() => null)
  return r?.ok ? r.json() : []
}

export async function deleteAccountData(identity) {
  const uid = identity.uid
  const u = enc(uid)
  const authId = identity.authId && /^[0-9a-f-]{36}$/i.test(identity.authId) ? identity.authId : ''

  // 1) Дўкон: ҳужжатлар, товарлар (listings.shop_id cascade), буюртмалар, ариза — cascade.
  const shops = await list(`/shops?owner_key=eq.${u}&select=id`)
  for (const s of shops) {
    const docs = await list(`/shop_verifications?shop_id=eq.${s.id}&select=doc_path,photo_path`)
    const paths = docs.flatMap((d) => [d.doc_path, d.photo_path]).filter(Boolean)
    if (paths.length) {
      const { url, key } = supaConfig()
      await fetch(`${url}/storage/v1/object/verification`, {
        method: 'DELETE', cache: 'no-store',
        headers: { apikey: key, Authorization: 'Bearer ' + key, 'Content-Type': 'application/json' },
        body: JSON.stringify({ prefixes: paths }),
      }).catch(() => null)
    }
  }
  await del(`/shops?owner_key=eq.${u}`)

  // 2) Эълонлар (изоҳлар, шикоятлар, статистика, расмлар — cascade).
  await del(`/listings?owner_key=eq.${u}`)
  if (authId) await del(`/listings?owner_auth_id=eq.${authId}`)

  // 3) Ёзишмалар, буюртмалар, қидирув обуналари, таклифлар, блоклар, шикоятлар, кириш маълумотлари.
  await del(`/messages?sender_uid=eq.${u}`)
  await del(`/messages?receiver_uid=eq.${u}`)
  await del(`/saved_messages?owner_uid=eq.${u}`)
  // v18: seyf PIN'и, яширилган ва мустаҳкамланган чатлар (ўзиники ва бошқаларда унга тегишли белгилар).
  await del(`/chat_prefs?uid=eq.${u}`)
  await del(`/hidden_chats?owner_uid=eq.${u}`)
  await del(`/pinned_chats?owner_uid=eq.${u}`)
  await del(`/hidden_chats?peer_uid=eq.${u}`)
  await del(`/pinned_chats?peer_uid=eq.${u}`)
  // v18.2: Instagram тасдиқлаш сўрови.
  await del(`/instagram_claims?uid=eq.${u}`)
  await del(`/orders?buyer_uid=eq.${u}`)
  await del(`/saved_searches?uid=eq.${u}`)
  await del(`/shop_subscriptions?user_key=eq.${u}`)
  await del(`/listing_likes?user_key=eq.${u}`)
  await del(`/story_likes?user_key=eq.${u}`)
  await del(`/story_views?viewer_key=eq.${enc('u:' + uid)}`)
  await del(`/referral_codes?uid=eq.${u}`)
  await del(`/referrals?inviter_uid=eq.${u}`)
  await del(`/referrals?invitee_uid=eq.${u}`)
  await del(`/user_blocks?blocker_uid=eq.${u}`)
  await del(`/user_blocks?blocked_uid=eq.${u}`)
  await del(`/reports?reporter_uid=eq.${u}`)
  await del(`/reports?target_uid=eq.${u}`)
  await del(`/credentials?uid=eq.${u}`)
  await del(`/login_sessions?uid=eq.${u}`)
  // v1.6: push обуналари.
  await del(`/push_subscriptions?uid=eq.${u}`)
  // v1.7: охирги фаоллик вақти.
  await del(`/user_presence?uid=eq.${u}`)
  // v1.2: гуруҳлар ва қўнғироқлар. Эгаси бўлган гуруҳ энг эски аъзога ўтади; аъзо қолмаса — ўчирилади.
  const owned = await list(`/groups?owner_uid=eq.${u}&select=id`)
  for (const g of owned) {
    const gid = enc(g.id)
    const next = await list(`/group_members?group_id=eq.${gid}&uid=neq.${u}&select=uid&order=joined_at.asc&limit=1`)
    if (next[0]?.uid) {
      await supaFetch(`/group_members?group_id=eq.${gid}&uid=eq.${enc(next[0].uid)}`, { method: 'PATCH', body: JSON.stringify({ role: 'owner' }) }).catch(() => null)
      await supaFetch(`/groups?id=eq.${gid}`, { method: 'PATCH', body: JSON.stringify({ owner_uid: next[0].uid, updated_at: new Date().toISOString() }) }).catch(() => null)
    } else {
      await del(`/groups?id=eq.${gid}`)
    }
  }
  await del(`/group_messages?sender_uid=eq.${u}`)
  await del(`/group_members?uid=eq.${u}`)
  await del(`/call_signals?from_uid=eq.${u}`)
  await del(`/call_signals?to_uid=eq.${u}`)
  await del(`/call_participants?uid=eq.${u}`)
  await del(`/calls?caller_uid=eq.${u}`)
  await del(`/calls?callee_uid=eq.${u}`)
  // v1.2.1: ўзининг контактлари ва бошқаларнинг «Kontaktlarim» рўйхатидаги ёзуви.
  await del(`/user_contacts?owner_uid=eq.${u}`)
  await del(`/user_contacts?contact_uid=eq.${u}`)
  if (identity.provider === 'phone' && identity.phone) await del(`/phone_verifications?phone=eq.${enc(identity.phone)}`)

  // 4) Профил.
  await del(`/profiles?uid=eq.${u}`)
  if (authId) await del(`/profiles?auth_id=eq.${authId}`)

  // 5) Файллар.
  await Promise.all([
    purgeFolder('images', uid), purgeFolder('shops', uid), purgeFolder('voices', uid),
    purgeFolder('stories', uid), purgeFolder('chat-media', uid), purgeFolder('vault', uid),
  ])

  // 6) Gmail/Email (Supabase Auth) фойдаланувчиси.
  if (authId && process.env.SUPABASE_SERVICE_ROLE_KEY) {
    const { url, key } = supaConfig()
    await fetch(`${url}/auth/v1/admin/users/${authId}`, {
      method: 'DELETE', cache: 'no-store', headers: { apikey: key, Authorization: 'Bearer ' + key },
    }).catch(() => null)
  }
}
