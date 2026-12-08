// Платформа бўлимлари ва «Авто савдо» танловлари.
export const GOODS_TYPES = ['market', 'auto', 'build']

export const LISTING_TYPES = ['work', 'employer', 'house', 'market', 'auto', 'build', 'service']

export const FUEL_TYPES = ['petrol', 'gas', 'propane', 'electric', 'hybrid', 'diesel']
export const TRANSMISSIONS = ['manual', 'automatic']

export const fuelKey = (f) => 'fuel_' + f
export const transmissionKey = (v) => 'gear_' + v

export function isGoods(type) {
  return GOODS_TYPES.includes(type)
}

export function carTitle(l) {
  return [l.carBrand, l.carModel, l.carYear].filter(Boolean).join(' ')
}
