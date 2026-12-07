// v15: дўконларга обуна ва историяларни филтрлаш.
// Кирилл матни лотин матнидан автоматик ўгирилади; бренд ва техник сўзлар ўзгармайди.
import { localize } from './translit'

const T = {
  follow: ["Obuna bo'lish", 'Подписаться', 'Follow'],
  following: ["Obuna bo'lingan", 'Вы подписаны', 'Following'],
  followLogin: ["Obuna bo'lish uchun akkauntga kiring", 'Войдите, чтобы подписаться', 'Sign in to follow shops'],
  followOn: ["Obuna bo'ldingiz! Telegram'da xabar olish uchun profilda Telegram'ni ulang", 'Вы подписались! Чтобы получать уведомления, подключите Telegram в профиле', "You're following! Link Telegram in your profile to get notifications"],
  followOnTg: ["Obuna bo'ldingiz — yangi tovar va istoriyalar haqida Telegram'ga xabar keladi", 'Вы подписались — о новых товарах и историях сообщим в Telegram', "You're following — we'll message you in Telegram about new items and stories"],
  followOff: ['Obuna bekor qilindi', 'Подписка отменена', 'Unfollowed'],
  subsNotReady: ['Obuna hali yoqilmagan — supabase_v15.sql faylini ishga tushiring', 'Подписки ещё не включены — запустите supabase_v15.sql', 'Subscriptions are not enabled yet — run supabase_v15.sql'],
  followersOne: ['{n} obunachi', '{n} подписчик', '{n} follower'],
  followersFew: ['{n} obunachi', '{n} подписчика', '{n} followers'],
  followersMany: ['{n} obunachi', '{n} подписчиков', '{n} followers'],
  storiesFilter: ['Istoriyalar', 'Истории', 'Stories'],
  storiesAll: ['Hammasi', 'Все', 'All'],
  storiesFollowing: ["Obuna bo'lganlarim", 'Мои подписки', 'Following'],
  storiesFollowEmpty: ["Obuna bo'lgan do'konlaringizda hozircha istoriya yo'q", 'У магазинов из ваших подписок пока нет историй', 'Shops you follow have no stories right now'],
  storiesFollowNone: ["Do'konlarga obuna bo'ling — ularning istoriyalari shu yerda chiqadi", 'Подпишитесь на магазины — их истории появятся здесь', 'Follow shops — their stories will show up here'],
  storiesShowAll: ["Hammasini ko'rish", 'Показать все', 'Show all'],
  shopStoriesOpen: ["Do'kon istoriyalari", 'Истории магазина', 'Shop stories'],
}

// Бренд ва техник сўзлар кириллга ўгирилмайди.
const KEEP = /(supabase_v15\.sql|\{[a-z]+\}|\b(?:Telegram|MIŞ)\b)/g
const cyr = (s) => s.split(KEEP).map((part, i) => (i % 2 ? part : localize(part, 'cyr'))).join('')

const pick = (i, map) => Object.fromEntries(Object.entries(T).map(([k, v]) => [k, map ? map(v[i]) : v[i]]))

export const V15_STRINGS = {
  lat: pick(0),
  cyr: pick(0, cyr),
  ru: pick(1),
  en: pick(2),
}
