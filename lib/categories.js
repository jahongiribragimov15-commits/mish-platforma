// Платформа бўлимлари ва «Авто савдо» танловлари.
export const GOODS_TYPES = ['market', 'auto', 'build']

export const SECTION_TABS = [
  { key: 'work', icon: '💼', label: 'tabWork' },
  { key: 'house', icon: '🏠', label: 'tabHouse' },
  { key: 'market', icon: '🛍️', label: 'catMarket' },
  { key: 'auto', icon: '🚗', label: 'catAuto' },
  { key: 'build', icon: '🧱', label: 'catBuildShort' },
]

export const LISTING_TYPES = ['work', 'employer', 'house', 'market', 'auto', 'build']

export const FUEL_TYPES = ['petrol', 'gas', 'propane', 'electric', 'hybrid', 'diesel']
export const TRANSMISSIONS = ['manual', 'automatic']

export const fuelKey = (f) => 'fuel_' + f
export const transmissionKey = (v) => 'gear_' + v

export const TYPE_ICON = { work: '🛠️', employer: '🧑‍💼', house: '🏠', market: '🛍️', auto: '🚗', build: '🧱' }

export function isGoods(type) {
  return GOODS_TYPES.includes(type)
}

export function carTitle(l) {
  return [l.carBrand, l.carModel, l.carYear].filter(Boolean).join(' ')
}
