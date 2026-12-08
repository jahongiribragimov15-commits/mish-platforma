// v16: дўкон саҳифаси (+ меню, созламалар, улашиш/QR), история муддати 24/48/72 соат ва кўрганлар сони,
// ❤️ лайклар, янгиланган «Янги эълон» ойнаси ва Қўллаб-қувватлаш маркази.
// Кирилл матни лотин матнидан автоматик ўгирилади; бренд ва техник сўзлар ўзгармайди.
import { localize } from './translit'

const T = {
  // Дўкон саҳифаси
  shopNewMenu: ["Yangi qo'shish", 'Добавить', 'Add new'],
  newProduct: ['Yangi tovar', 'Новый товар', 'New product'],
  newProductSub: ['Rasm, narx va tavsif', 'Фото, цена и описание', 'Photos, price and details'],
  newStory: ['Yangi istoriya', 'Новая история', 'New story'],
  newStorySub: ["24, 48 yoki 72 soat ko'rinadi", 'Видна 24, 48 или 72 часа', 'Visible for 24, 48 or 72 hours'],
  shopSettings: ["Do'kon sozlamalari", 'Настройки магазина', 'Shop settings'],
  shopShare: ["Do'konni ulashish", 'Поделиться магазином', 'Share shop'],
  shareTitle: ["Do'konni ulashish", 'Поделиться магазином', 'Share this shop'],
  shareSub: ["Havola yoki QR kodni bir bosishda yuboring", 'Отправьте ссылку или QR-код в одно касание', 'Send the link or QR code in one tap'],
  shareText: ["«{name}» do'koni MIŞ'da — tovarlar, aksiyalar va istoriyalar", 'Магазин «{name}» на MIŞ — товары, акции и истории', '«{name}» on MIŞ — products, deals and stories'],
  shareFriends: ["Do'stlarga", 'Друзьям', 'Friends'],
  shareCopy: ['Nusxalash', 'Копировать', 'Copy link'],
  shareCopied: ['Havola nusxalandi', 'Ссылка скопирована', 'Link copied'],
  shareQr: ['QR kod', 'QR-код', 'QR code'],
  shareQrDownload: ['QR kodni yuklab olish', 'Скачать QR-код', 'Download QR code'],
  shareQrHint: ["Chop eting va peshtaxtaga qo'ying — mijozlar kamerasi bilan skanerlaydi", 'Распечатайте и поставьте на витрину — клиенты отсканируют камерой', 'Print it for your counter — customers scan it with their camera'],
  shareIgHint: ["Havola nusxalandi — Instagram'da Direct yoki Stories'ga joylang", 'Ссылка скопирована — вставьте её в Direct или Stories в Instagram', 'Link copied — paste it into an Instagram DM or Story'],
  shopStatGoods: ['tovar', 'товаров', 'products'],
  shopStatFollowers: ['obunachi', 'подписчиков', 'followers'],
  shopStatLikes: ['layk', 'лайков', 'likes'],
  growTitle: ["Obunachi va layklarni ko'paytiring", 'Растите подписчиков и лайки', 'Grow followers and likes'],
  growText: ["Havola yoki QR kodni mijozlaringizga yuboring — ular mish.uz'da ro'yxatdan o'tib, obuna bo'ladi va ❤️ bosadi. Eng ko'p layk to'plagan do'konlar yuqorida!", 'Отправьте ссылку или QR-код клиентам — они зарегистрируются на mish.uz, подпишутся и поставят ❤️. Магазины с большим числом лайков — выше!', 'Send your link or QR code to customers — they sign up on mish.uz, follow and tap ❤️. Shops with the most likes rise to the top!'],

  // Лайклар
  likeAdd: ['Layk bosish', 'Нравится', 'Like'],
  likeRemove: ['Laykni qaytarish', 'Убрать лайк', 'Unlike'],
  likeLogin: ["Layk bosish uchun mish.uz'da ro'yxatdan o'ting", 'Чтобы поставить лайк, войдите на mish.uz', 'Sign in on mish.uz to like'],
  likeOwn: ["O'z tovaringizga layk bosib bo'lmaydi", 'Нельзя лайкать свои товары', "You can't like your own items"],
  likesNotReady: ['Layklar hali yoqilmagan — supabase_v16.sql faylini ishga tushiring', 'Лайки ещё не включены — запустите supabase_v16.sql', 'Likes are not enabled yet — run supabase_v16.sql'],
  likesOne: ['{n} layk', '{n} лайк', '{n} like'],
  likesFew: ['{n} layk', '{n} лайка', '{n} likes'],
  likesMany: ['{n} layk', '{n} лайков', '{n} likes'],

  // Историялар: муддат ва кўрганлар
  stories24h: ['72 soatgacha', 'до 72 часов', 'up to 72 h'],
  storyEmpty: ["Do'kon egalari bu yerda 24–72 soatlik aksiya va yangiliklarini joylaydi", 'Здесь владельцы магазинов публикуют акции и новинки на 24–72 часа', 'Shop owners post 24–72 hour deals and news here'],
  storyFirst: ["Birinchi istoriyangizni joylang — 72 soatgacha hamma ko'radi", 'Опубликуйте первую историю — её увидят все до 72 часов', 'Post your first story — everyone can see it for up to 72 hours'],
  storyDuration: ["Ko'rinish muddati", 'Срок показа', 'Visible for'],
  storyHours: ['{n} soat', '{n} ч', '{n} h'],
  storyPostedH: ["Istoriya joylandi — {n} soat ko'rinadi", 'История опубликована — она видна {n} ч', 'Story posted — visible for {n} hours'],
  storyViews: ["{n} kishi ko'rdi", 'Просмотров: {n}', '{n} views'],
  storyLeft: ['{n} soat qoldi', 'осталось {n} ч', '{n} h left'],
  storyLeftMin: ['{n} daqiqa qoldi', 'осталось {n} мин', '{n} min left'],
  storyStatsHint: ["Ko'rganlar sonini faqat siz ko'rasiz", 'Число просмотров видите только вы', 'Only you can see the view count'],
  v16NotReady: ['48 va 72 soat hali yoqilmagan — supabase_v16.sql faylini ishga tushiring', '48 и 72 часа ещё не включены — запустите supabase_v16.sql', '48 and 72 hours are not enabled yet — run supabase_v16.sql'],

  // «Янги эълон» ойнаси
  addSub: ["Turini tanlang — qolganini birga to'ldiramiz", 'Выберите тип — остальное заполним вместе', "Pick a type — we'll fill in the rest together"],
  addPhotosHint: ["Rasmlarni shu yerga tashlang yoki tanlang · 8 tagacha", 'Перетащите фото сюда или выберите · до 8', 'Drop photos here or browse · up to 8'],

  // Қўллаб-қувватлаш маркази
  supportMenu: ["Qo'llab-quvvatlash", 'Служба поддержки', 'Support'],
  supportTitle: ["Qo'llab-quvvatlash markazi", 'Служба поддержки', 'Support center'],
  supportSub: ["Savol, taklif yoki muammo bo'lsa — bevosita biz bilan bog'laning", 'Есть вопрос, идея или проблема — свяжитесь с нами напрямую', 'Questions, ideas or a problem? Contact us directly'],
  supportCall: ["Qo'ng'iroq qilish", 'Позвонить', 'Call us'],
  supportTelegram: ['Telegram orqali yozish', 'Написать в Telegram', 'Message on Telegram'],
  supportInstagram: ["Instagram'da yozish", 'Написать в Instagram', 'Message on Instagram'],
}

// Бренд ва техник сўзлар кириллга ўгирилмайди.
// Брендга қўшилган апостроф ҳам сақланади: «Instagram'да», «MIŞ'да» (акс ҳолда «ъ» бўлиб қолади).
const KEEP = /(supabase_v16\.sql|mish\.uz'?|\{[a-z]+\}|\b(?:Telegram|Instagram|WhatsApp|Direct|Stories|QR)\b'?|MIŞ'?)/g
const cyr = (s) => s.split(KEEP).map((part, i) => (i % 2 ? part : localize(part, 'cyr'))).join('')

const pick = (i, map) => Object.fromEntries(Object.entries(T).map(([k, v]) => [k, map ? map(v[i]) : v[i]]))

export const V16_STRINGS = {
  lat: pick(0),
  cyr: pick(0, cyr),
  ru: pick(1),
  en: pick(2),
}
