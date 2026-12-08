// «MIŞ Дўконлар» — браузер ва сервер учун умумий қоидалар.
import { toLatin } from './translitLatin'

export const PAGE_SIZE = 12

// Энг кўп қидириладиган соҳалар юқорида. 'flowers' ва 'other' — эски дўконлар учун ҳам.
export const SHOP_CATEGORIES = [
  'electronics', 'appliances', 'clothes', 'pharmacy', 'food', 'build', 'auto', 'home',
  'beauty', 'agro', 'kids', 'sport', 'books', 'wholesale', 'flowers', 'other',
].map((key) => ({ key }))

export const SLUG_RE = /^[a-z0-9][a-z0-9-]{1,30}[a-z0-9]$/

// Дўкон номидан URL манзили: «Барака савдо» → baraka-savdo
export function slugify(text) {
  return toLatin(String(text || '').toLowerCase())
    .replace(/['ʻʼ‘’`]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+/, '')
    .slice(0, 32)
}
