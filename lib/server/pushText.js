// v1.6: push матнлари (қабул қилувчининг илова тилида). Хабар мазмуни ҳеч қачон қўшилмайди.
import { localize } from '@/lib/translit'

// [ўзбек лотин, рус, инглиз]; кирилл автоматик ўгирилади.
const T = {
  text: ['Yangi xabar', 'Новое сообщение', 'New message'],
  image: ['📷 Rasm', '📷 Фото', '📷 Photo'],
  video: ['🎬 Video', '🎬 Видео', '🎬 Video'],
  file: ['📎 Fayl', '📎 Файл', '📎 File'],
  voice: ['🎤 Ovozli xabar', '🎤 Голосовое сообщение', '🎤 Voice message'],
  location: ['📍 Lokatsiya', '📍 Геолокация', '📍 Location'],
  offer: ['💰 Narx taklifi', '💰 Предложение цены', '💰 Price offer'],
  counter: ['💰 Boshqa narx taklif qildi', '💰 Предлагает другую цену', '💰 Suggested another price'],
  offer_ok: ['✅ Narxingizga rozi', '✅ Согласие с вашей ценой', '✅ Accepted your price'],
  call_audio: ["📞 Qo'ng'iroq qilyapti", '📞 Звонит вам', '📞 Is calling you'],
  call_video: ["📹 Video qo'ng'iroq qilyapti", '📹 Видеозвонок', '📹 Is video calling you'],
  call_group: ['🎙️ Ovozli suhbat boshlandi', '🎙️ Начался голосовой чат', '🎙️ Voice chat started'],
  missed: ["📞 Javobsiz qo'ng'iroq", '📞 Пропущенный звонок', '📞 Missed call'],
}
const LANGS = ['lat', 'ru', 'en']
export const PUSH_LANGS = ['lat', 'cyr', 'ru', 'en']

export function makePushText({ kind, name, from }, lang) {
  const row = T[kind] || T.text
  const line = lang === 'cyr' ? localize(row[0], 'cyr') : row[Math.max(0, LANGS.indexOf(lang))]
  // from — гуруҳда ким ёзгани.
  return { title: name || 'MIŞ', body: from ? `${from}: ${line}` : line }
}
