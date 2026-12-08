// Эълоннинг карточка ва саҳифада кўринадиган матнлари: сарлавҳа, нарх, жой.
import { localize } from './translit'
import { isGoods } from './categories'
import { listingTitle } from './listingTitle'
import { formatPrice } from './format'

export function listingText(listing, t, lang) {
  const goods = isGoods(listing.type)
  const isService = listing.type === 'service'
  const isHouse = listing.type === 'house'
  const isEmployer = listing.type === 'employer'
  // Буюм, машина ва хизмат номлари (iPhone, Chevrolet...) транслитерация қилинмайди.
  const title = goods || isService ? listingTitle(listing, t) : localize(listingTitle(listing, t), lang)
  const unit = goods || isService ? ''
    : isHouse ? (listing.rentType === 'daily' ? t('perDay') : listing.rentType === 'monthly' ? t('perMonth') : '')
      : isEmployer ? (listing.salaryUnit === 'monthly' ? t('perMonth') : t('perDay'))
        : t('perDay')
  const price = isService && !listing.price
    ? t('priceNegotiable')
    : formatPrice(listing.price, listing.currency) + (listing.priceMax > listing.price ? ' – ' + formatPrice(listing.priceMax, listing.currency) : '')
  const place = [listing.district, listing.region].filter(Boolean).map((x) => localize(x, lang)).join(', ')
  const city = localize(listing.district || listing.region || '', lang)
  return { title, price, unit, place, city, goods, isService, isHouse, isEmployer }
}
