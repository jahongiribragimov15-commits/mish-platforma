'use client'
import Link from 'next/link'
import { useStore } from '@/lib/store'
import { shopIcon } from '@/lib/shops'
import VerifiedBadge from './VerifiedBadge'

export default function ShopCard({ shop }) {
  const { t } = useStore()
  return (
    <Link className="shop-card" href={'/shop/' + shop.slug}>
      {shop.logo ? <img className="shop-logo" src={shop.logo} alt="" loading="lazy" /> : <span className="shop-logo">{shopIcon(shop.category)}</span>}
      <span className="shop-card-main">
        <strong>{shop.name}</strong>
        {shop.verified && <VerifiedBadge shop />}
        <span>{shopIcon(shop.category)} {t('shopCat_' + shop.category)}{shop.hours ? ' · 🕘 ' + shop.hours : ''}</span>
        {shop.address && <span>📍 {shop.address}</span>}
      </span>
    </Link>
  )
}
