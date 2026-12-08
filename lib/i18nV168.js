// v16.8: MIŞ Do'konlar — «Barchasi» ва «Filtr» тугмалари, пастдан чиқадиган фильтр ойнаси.
// Кирилл матни лотин матнидан автоматик ўгирилади.
import { localize } from './translit'

const T = {
  shopsDirection: ["Do'kon yo'nalishi", 'Направление магазина', 'Shop category'],
  shopRegionNeed: ['Viloyatni tanlang', 'Выберите область', 'Choose a region'],
  shopPlaceHint: ["Xaridorlar do'koningizni viloyat va tuman bo'yicha topadi", 'Покупатели найдут ваш магазин по области и району', 'Buyers find your shop by region and district'],
  shopsVerifiedOnly: ["Faqat tasdiqlangan do'konlar", 'Только проверенные магазины', 'Verified shops only'],
}

const cyr = (s) => localize(s, 'cyr')
const pick = (i, map) => Object.fromEntries(Object.entries(T).map(([k, v]) => [k, map ? map(v[i]) : v[i]]))

export const V168_STRINGS = {
  lat: pick(0),
  cyr: pick(0, cyr),
  ru: pick(1),
  en: pick(2),
}
