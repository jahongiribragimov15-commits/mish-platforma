'use client'
import { useStore } from '@/lib/store'

const CARDS = [
  { id: 'market', icon: '🛍️', title: 'catMarket', sub: 'catMarketSub', tab: 'market' },
  { id: 'auto', icon: '🚗', title: 'catAuto', sub: 'catAutoSub', tab: 'auto' },
  { id: 'sale', icon: '🏡', title: 'catHouseSale', sub: 'catHouseSaleSub', tab: 'house', rent: 'sale' },
  { id: 'rent', icon: '🔑', title: 'catHouseRent', sub: 'catHouseRentSub', tab: 'house', rent: 'rent' },
  { id: 'job', icon: '💼', title: 'catJobs', sub: 'catJobsSub', tab: 'work', scope: 'employer' },
  { id: 'build', icon: '🧱', title: 'catBuild', sub: 'catBuildSub', tab: 'build' },
]

export default function WelcomeHub({ onOpenAI, onAdd }) {
  const { t, setTab, setHouseRent, setWorkScope } = useStore()

  const go = (c) => {
    if (c.rent) setHouseRent(c.rent)
    if (c.scope) setWorkScope(c.scope)
    setTab(c.tab)
    setTimeout(() => document.getElementById('mish-section')?.scrollIntoView({ behavior: 'smooth' }), 60)
  }

  return (
    <section className="hub">
      <div className="hub-hero">
        <h1>{t('hubTitle')}</h1>
        <p className="hub-greet">{t('hubGreet')}</p>
        <p className="hub-text">{t('hubText')}</p>
      </div>

      <div className="hub-grid">
        {CARDS.map((c) => (
          <button key={c.id} type="button" className={'hub-card hub-' + c.id} onClick={() => go(c)}>
            <span className="hub-ic">{c.icon}</span>
            <span className="hub-card-title">{t(c.title)}</span>
            <span className="hub-card-sub">{t(c.sub)}</span>
          </button>
        ))}
      </div>

      <div className="hub-actions">
        <button type="button" className="hub-ai" onClick={onOpenAI}>✨ {t('hubAI')}</button>
        <button type="button" className="hub-post" onClick={() => onAdd()}>+ {t('hubPost')}</button>
      </div>
    </section>
  )
}
