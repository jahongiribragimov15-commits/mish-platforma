// v16.5: ихчам карточкалар, тўлиқ эълон саҳифаси ва пастки навигация.
// Кирилл матни лотин матнидан автоматик ўгирилади.
import { localize } from './translit'

const T = {
  navMenu: ['Asosiy menyu', 'Главное меню', 'Main menu'],
  navHome: ['Asosiy', 'Главная', 'Home'],
  navSearch: ['Qidiruv', 'Поиск', 'Search'],
  navPost: ["E'lon", 'Объявление', 'Post'],
  navChat: ['Chat', 'Чат', 'Chat'],
  navProfile: ['Profil', 'Профиль', 'Profile'],
  myShop: ["Do'konim", 'Мой магазин', 'My shop'],
  ldDesc: ['Tavsif', 'Описание', 'Description'],
  ldSeller: ['Sotuvchi', 'Продавец', 'Seller'],
  ldMap: ['Xaritada', 'На карте', 'On the map'],
  ownListing: ["Bu sizning e'loningiz", 'Это ваше объявление', 'This is your listing'],
  backShort: ['Orqaga', 'Назад', 'Back'],
}

const cyr = (s) => localize(s, 'cyr')
const pick = (i, map) => Object.fromEntries(Object.entries(T).map(([k, v]) => [k, map ? map(v[i]) : v[i]]))

export const V165_STRINGS = {
  lat: pick(0),
  cyr: pick(0, cyr),
  ru: pick(1),
  en: pick(2),
}
