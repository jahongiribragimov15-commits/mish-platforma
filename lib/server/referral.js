// «Дўстингни таклиф қил — эълонинг 3 кун бепул TOP'да».
// Ҳар бир қўшилган дўст (referrals қатори, used_at бўш) — битта фойдаланилмаган TOP ҳуқуқи.
import crypto from 'crypto'
import { supaFetch, tg } from '@/lib/telegramServer'
import { getProfile } from './profiles'

export const TOP_DAYS = 3
export const MONTHLY_CAP = 10          // бир фойдаланувчига 30 кунда кўпи билан шунча мукофот
const NEW_ACCOUNT_HOURS = 48           // фақат янги рўйхатдан ўтганлар ҳисобланади
export const REF_RE = /^[a-z0-9]{6,16}$/

const enc = encodeURIComponent
const newCode = () => crypto.randomBytes(8).toString('hex').slice(0, 10)

async function rows(path, options) {
  const r = await supaFetch(path, options)
  if (!r?.ok) {
    const text = r ? await r.text().catch(() => '') : ''
    const err = new Error(/PGRST205|42P01|schema cache/i.test(text) ? 'v11_not_ready' : 'db_error')
    err.status = r?.status
    throw err
  }
  return r.status === 204 ? [] : r.json().catch(() => [])
}

export async function referralCode(uid) {
  const find = () => rows(`/referral_codes?uid=eq.${enc(uid)}&select=code&limit=1`)
  let [row] = await find()
  if (!row) {
    await rows('/referral_codes?on_conflict=uid', {
      method: 'POST',
      headers: { Prefer: 'resolution=ignore-duplicates,return=minimal' },
      body: JSON.stringify([{ uid, code: newCode() }]),
    })
    ;[row] = await find()
  }
  return row?.code || ''
}

export async function referralStats(uid) {
  const list = await rows(`/referrals?inviter_uid=eq.${enc(uid)}&select=used_at&limit=1000`)
  return { joined: list.length, credits: list.filter((x) => !x.used_at).length }
}

// Натижа: { ok } ёки { reason } — 'bad_code' | 'self' | 'not_new' | 'used' | 'limit'.
export async function claimReferral(identity, code) {
  if (!REF_RE.test(code)) return { reason: 'bad_code' }
  const [owner] = await rows(`/referral_codes?code=eq.${code}&select=uid&limit=1`)
  if (!owner) return { reason: 'bad_code' }
  if (owner.uid === identity.uid) return { reason: 'self' }

  const [done] = await rows(`/referrals?invitee_uid=eq.${enc(identity.uid)}&select=invitee_uid&limit=1`)
  if (done) return { reason: 'used' }

  const profile = await getProfile(identity.uid)
  const created = identity.createdAt || profile?.created_at
  if (!created || Date.now() - new Date(created).getTime() > NEW_ACCOUNT_HOURS * 3600000) return { reason: 'not_new' }

  // Бир одам иккинчи кириш усули билан ўзини ўзи таклиф қилмаслиги учун.
  const inviter = await getProfile(owner.uid)
  const tgId = identity.tgId || profile?.telegram_id
  if (tgId && inviter?.telegram_id && String(inviter.telegram_id) === String(tgId)) return { reason: 'self' }
  const digits = (v) => String(v || '').replace(/\D/g, '').slice(-9)
  if (identity.phone && digits(identity.phone) === digits(inviter?.phone)) return { reason: 'self' }

  const since = enc(new Date(Date.now() - 30 * 86400000).toISOString())
  const recent = await rows(`/referrals?inviter_uid=eq.${enc(owner.uid)}&created_at=gt.${since}&select=invitee_uid&limit=${MONTHLY_CAP}`)
  if (recent.length >= MONTHLY_CAP) return { reason: 'limit' }

  try {
    await rows('/referrals', { method: 'POST', body: JSON.stringify({ invitee_uid: identity.uid, inviter_uid: owner.uid }) })
  } catch (e) {
    if (e.status === 409) return { reason: 'used' }
    throw e
  }
  if (inviter?.telegram_id) {
    await tg('sendMessage', {
      chat_id: inviter.telegram_id,
      text: `🎁 Do'stingiz MIŞ'ga qo'shildi! Endi 1 ta e'loningizni ${TOP_DAYS} kunga bepul 🔥 TOP'ga chiqarishingiz mumkin («Mening e'lonlarim» bo'limi).`,
    })
  }
  return { ok: true }
}

// Битта ҳуқуқни сарфлаб, эълонни 3 кунга TOP'га чиқаради. Эълон муддати ва ўзи ўзгармайди.
export async function boostListing(identity, listing) {
  const free = await rows(`/referrals?inviter_uid=eq.${enc(identity.uid)}&used_at=is.null&select=invitee_uid&order=created_at.asc&limit=3`)
  const now = new Date()
  for (const credit of free) {
    // used_at=is.null шарти параллел сўровда бир ҳуқуқ икки марта ишлатилишига йўл қўймайди.
    const taken = await rows(`/referrals?invitee_uid=eq.${enc(credit.invitee_uid)}&used_at=is.null`, {
      method: 'PATCH',
      headers: { Prefer: 'return=representation' },
      body: JSON.stringify({ used_at: now.toISOString(), listing_id: listing.id }),
    })
    if (!taken.length) continue
    const until = new Date(now.getTime() + TOP_DAYS * 86400000).toISOString()
    let updated = []
    try {
      updated = await rows(`/listings?id=eq.${listing.id}&or=(top_until.is.null,top_until.lt.${enc(now.toISOString())})`, {
        method: 'PATCH',
        headers: { Prefer: 'return=representation' },
        body: JSON.stringify({ top_until: until }),
      })
    } finally {
      if (!updated.length) {
        await supaFetch(`/referrals?invitee_uid=eq.${enc(credit.invitee_uid)}`, { method: 'PATCH', body: JSON.stringify({ used_at: null, listing_id: null }) })
      }
    }
    return updated.length ? { ok: true, until } : { reason: 'already_top' }
  }
  return { reason: 'no_credit' }
}
