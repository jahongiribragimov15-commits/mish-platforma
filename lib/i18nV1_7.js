// v1.7: хабарни ўчириш, суҳбатдош профили ва оффлайн режим.
// Кирилл матни лотин матнидан автоматик ўгирилади (KEEP'даги сўзлар ўзгармайди).
import { localize } from './translit'

const T = {
  // v1.8.3: рухсат этилмаган файл тури.
  storyFileNotAllowed: ['Istoriya uchun faqat rasm yoki video yuklash mumkin.', 'Для истории можно загрузить только фото или видео.', 'Stories accept only photos or videos.'],
  fileNotAllowed: ["Bu turdagi faylni yuborib bo'lmaydi. Faqat rasm, video, audio yoki PDF.", 'Такой файл отправить нельзя. Только фото, видео, аудио или PDF.', 'This file type cannot be sent. Only photos, videos, audio or PDF.'],
  savedForward: ["Seyfga saqlash", 'В сейф', 'Save to vault'],
  msgDeleteFailed: ["O'chirib bo'lmadi. Qayta urinib ko'ring.", 'Не удалось удалить. Попробуйте ещё раз.', 'Could not delete. Please try again.'],
  voiceShort: ["Juda qisqa: kamida 1 soniya yozing", 'Слишком коротко: запишите хотя бы 1 секунду', 'Too short: record at least 1 second'],

  peerOnline: ["onlayn", 'в сети', 'online'],
  peerSeenMin: ["{n} daqiqa oldin onlayn edi", 'в сети {n} мин назад', 'last seen {n} min ago'],
  peerSeenToday: ["bugun {time} da onlayn edi", 'в сети сегодня в {time}', 'last seen today at {time}'],
  peerSeenYesterday: ["kecha {time} da onlayn edi", 'в сети вчера в {time}', 'last seen yesterday at {time}'],
  peerSeenDate: ["{date} kuni onlayn edi", 'в сети {date}', 'last seen {date}'],
  peerCall: ["Qo'ng'iroq", 'Звонок', 'Call'],
  peerVideo: ["Video", 'Видео', 'Video'],
  peerRisk: ["Bloklash / Shikoyat", 'Блок / Жалоба', 'Block / Report'],
  peerShop: ["Do'koni", 'Магазин', 'Shop'],
  peerListings: ["Faol e'lonlari", 'Активные объявления', 'Active listings'],
  peerMedia: ["Umumiy media", 'Общие медиа', 'Shared media'],
  peerMediaNone: ["Bu chatda hali rasm, ovoz yoki lokatsiya yo'q", 'В этом чате пока нет фото, голосовых и геолокаций', 'No photos, voice messages or locations in this chat yet'],
  peerPhotos: ["Rasmlar", 'Фото', 'Photos'],
  peerVoices: ["Ovozlar", 'Голосовые', 'Voice'],
  peerPlaces: ["Lokatsiyalar", 'Места', 'Places'],

  offlineBadge: ["Offlayn rejim", 'Офлайн-режим', 'Offline mode'],
  offlineNoData: ["Internet yo'q. Bu chat telefonda hali saqlanmagan.", 'Нет интернета. Этот чат ещё не сохранён на телефоне.', 'No internet. This chat is not saved on your phone yet.'],
}

const KEEP = /(\bMIŞ|\{[a-z]+\})/g
const cyr = (s) => s.split(KEEP).map((part, i) => (i % 2 ? part : localize(part, 'cyr'))).join('')
const pick = (i, map) => Object.fromEntries(Object.entries(T).map(([k, v]) => [k, map ? map(v[i]) : v[i]]))

export const V1_7_STRINGS = {
  lat: pick(0),
  cyr: pick(0, cyr),
  ru: pick(1),
  en: pick(2),
}
