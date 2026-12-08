// v14: «Спорткар» дизайни, дўконлар историяси, чат медиа-муҳаррири, овозли пауза, ижтимоий тармоқлар.
// Кирилл матни лотин матнидан автоматик ўгирилади; бренд ва техник сўзлар ўзгармайди.
import { localize } from './translit'

const T = {
  // Дўконлар Историяси
  storiesTitle: ["Do'konlar Istoriyasi", 'Истории магазинов', 'Shop Stories'],
  stories24h: ['24 soat', '24 часа', '24 hours'],
  storyYours: ['Sizning istoriya', 'Ваша история', 'Your story'],
  storyEmpty: ["Do'kon egalari bu yerda 24 soatlik aksiya va yangiliklarini joylaydi", 'Здесь владельцы магазинов публикуют акции и новинки на 24 часа', 'Shop owners post 24-hour deals and news here'],
  storyFirst: ["Birinchi istoriyangizni joylang — 24 soat davomida hamma ko'radi", 'Опубликуйте первую историю — её увидят все в течение 24 часов', 'Post your first story — everyone will see it for 24 hours'],
  storyOpenShop: ["Do'konga o'tish", 'Перейти в магазин', 'Visit shop'],
  storyPrice: ['Narx yoki aksiya (ixtiyoriy)', 'Цена или акция (необязательно)', 'Price or deal (optional)'],
  storyCaption: ["Izoh: chegirma, yangi tovar…", 'Подпись: скидка, новинка…', 'Caption: discount, new arrival…'],
  storyPost: ['Joylash', 'Опубликовать', 'Post'],
  storyPosted: ["Istoriya joylandi — 24 soat ko'rinadi", 'История опубликована — она видна 24 часа', 'Story posted — visible for 24 hours'],
  storyDelete: ["O'chirish", 'Удалить', 'Delete'],
  storyDeleteAsk: ["Bu istoriyani o'chirasizmi?", 'Удалить эту историю?', 'Delete this story?'],
  storyDeleted: ["Istoriya o'chirildi", 'История удалена', 'Story deleted'],
  storyOnlyShops: ["Istoriyani faqat do'kon egalari joylay oladi", 'Истории могут публиковать только владельцы магазинов', 'Only shop owners can post stories'],
  storyVideoLong: ["Video 30 soniyadan oshmasin — qirqish orqali qisqartiring", 'Видео не длиннее 30 секунд — обрежьте его', 'Video must be 30 seconds max — trim it'],
  storiesNotReady: ['Istoriyalar hali yoqilmagan — supabase_v14.sql faylini ishga tushiring', 'Истории ещё не включены — запустите supabase_v14.sql', 'Stories are not enabled yet — run supabase_v14.sql'],
  storyTooMany: ["Bir vaqtda ko'pi bilan 10 ta istoriya", 'Не более 10 активных историй', 'At most 10 active stories'],
  storyNow: ['hozirgina', 'только что', 'just now'],
  storyMinAgo: ['{n} daqiqa oldin', '{n} мин назад', '{n} min ago'],
  storyHourAgo: ['{n} soat oldin', '{n} ч назад', '{n} h ago'],

  // Муҳаррир
  mediaText: ['Matn yozish', 'Текст', 'Text'],
  mediaDraw: ['Qalam bilan chizish', 'Рисовать', 'Draw'],
  mediaCrop: ['Qirqish', 'Обрезать', 'Crop'],
  mediaTrim: ['Videoni qirqish', 'Обрезать видео', 'Trim video'],
  mediaUndo: ['Ortga', 'Отменить', 'Undo'],
  mediaDone: ['Tayyor', 'Готово', 'Done'],
  mediaRotate: ['Burish', 'Повернуть', 'Rotate'],
  mediaFree: ['Erkin', 'Свободно', 'Free'],
  mediaCaption: ["Izoh qo'shing…", 'Добавьте подпись…', 'Add a caption…'],
  mediaTextPh: ['Matn yozing…', 'Введите текст…', 'Type something…'],
  mediaBg: ['Matn foni', 'Фон текста', 'Text background'],
  mediaBadFormat: ["Bu faylni ochib bo'lmadi. Boshqa rasm yoki video tanlang.", 'Не удалось открыть файл. Выберите другое фото или видео.', "Couldn't open this file. Choose another photo or video."],
  mediaNoPreview: ["Videoni oldindan ko'rib bo'lmadi, lekin uni yuborish mumkin", 'Предпросмотр недоступен, но видео можно отправить', "Preview isn't available, but you can still send it"],
  mediaNotReady: ['Fayl yuborish hali yoqilmagan — supabase_v14.sql faylini ishga tushiring', 'Отправка файлов ещё не включена — запустите supabase_v14.sql', 'File sending is not enabled yet — run supabase_v14.sql'],
  fileTooBig: ['Video 50 MB, boshqa fayl 25 MB dan oshmasin', 'Видео до 50 MB, остальные файлы до 25 MB', 'Video up to 50 MB, other files up to 25 MB'],
  uploadFailed: ["Yuklab bo'lmadi. Qayta urinib ko'ring.", 'Не удалось загрузить. Попробуйте ещё раз.', "Upload failed. Please try again."],
  uploading: ['Yuklanmoqda', 'Загрузка', 'Uploading'],
  kindPhoto: ['Rasm', 'Фото', 'Photo'],
  kindVideo: ['Video', 'Видео', 'Video'],
  kindFile: ['Fayl', 'Файл', 'File'],

  // Овоз
  voicePause: ['Pauza', 'Пауза', 'Pause'],
  voiceResume: ['Davom ettirish', 'Продолжить', 'Resume'],
  voiceSend: ['Yuborish', 'Отправить', 'Send'],
  voiceMax: ["Ko'pi bilan 60 soniya. Tinglab ko'ring va yuboring.", 'Максимум 60 секунд. Прослушайте и отправьте.', '60 seconds max. Listen and send.'],

  // Чат
  chatMenu: ['Menyu', 'Меню', 'Menu'],
  chatBg: ["Chat fonini o'zgartirish", 'Изменить фон чата', 'Change chat background'],
  chatBgTitle: ['Chat foni', 'Фон чата', 'Chat background'],
  chatBgGallery: ['Galereyadan', 'Из галереи', 'From gallery'],
  chatBgTooBig: ["Rasm juda katta — boshqasini tanlang", 'Фото слишком большое — выберите другое', 'Image is too large — choose another'],
  bg_default: ['Standart', 'Стандарт', 'Default'],
  bg_aurora: ['Avrora', 'Аврора', 'Aurora'],
  bg_night: ['Tun', 'Ночь', 'Night'],
  bg_mint: ['Yalpiz', 'Мята', 'Mint'],
  bg_sand: ['Oltin qum', 'Золотой песок', 'Golden sand'],
  bg_pattern: ["MIŞ naqsh", 'Узор MIŞ', 'MIŞ pattern'],
  chatCamera: ['Kamera', 'Камера', 'Camera'],
  chatGallery: ['Rasm yoki video', 'Фото или видео', 'Photo or video'],
  chatFile: ['Fayl (25 MB gacha)', 'Файл (до 25 MB)', 'File (up to 25 MB)'],
  chatAttach: ["Biriktirish", 'Прикрепить', 'Attach'],
  chatUnread: ["o'qilmagan", 'непрочит.', 'unread'],
  today: ['Bugun', 'Сегодня', 'Today'],
  yesterday: ['Kecha', 'Вчера', 'Yesterday'],

  // Ижтимоий тармоқлар ва профил
  socialTitle: ['Ijtimoiy tarmoqlar', 'Соцсети', 'Social networks'],
  socialHint: ["@nik, havola yoki raqam yozing — to'g'ri havola avtomatik tuziladi. Bo'sh qoldirilganlari ko'rinmaydi.", 'Укажите @ник, ссылку или номер — ссылка соберётся автоматически. Пустые не показываются.', 'Enter an @handle, link or number — the link is built automatically. Empty ones are hidden.'],
  socialBad: ["{name} manzili noto'g'ri", 'Неверный адрес {name}', 'Invalid {name} handle'],
  socialBadShort: ["Ijtimoiy tarmoq manzili noto'g'ri", 'Неверный адрес соцсети', 'Invalid social handle'],
  profilePersonal: ["Shaxsiy ma'lumot", 'Личные данные', 'Personal info'],
  profileAppearance: ["Ko'rinish", 'Оформление', 'Appearance'],
}

// Бренд ва техник сўзлар кириллга ўгирилмайди.
const KEEP = /(supabase_v14\.sql|Miş Market|\{[a-z]+\}|\b(?:Telegram|Instagram|WhatsApp|MB|MIŞ)\b)/g
const cyr = (s) => s.split(KEEP).map((part, i) => (i % 2 ? part : localize(part, 'cyr'))).join('')

const pick = (i, map) => Object.fromEntries(Object.entries(T).map(([k, v]) => [k, map ? map(v[i]) : v[i]]))

export const V14_STRINGS = {
  lat: pick(0),
  cyr: pick(0, cyr),
  ru: pick(1),
  en: pick(2),
}
