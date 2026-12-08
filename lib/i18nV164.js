// v16.4: ихчам «Filtr» ойнаси ва эълон ойнасида танланган бўлим.
// Кирилл матни лотин матнидан автоматик ўгирилади.
import { localize } from './translit'

const T = {
  searchShort: ['Qidirish...', 'Поиск...', 'Search...'],
  filterBtn: ['Filtr', 'Фильтр', 'Filter'],
  filterTitle: ['Filtrlar', 'Фильтры', 'Filters'],
  filterApply: ["Qo'llash", 'Применить', 'Apply'],
  filterClear: ['Tozalash', 'Сбросить', 'Clear'],
  filterPlace: ['Hudud', 'Регион', 'Location'],
  filterMore: ["Qo'shimcha", 'Дополнительно', 'More'],
  filterSector: ['Soha', 'Сфера', 'Field'],
  filterAllSectors: ['Barcha sohalar', 'Все сферы', 'All fields'],
  mapShort: ['Xarita', 'Карта', 'Map'],
  typeChange: ["O'zgartirish", 'Изменить', 'Change'],
  typeSelected: ["Bo'lim", 'Раздел', 'Section'],
}

const cyr = (s) => localize(s, 'cyr')
const pick = (i, map) => Object.fromEntries(Object.entries(T).map(([k, v]) => [k, map ? map(v[i]) : v[i]]))

export const V164_STRINGS = {
  lat: pick(0),
  cyr: pick(0, cyr),
  ru: pick(1),
  en: pick(2),
}
