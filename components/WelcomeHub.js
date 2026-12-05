'use client'
import Link from 'next/link'
import { useStore } from '@/lib/store'
import GlobalSearch from './GlobalSearch'

const CARDS = [
  { id: 'market', icon: '🛍️', title: 'catMarket', sub: 'catMarketSub', tab: 'market' },
  { id: 'auto', icon: '🚗', title: 'catAuto', sub: 'catAutoSub', tab: 'auto' },
  { id: 'sale', icon: '🏡', title: 'catHouseSale', sub: 'catHouseSaleSub', tab: 'house', rent: 'sale' },
  { id: 'rent', icon: '🔑', title: 'catHouseRent', sub: 'catHouseRentSub', tab: 'house', rent: 'rent' },
  { id: 'job', icon: '💼', title: 'catJobs', sub: 'catJobsSub', tab: 'work' },
  { id: 'build', icon: '🧱', title: 'catBuild', sub: 'catBuildSub', tab: 'build' },
]

// Бош саҳифа: фақат саломлашув, 7 та йўналиш ва «MIŞ ҳақида».
export default function WelcomeHub({ onOpenAI, onAdd }) {
  const { t, setTab, setHouseRent, setWorkScope } = useStore()

  const go = (c) => {
    setHouseRent(c.rent || '')
    setWorkScope('all')
    setTab(c.tab)
  }

  return (
    <section className="hub">
      <div className="hub-hero">
        <h1>{t('hubTitle')}</h1>
        <p className="hub-greet">{t('hubGreet')}</p>
        <p className="hub-text">{t('hubText')}</p>
      </div>

      <GlobalSearch />

      <div className="hub-grid">
        {CARDS.map((c) => (
          <button key={c.id} type="button" className={'hub-card hub-' + c.id} onClick={() => go(c)}>
            <span className="hub-ic">{c.icon}</span>
            <span className="hub-card-title">{t(c.title)}</span>
            <span className="hub-card-sub">{t(c.sub)}</span>
          </button>
        ))}
      </div>

      <Link className="hub-shops" href="/shops">
        <span className="hub-shops-ic">🏪</span>
        <span>
          <strong>{t('hubShops')}</strong>
          <em>{t('hubShopsSub')}</em>
        </span>
        <b>→</b>
      </Link>

      <div className="hub-actions">
        <button type="button" className="hub-ai" onClick={onOpenAI}>✨ {t('hubAI')}</button>
        <button type="button" className="hub-post" onClick={() => onAdd('')}>+ {t('hubPost')}</button>
      </div>

      <div className="hub-about">
        <strong>{t('aboutTitle')}</strong>
        <p>{t('aboutText')}</p>
        <span>© {new Date().getFullYear()} MIŞ</span>
      </div>
    </section>
  )
}
