// v1.6: янги хабар ва қўнғироқ ҳақида билдиришнома: аввал push; у етмаган одамга — Telegram (уланган бўлса).
// Ҳаммаси after() ичида чақирилади: хабар юборган одам буни кутмайди.
import { tg } from '@/lib/telegramServer'
import { getProfile } from './profiles'
import { notifyTelegram, NOTIFY_TEXT } from './chat'
import { pushTo, hiddenFor } from './push'

// Хабар турини аниқлаш (push матни учун).
export function kindOfRow(row) {
  const card = row.media_meta?.card
  if (card) return card.type === 'offer' && card.ref ? 'counter' : card.type
  return row.media_kind || (row.voice_url ? 'voice' : 'text')
}

// Шахсий, эълон, дўкон ёки қўллаб-қувватлаш чатидаги хабар.
export async function notifyMessage(row, name = row.sender_name) {
  const to = row.receiver_uid
  const hidden = (await hiddenFor([to], row.sender_uid, row.listing_id)).has(to)
  const reached = await pushTo([to], () => (hidden
    ? { type: 'msg', kind: 'text', name: '', tag: 'mish-hidden', open: null }
    : { type: 'msg', kind: kindOfRow(row), name, tag: `chat|${row.listing_id}|${row.sender_uid}`, open: { listingId: row.listing_id, peer: row.sender_uid } }))
  if (!reached.has(to)) await notifyTelegram(to)
}

// Гуруҳ хабари: push етмаганларга Telegram.
export async function notifyGroup(group, uids, from, kind) {
  const hidden = await hiddenFor(uids, group.id, 'group')
  const reached = await pushTo(uids, (uid) => (hidden.has(uid)
    ? { type: 'msg', kind: 'text', name: '', tag: 'mish-hidden', open: null }
    : { type: 'msg', kind, name: '👥 ' + group.name, from, tag: `chat|group|${group.id}`, open: { listingId: 'group', peer: group.id } }))
  const text = `👥 «${group.name}» гуруҳида янги хабар (${from}). Жавоб бериш учун: https://mish.uz`
  await Promise.all(uids.filter((u) => !reached.has(u)).map(async (u) => {
    const p = await getProfile(u).catch(() => null)
    if (p?.telegram_id) await tg('sendMessage', { chat_id: p.telegram_id, text: hidden.has(u) ? NOTIFY_TEXT : text }).catch(() => null)
  }))
}

// Қўнғироқ: 45 сониядан кейин эскиради. «Жавобсиз» ўша билдиришноманинг ўрнига чиқади (tag бир хил).
export async function pushCall(to, call, missed = false) {
  const hidden = (await hiddenFor([to], call.caller_uid)).has(to)
  await pushTo([to], () => ({
    type: missed ? 'missed' : 'call', kind: missed ? 'missed' : 'call_' + call.kind, name: hidden ? '' : call.caller_name || 'MIŞ', tag: 'call|' + call.id,
    open: missed && !hidden ? { listingId: 'dm', peer: call.caller_uid } : null,
  }), missed ? {} : { ttl: 45 })
}

export async function pushGroupCall(uids, group, call) {
  const hidden = await hiddenFor(uids, group.id, 'group')
  await pushTo(uids, (uid) => (hidden.has(uid) ? null : { type: 'msg', kind: 'call_group', name: '👥 ' + group.name, tag: 'call|' + call.id, open: { listingId: 'group', peer: group.id } }), { ttl: 300 })
}
