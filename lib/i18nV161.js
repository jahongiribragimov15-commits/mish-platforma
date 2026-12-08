// v16.1: расмий MIŞ историяси, видеони кичрайтириш, дўкон бурчагидаги «Улашиш».
// Кирилл матни лотин матнидан автоматик ўгирилади; бренд ва техник сўзлар ўзгармайди.
import { localize } from './translit'

const T = {
  videoOptimizing: ['Video kichraytirilmoqda… {n}%', 'Сжимаем видео… {n}%', 'Optimizing video… {n}%'],
  shareShort: ['Ulashish', 'Поделиться', 'Share'],
  shopSettingsSub: ['Nom, rasm va manzil', 'Название, фото и адрес', 'Name, images and address'],

  // Расмий история
  officialName: ['MIŞ (Rasmiy)', 'MIŞ (Официально)', 'MIŞ (Official)'],
  officialTag: ['Rasmiy sahifa', 'Официальная страница', 'Official page'],
  guide1Title: ['MIŞ ga xush kelibsiz!', 'Добро пожаловать в MIŞ!', 'Welcome to MIŞ!'],
  guide1Text: ["Ish, uy, avto, bozor va onlayn do'konlar — hammasi bitta ilovada. Hududingizni tanlang va to'g'ridan-to'g'ri bog'laning.", 'Работа, жильё, авто, рынок и онлайн-магазины в одном приложении. Выберите регион и связывайтесь напрямую.', 'Jobs, homes, cars, market and online shops in one app. Pick your region and get in touch directly.'],
  guide2Title: ["E'lon joylash bepul", 'Объявления бесплатно', 'Posting is free'],
  guide2Text: ["«E'lon joylash» tugmasini bosing, bo'limni tanlang, rasm va narxni kiriting. E'loningiz darhol ko'rinadi.", 'Нажмите «Разместить объявление», выберите раздел, добавьте фото и цену. Объявление появится сразу.', 'Tap “Post a listing”, choose a section, add photos and a price. Your listing appears right away.'],
  guide3Title: ["O'z do'koningizni oching", 'Откройте свой магазин', 'Open your own shop'],
  guide3Text: ["Do'kon oching, tovar qo'shing va istoriya joylang. Obunachilar yangiliklarni birinchi bo'lib ko'radi.", 'Создайте магазин, добавляйте товары и истории. Подписчики первыми увидят новинки.', 'Create a shop, add products and stories. Your followers see new items first.'],
  guide4Title: ["Xavfsiz bo'ling", 'Будьте осторожны', 'Stay safe'],
  guide4Text: ["Oldindan pul o'tkazmang. Shubhali e'lon haqida shikoyat qiling. Savol bo'lsa, «Qo'llab-quvvatlash» bo'limiga yozing.", 'Не переводите деньги заранее. Жалуйтесь на подозрительные объявления. Вопросы — в «Поддержку».', 'Do not pay in advance. Report suspicious listings. Questions? Contact Support.'],

  // Админ
  adminOfficial: ['MIŞ istoriyasi', 'История MIŞ', 'MIŞ story'],
  adminOfficialHint: ["Bosh sahifada doim 1-o'rinda turadi va o'chirmaguningizcha yo'qolmaydi.", 'Всегда на первом месте на главной и не исчезает, пока вы не удалите.', 'Pinned first on the home page and stays until you delete it.'],
  adminOfficialAdd: ["Rasm yoki video qo'shish", 'Добавить фото или видео', 'Add photo or video'],
  adminOfficialEmpty: ["Hozircha faqat qo'llanma slaydlari ko'rinadi.", 'Пока показываются только слайды-инструкции.', 'Only the guide slides are shown for now.'],
  adminOfficialNotReady: ["Avval supabase_v16_1.sql faylini Supabase'da ishga tushiring.", 'Сначала запустите supabase_v16_1.sql в Supabase.', 'Run supabase_v16_1.sql in Supabase first.'],
}

// Бренд ва техник сўзлар кириллга ўгирилмайди.
const KEEP = /(supabase_v16_1\.sql|Supabase'?|\{[a-z]+\}|MIŞ'?)/g
const cyr = (s) => s.split(KEEP).map((part, i) => (i % 2 ? part : localize(part, 'cyr'))).join('')

const pick = (i, map) => Object.fromEntries(Object.entries(T).map(([k, v]) => [k, map ? map(v[i]) : v[i]]))

export const V161_STRINGS = {
  lat: pick(0),
  cyr: pick(0, cyr),
  ru: pick(1),
  en: pick(2),
}
