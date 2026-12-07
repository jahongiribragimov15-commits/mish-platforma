import crypto from 'crypto'
import { isId } from '@/lib/server/session'
import { upsertProfile } from '@/lib/server/profiles'
import { removeAlertByTelegram } from '@/lib/server/alerts'
import { removeFollowByTelegram } from '@/lib/server/follows'
import { supaFetch, supaConfig, tg, getUserPhoto, webhookSecret, siteOrigin } from '@/lib/telegramServer'
import { isToken, isScanned, quickCode, findSession, moveSession, removeSession, confirmSession, createHandoff } from '@/lib/server/telegramLogin'

function safeEqual(a, b) {
  const A = Buffer.from(String(a || ''))
  const B = Buffer.from(String(b || ''))
  return A.length > 0 && A.length === B.length && crypto.timingSafeEqual(A, B)
}

const done = () => Response.json({ ok: true })
const EXPIRED = 'Кириш ҳаволаси эскирган. Сайтда «Telegram орқали кириш» тугмасини қайта босинг.'

// /start login_TOKEN: тезкор код ва «✅ Киришни тасдиқлаш» тугмаси юборилади.
async function askConfirm(chatId, from, token) {
  const { row } = isToken(token) ? await findSession(token) : {}
  const free = row && (row.status === 'pending' || (isScanned(row.status) && String(row.telegram_id) === String(from.id)))
  if (!free) return tg('sendMessage', { chat_id: chatId, text: EXPIRED })

  if (row.status === 'pending') {
    const name = [from.first_name, from.last_name].filter(Boolean).join(' ') || from.username || 'Telegram'
    const photo = await getUserPhoto(from.id)
    const saved = await moveSession(token, 'pending', { status: 'scan:0', telegram_id: from.id, name, username: from.username || '', photo_url: photo })
    if (!saved) return tg('sendMessage', { chat_id: chatId, text: EXPIRED })
  }

  return tg('sendMessage', {
    chat_id: chatId,
    parse_mode: 'HTML',
    text: [
      '🔐 <b>MIŞ га кириш сўрови</b>',
      '',
      'Сайтда ўзингиз «Telegram орқали кириш» ни босган бўлсангиз, пастдаги тугма билан тасдиқланг — браузерингиз ўзи киради.',
      '',
      `Тезкор код: <code>${quickCode(token, from.id)}</code>`,
      '',
      '⚠️ Кодни ҳеч кимга берманг. Сиз сўрамаган бўлсангиз, «Бу мен эмас» ни босинг.',
    ].join('\n'),
    reply_markup: {
      inline_keyboard: [
        [{ text: '✅ Киришни тасдиқлаш', callback_data: 'ok:' + token }],
        [{ text: '❌ Бу мен эмас', callback_data: 'no:' + token }],
      ],
    },
  })
}

async function onButton(req, query) {
  const [action, token] = String(query.data || '').split(':')
  const chatId = query.message?.chat?.id
  const messageId = query.message?.message_id
  if (action === 'unsub' || action === 'unfollow') {
    const removed = await (action === 'unsub' ? removeAlertByTelegram : removeFollowByTelegram)(token, query.from?.id).catch(() => false)
    await tg('answerCallbackQuery', { callback_query_id: query.id, text: removed ? '🔕 Obuna bekor qilindi' : "Bekor qilib bo'lmadi, qayta bosing" })
    // Эълон ҳаволаси қолади, фақат бекор қилиш тугмаси олинади.
    if (removed && chatId) {
      const keep = (query.message?.reply_markup?.inline_keyboard || []).filter((row) => !row.some((b) => b.callback_data))
      await tg('editMessageReplyMarkup', { chat_id: chatId, message_id: messageId, reply_markup: { inline_keyboard: keep } })
    }
    return
  }
  const reply = async (text, keyboard) => {
    await tg('answerCallbackQuery', { callback_query_id: query.id })
    if (chatId) await tg('editMessageText', { chat_id: chatId, message_id: messageId, text, reply_markup: { inline_keyboard: keyboard || [] } })
  }

  const { row, error } = isToken(token) ? await findSession(token) : {}
  if (error) return tg('answerCallbackQuery', { callback_query_id: query.id, text: 'Хатолик, яна босинг.' })
  // Тугмани фақат Start босган одамнинг ўзи ишлата олади.
  if (!row || String(row.telegram_id) !== String(query.from?.id)) return reply(EXPIRED)

  if (action === 'no') {
    await removeSession(token)
    return reply('❌ Кириш бекор қилинди.')
  }
  if (row.status !== 'confirmed' && !(isScanned(row.status) && (await confirmSession(row)))) return reply(EXPIRED)

  const origin = siteOrigin(req)
  const handoff = await createHandoff(row)
  // Калит манзилнинг # қисмида — сервер логларига тушмайди.
  const url = origin && handoff ? `${origin}/telegram-done#h=${handoff}` : ''
  return reply(
    '✅ Тасдиқланди! Энди Safari / Chrome браузерингизга қайтинг — аккаунтга ўзи киради.',
    url ? [[{ text: '🌐 Ёки шу ерда давом этиш', url }]] : []
  )
}

export async function POST(req) {
  // Telegram юборадиган махфий калитни текширамиз.
  const secret = req.headers.get('x-telegram-bot-api-secret-token') || ''
  if (!safeEqual(secret, webhookSecret())) {
    return Response.json({ ok: false, error: 'secret_notogri' }, { status: 401 })
  }

  const update = await req.json().catch(() => null)
  if (!update) return Response.json({ ok: false }, { status: 400 })

  if (update.callback_query) {
    if (supaConfig().ok) await onButton(req, update.callback_query)
    return done()
  }

  const msg = update.message || update.edited_message
  if (!msg || !msg.chat) return done()

  const chatId = msg.chat.id
  const from = msg.from || {}
  const text = String(msg.text || '').trim()

  if (!text.startsWith('/start')) return done()

  // Хабарномани улаш: /start link_КОД
  if (text.startsWith('/start link_')) {
    const link = text.slice('/start link_'.length).trim()
    const r = isId(link) ? await supaFetch(`/login_sessions?code=eq.${link}&status=eq.link&select=*&limit=1`) : null
    const row = r?.ok ? (await r.json())[0] : null
    const fresh = row && Date.now() - new Date(row.created_at).getTime() < 30 * 60000
    const saved = fresh && row.uid ? await upsertProfile({ uid: row.uid, telegram_id: from.id }) : null
    if (saved) await supaFetch(`/login_sessions?code=eq.${link}`, { method: 'DELETE' })
    await tg('sendMessage', { chat_id: chatId, text: saved ? '✅ Билдиришномалар уланди. Янги хабарлар ҳақида шу ерга ёзамиз.' : 'Ҳавола эскирган. Сайтдаги профил созламаларидан қайта уланинг.' })
    return done()
  }

  const token = text.startsWith('/start login_') ? text.slice('/start login_'.length).trim() : ''
  if (!token) {
    await tg('sendMessage', { chat_id: chatId, text: 'MIŞ га кириш учун сайтдаги «Telegram орқали кириш» тугмасини босинг.' })
  } else if (!supaConfig().ok) {
    await tg('sendMessage', { chat_id: chatId, text: 'Хатолик: база уланмаган.' })
  } else {
    await askConfirm(chatId, from, token)
  }
  return done()
}

export async function GET() {
  return Response.json({ ok: true, info: 'MIŞ Telegram webhook' })
}
