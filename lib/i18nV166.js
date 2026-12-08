// v16.6: MIŞ Servis 12 турга кенгайди, бош саҳифада «Barchasi (12)» тугмаси.
// Кирилл матни лотин матнидан автоматик ўгирилади.
import { localize } from './translit'

const T = {
  svcAll: ['Barchasi', 'Все', 'All'],
  svcLess: ['Kamroq', 'Свернуть', 'Show less'],
}

const cyr = (s) => localize(s, 'cyr')
const pick = (i, map) => Object.fromEntries(Object.entries(T).map(([k, v]) => [k, map ? map(v[i]) : v[i]]))

export const V166_STRINGS = {
  lat: pick(0),
  cyr: pick(0, cyr),
  ru: pick(1),
  en: pick(2),
}
