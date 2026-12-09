// v17: Apple (iCloud) орқали кириш, ягона @username ва чатда қидирув, «Saqlangan xabarlar».
// Кирилл матни лотин матнидан автоматик ўгирилади (KEEP'даги сўзлар ўзгармайди).
import { localize } from './translit'

const T = {
  // Apple
  loginApple: ['Apple bilan kirish', 'Войти через Apple', 'Sign in with Apple'],
  appleNotConfigured: [
    "Apple orqali kirish hali ulanmagan. Hozircha Telegram, Google yoki email orqali kiring.",
    'Вход через Apple пока не подключён. Пока войдите через Telegram, Google или email.',
    'Sign in with Apple is not connected yet. For now, use Telegram, Google or email.',
  ],
  authCancelled: ['Kirish bekor qilindi', 'Вход отменён', 'Sign-in was cancelled'],
  authWaiting: ['Kirish tekshirilmoqda…', 'Проверяем вход…', 'Signing you in…'],

  // @username
  usernameLabel: ['Username', 'Имя пользователя', 'Username'],
  usernameHint: [
    "Kichik lotin harflari, raqam va _ — kamida 4 ta belgi. Sizni chatda @username orqali topishadi.",
    'Строчные латинские буквы, цифры и _ — минимум 4 символа. По @username вас найдут в чате.',
    'Lowercase Latin letters, digits and _ — at least 4 characters. People find you in chat by @username.',
  ],
  usernameShopHint: [
    "Xaridorlar do'koningizni chatda @username orqali darhol topadi",
    'Покупатели сразу найдут магазин в чате по @username',
    'Buyers instantly find your shop in chat by @username',
  ],
  usernameChecking: ['Tekshirilmoqda…', 'Проверяем…', 'Checking…'],
  usernameFree: ["Bo'sh", 'Свободно', 'Available'],
  usernameTaken: ['Band', 'Занято', 'Taken'],
  usernameMine: ['Sizniki', 'Ваш', 'Yours'],
  usernameTakenMsg: ['Bu @username band — boshqasini tanlang', 'Этот @username занят — выберите другой', 'This @username is taken — choose another'],
  usernameRules: [
    "Kamida 4 ta belgi: lotin harfi bilan boshlansin, faqat a–z, 0–9 va _",
    'Минимум 4 символа: начинается с латинской буквы, только a–z, 0–9 и _',
    'At least 4 characters: start with a letter, only a–z, 0–9 and _',
  ],
  usernameReserved: ['Bu nom band qilingan (rasmiy nomlar)', 'Это имя зарезервировано', 'This name is reserved'],
  usernameNotReady: [
    "@username uchun bazani yangilash kerak (supabase_v17.sql)",
    'Для @username нужно обновить базу (supabase_v17.sql)',
    'The database needs an update for @username (supabase_v17.sql)',
  ],
  usernameCopied: ['{name} havolasi nusxalandi', 'Ссылка {name} скопирована', '{name} link copied'],
  usernameCopyHint: ['Bosing — havola nusxalanadi', 'Нажмите — ссылка скопируется', 'Tap to copy the link'],

  // Чатдаги қидирув
  chatSearchPh: ["@username yoki ism bo'yicha qidirish...", 'Поиск по @username или имени...', 'Search by @username or name...'],
  chatSearchChats: ['Chatlar', 'Чаты', 'Chats'],
  chatSearchGlobal: ['Global qidiruv', 'Глобальный поиск', 'Global search'],
  chatSearchNone: ['Hech narsa topilmadi', 'Ничего не найдено', 'Nothing found'],
  chatSearchHint: [
    "Odamlarni @username bo'yicha, do'konlarni nomi bo'yicha ham toping",
    'Людей ищите по @username, магазины — ещё и по названию',
    'Find people by @username, shops by name as well',
  ],
  chatDirect: ['Shaxsiy yozishma', 'Личная переписка', 'Direct message'],
  chatKindShop: ["Do'kon", 'Магазин', 'Shop'],
  chatKindUser: ['Foydalanuvchi', 'Пользователь', 'User'],

  // «Saqlangan xabarlar»
  savedMessages: ['Saqlangan xabarlar', 'Избранное', 'Saved Messages'],
  savedSub: ["Faqat siz ko'rasiz", 'Видите только вы', 'Only you can see this'],
  savedEmpty: [
    "O'zingiz uchun matn, rasm, video, fayl va ovozli xabarlarni shu yerda saqlang. Istalgan chatdagi xabar yoki e'lonni ham shu yerga yuborishingiz mumkin.",
    'Храните здесь текст, фото, видео, файлы и голосовые для себя. Сюда же можно пересылать сообщения из любого чата и объявления.',
    'Keep notes, photos, videos, files and voice messages for yourself here. You can also forward messages from any chat and listings here.',
  ],
  savedForward: ['Saqlangan xabarlarga yuborish', 'Переслать в Избранное', 'Forward to Saved Messages'],
  savedDone: ['Saqlangan xabarlarga yuborildi', 'Сохранено в Избранное', 'Saved to Saved Messages'],
  savedNotReady: [
    "Saqlangan xabarlar uchun bazani yangilash kerak (supabase_v17.sql)",
    'Для «Избранного» нужно обновить базу (supabase_v17.sql)',
    'The database needs an update for Saved Messages (supabase_v17.sql)',
  ],
  savedDeleteAsk: ["Xabar o'chirilsinmi?", 'Удалить сообщение?', 'Delete this message?'],
  fwdFrom: ['Uzatildi: {name}', 'Переслано от {name}', 'Forwarded from {name}'],
  fwdListing: ["E'lon", 'Объявление', 'Listing'],
  copyText: ['Nusxalash', 'Копировать', 'Copy'],
  pinnedLabel: ['Mahkamlangan', 'Закреплено', 'Pinned'],
}

const KEEP = /(supabase_v17\.sql|\{[a-z]+\}|@username|Username|a–z|0–9|\b(?:Apple|iCloud|Telegram|Google|email)\b|MIŞ'?)/g
const cyr = (s) => s.split(KEEP).map((part, i) => (i % 2 ? part : localize(part, 'cyr'))).join('')
const pick = (i, map) => Object.fromEntries(Object.entries(T).map(([k, v]) => [k, map ? map(v[i]) : v[i]]))

export const V17_STRINGS = {
  lat: pick(0),
  cyr: pick(0, cyr),
  ru: pick(1),
  en: pick(2),
}
