'use client'
import { useState } from 'react'
import Link from 'next/link'
import { useStore } from '@/lib/store'
import GlobalSearch from './GlobalSearch'
import StoriesRow from './StoriesRow'
import { CategoryTile } from './CategoryIcons'
import ServiceTile from './ServiceGlyph'
import { SERVICE_KINDS } from '@/lib/services'
import Icon from './Icon'
import { APP_VERSION } from '@/lib/version'

const CARDS = [
  { id: 'market', title: 'catMarket', sub: 'catMarketSub', tab: 'market' },
  { id: 'auto', title: 'catAuto', sub: 'catAutoSub', tab: 'auto' },
  { id: 'sale', title: 'catHouseSale', sub: 'catHouseSaleSub', tab: 'house', rent: 'sale' },
  { id: 'rent', title: 'catHouseRent', sub: 'catHouseRentSub', tab: 'house', rent: 'rent' },
  { id: 'job', title: 'catJobs', sub: 'catJobsSub', tab: 'work' },
  { id: 'build', title: 'catBuild', sub: 'catBuildSub', tab: 'build' },
]

// Бош саҳифа: саломлашув, қидирув, дўконлар историяси, йўналишлар, MIŞ Servis ва «MIŞ ҳақида».
export default function WelcomeHub({ onOpenAI, onNeedLogin }) {
  const { t, lang, setTab, setHouseRent, setWorkScope, setServiceKind } = useStore()
  // v1.2: бош саҳифада фақат 1 қатор — 3 та хизмат (Hamshira, Evakuator, Santexnik); «Barchasi (12)» босилса ҳаммаси.
  const [allSvc, setAllSvc] = useState(false)
  const kinds = allSvc ? SERVICE_KINDS : SERVICE_KINDS.slice(0, 3)

  const go = (c) => {
    setHouseRent(c.rent || '')
    setWorkScope('all')
    setTab(c.tab)
  }

  const goService = (kind) => {
    setServiceKind(kind)
    setTab('service')
  }

  return (
    <section className="hub hub-v14">
      <div className="hub-hero">
        <span className="hub-hero-glow" aria-hidden="true" />
        <h1>{t('hubTitle')}</h1>
        <p className="hub-greet"><span>{t('hubGreet')}</span><Icon name="handshake" size={22} strokeWidth={1.9} className="hub-greet-ic" /></p>
        <p className="hub-text">{t('hubText')}</p>
      </div>

      <GlobalSearch onAskAI={onOpenAI} />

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

      <div className="svc-block">
        <button type="button" className="svc-head" onClick={() => goService('')}>
          <CategoryTile name="service" />
          <span className="cat-text">
            <span className="cat-title">{t('catService')}</span>
            <span className="cat-sub">{t('catServiceSub')}</span>
          </span>
          <Icon name="arrowRight" size={20} className="cat-chev" />
        </button>
        <div className={'svc-grid' + (allSvc ? '' : ' row3')}>
          {kinds.map((k) => (
            <button key={k.key} type="button" className="svc-item" onClick={() => goService(k.key)}>
              <ServiceTile kind={k.key} />
              <span>{k.label[lang]}</span>
            </button>
          ))}
        </div>
        <button type="button" className="svc-more" aria-expanded={allSvc} onClick={() => setAllSvc((v) => !v)}>
          {allSvc ? t('svcLess') : t('svcAll') + ' (' + SERVICE_KINDS.length + ')'}
          <Icon name={allSvc ? 'arrowUp' : 'arrowRight'} size={17} strokeWidth={2.2} />
        </button>
      </div>

      <div className="hub-actions">
        {/* «+ E'lon» пастки менюда бор, шунинг учун бу ерда фақат AI ёрдамчи. */}
        <button type="button" className="hub-ai hub-ai-wide" onClick={() => onOpenAI(true)}><Icon name="sparkle" size={19} /> {t('hubAI')}</button>
      </div>

      <div className="hub-about">
        <strong>{t('aboutTitle')}</strong>
        <p>{t('aboutText')}</p>
        <span>© {new Date().getFullYear()} MIŞ · {APP_VERSION}</span>
      </div>
    </section>
  )
}
