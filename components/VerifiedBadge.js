'use client'
import { useStore } from '@/lib/store'

// «✓ Тасдиқланган» — барча жойда бир хил кўринади.
export default function VerifiedBadge({ shop }) {
  const { t } = useStore()
  return <span className={'verified-badge' + (shop ? ' shop' : '')}>✓ {t(shop ? 'shopVerified' : 'verifiedBadge')}</span>
}

// Дўкон номи ва унинг ўнг ёнида (бир қаторда) «✓ Тасдиқланган дўкон» белгиси.
export function ShopName({ shop, as: Tag = 'strong', prefix = '' }) {
  return (
    <span className="shop-name-row">
      <Tag className="shop-name">{prefix}{shop.name}</Tag>
      {shop.verified === true && <VerifiedBadge shop />}
    </span>
  )
}
