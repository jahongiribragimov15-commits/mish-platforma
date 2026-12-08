'use client'
import { useState } from 'react'
import Link from 'next/link'
import { useStore } from '@/lib/store'
import { shopIcon } from '@/lib/shops'
import { compactNumber } from '@/lib/likes'
import { ShopName } from './VerifiedBadge'
import FollowButton, { FollowersCount } from './FollowButton'
import Icon from './Icon'

export default function ShopCard({ shop, onNeedLogin }) {
  const { t } = useStore()
  const [count, setCount] = useState(shop.subscribers || 0)
  return (
    <div className="shop-card">
      <Link className="shop-card-link" href={'/shop/' + shop.slug}>
        {shop.logo ? <img className="shop-logo" src={shop.logo} alt="" loading="lazy" /> : <span className="shop-logo">{shopIcon(shop.category)}</span>}
        <span className="shop-card-main">
          <ShopName shop={shop} />
          <span className="shop-card-meta">{t('shopCat_' + shop.category)}</span>
          {shop.hours && <span className="shop-card-meta"><Icon name="clock" size={13} /> {shop.hours}</span>}
          {shop.address && <span className="shop-card-meta"><Icon name="pin" size={13} /> {shop.address}</span>}
        </span>
      </Link>
      <div className="shop-card-foot">
        <span className="shop-card-stats">
          <FollowersCount count={count} />
          {shop.likes > 0 && <span className="likes-count" title={t('likesMany', { n: shop.likes })}><Icon name="heart" size={14} strokeWidth={2} /> {compactNumber(shop.likes)}</span>}
        </span>
        <FollowButton shop={shop} variant="mini" onCount={setCount} onNeedLogin={onNeedLogin} />
      </div>
    </div>
  )
}
