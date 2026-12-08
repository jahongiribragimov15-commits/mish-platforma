'use client'
import { useState } from 'react'
import Link from 'next/link'
import { useStore } from '@/lib/store'
import { compactNumber } from '@/lib/likes'
import ShopGlyph from './ShopGlyph'
import FollowButton, { FollowersCount } from './FollowButton'
import Icon, { VerifiedTick } from './Icon'

export default function ShopCard({ shop, onNeedLogin }) {
  const { t } = useStore()
  const [count, setCount] = useState(shop.subscribers || 0)
  return (
    <div className="shop-card tile">
      <Link className="shop-card-link" href={'/shop/' + shop.slug}>
        <span className="shop-cover">
          {shop.banner && <img src={shop.banner} alt="" loading="lazy" decoding="async" />}
          {shop.likes > 0 && <span className="shop-likes" title={t('likesMany', { n: shop.likes })}><Icon name="heart" size={13} strokeWidth={2.2} /> {compactNumber(shop.likes)}</span>}
        </span>
        <span className="shop-ico">
          {shop.logo ? <img src={shop.logo} alt="" loading="lazy" decoding="async" /> : <ShopGlyph category={shop.category} size={26} />}
        </span>
        <span className="shop-card-main">
          <span className="shop-title">
            <strong>{shop.name}</strong>
            {shop.verified === true && <VerifiedTick size={15} />}
          </span>
          <span className="shop-card-meta">{t('shopCat_' + shop.category)}</span>
          {shop.address && <span className="shop-card-meta addr"><Icon name="pin" size={12} /> {shop.address}</span>}
        </span>
      </Link>
      <div className="shop-card-foot">
        <FollowersCount count={count} />
        <FollowButton shop={shop} variant="mini" onCount={setCount} onNeedLogin={onNeedLogin} />
      </div>
    </div>
  )
}
