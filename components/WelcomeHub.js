'use client'
import Link from 'next/link'
import { useStore } from '@/lib/store'
import GlobalSearch from './GlobalSearch'
import StoriesRow from './StoriesRow'
import { CategoryTile } from './CategoryIcons'
import Icon from './Icon'

const CARDS = [
  { id: 'market', title: 'catMarket', sub: 'catMarketSub', tab: 'market' },
  { id: 'auto', title: 'catAuto', sub: 'catAutoSub', tab: 'auto' },
  { id: 'sale', title: 'catHouseSale', sub: 'catHouseSaleSub', tab: 'house', rent: 'sale' },
  { id: 'rent', title: 'catHouseRent', sub: 'catHouseRentSub', tab: 'house', rent: 'rent' },
  { id: 'job', title: 'catJobs', sub: 'catJobsSub', tab: 'work' },
  { id: 'build', title: 'catBuild', sub: 'catBuildSub', tab: 'build' },
]

// Бош саҳифа: саломлашув, қидирув, дўконлар историяси, 7 йўналиш ва «MIŞ ҳақида».
export default function WelcomeHub({ onOpenAI, onAdd, onNeedLogin }) {
  const { t, setTab, setHouseRent, setWorkScope } = useStore()

  const go = (c) => {
    setHouseRent(c.rent || '')
    setWorkScope('all')
    setTab(c.tab)
  }

  return (
    <section className="hub hub-v14">
      <div className="hub-hero">
        <span className="hub-hero-glow" aria-hidden="true" />
        <h1>{t('hubTitle')}</h1>
        <p className="hub-greet">{t('hubGreet')}</p>
        <p className="hub-text">{t('hubText')}</p>
      </div>

      <GlobalSearch />

      <StoriesRow onNeedLogin={onNeedLogin} />

      <div className="cat-grid">
        {CARDS.map((c, k) => (
          <button key={c.id} type="button" className={'cat-card cat-card-' + c.id} onClick={() => go(c)} style={{ animationDelay: k * 0.04 + 's' }}>
            <CategoryTile name={c.id} />
            <span className="cat-text">
              <span className="cat-title">{t(c.title)}</span>
              <span className="cat-sub">{t(c.sub)}</span>
            </span>
            <Icon name="chevron" size={18} className="cat-chev" />
          </button>
        ))}
        <Link className="cat-card cat-card-shops wide" href="/shops">
          <CategoryTile name="shops" />
          <span className="cat-text">
            <span className="cat-title">{t('hubShops')}</span>
            <span className="cat-sub">{t('hubShopsSub')}</span>
          </span>
          <Icon name="arrowRight" size={20} className="cat-chev" />
        </Link>
      </div>

      <div className="hub-actions">
        <button type="button" className="hub-ai" onClick={onOpenAI}><Icon name="sparkle" size={19} /> {t('hubAI')}</button>
        <button type="button" className="hub-post" onClick={() => onAdd('')}><Icon name="plus" size={19} strokeWidth={2.2} /> {t('hubPost')}</button>
      </div>

      <div className="hub-about">
        <strong>{t('aboutTitle')}</strong>
        <p>{t('aboutText')}</p>
        <span>© {new Date().getFullYear()} MIŞ</span>
      </div>
    </section>
  )
}
