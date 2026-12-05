// «MIŞ Дўконлар» — браузер ва сервер учун умумий қоидалар.
import { toLatin } from './translitLatin'

export const PAGE_SIZE = 12

// Энг кўп қидириладиган соҳалар юқорида. 'flowers' ва 'other' — эски дўконлар учун ҳам.
export const SHOP_CATEGORIES = [
  { key: 'electronics', icon: '📱' },
  { key: 'appliances', icon: '🏠' },
  { key: 'clothes', icon: '👕' },
  { key: 'pharmacy', icon: '💊' },
  { key: 'food', icon: '🛒' },
  { key: 'build', icon: '🔨' },
  { key: 'auto', icon: '🚗' },
  { key: 'home', icon: '🛋️' },
  { key: 'beauty', icon: '💄' },
  { key: 'agro', icon: '🌾' },
  { key: 'kids', icon: '🧸' },
  { key: 'sport', icon: '⚽' },
  { key: 'books', icon: '📚' },
  { key: 'wholesale', icon: '🏭' },
  { key: 'flowers', icon: '💐' },
  { key: 'other', icon: '🏪' },
]

export const shopIcon = (key) => (SHOP_CATEGORIES.find((c) => c.key === key) || SHOP_CATEGORIES[SHOP_CATEGORIES.length - 1]).icon

export const SLUG_RE = /^[a-z0-9][a-z0-9-]{1,30}[a-z0-9]$/

// Дўкон номидан URL манзили: «Барака савдо» → baraka-savdo
export function slugify(text) {
  return toLatin(String(text || '').toLowerCase())
    .replace(/['ʻʼ‘’`]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+/, '')
    .slice(0, 32)
}
