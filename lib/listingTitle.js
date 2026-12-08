// Эълон мавзуси — карточка ва OpenGraph сарлавҳаси (одам исми эмас).
import { carTitle, isGoods } from './categories'

export function listingTitle(listing, t) {
  if (listing.type === 'auto') return carTitle(listing) || t('catAuto')
  if (listing.type === 'service') return listing.profession || t('catService')
  if (isGoods(listing.type)) return listing.profession || t(listing.type === 'build' ? 'catBuild' : 'catMarket')
  if (listing.type === 'house') {
    const rooms = listing.rooms ? `${listing.rooms} ${t('roomsWord')} ` : ''
    const suffix =
      listing.rentType === 'daily' ? t('titleHouseDaily')
        : listing.rentType === 'monthly' ? t('titleHouseMonthly')
          : listing.rentType === 'sale' ? t('titleHouseSale')
            : ''
    return `${rooms}${t('houseWord')}${suffix ? ' — ' + suffix : ''}`
  }
  const prof = listing.profession || t('noProfession')
  return listing.type === 'employer' ? `${prof} — ${t('titleNeeded')}` : prof
}
