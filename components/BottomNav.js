'use client'
import { useEffect, useState } from 'react'
import Link from 'next/link'
import { useStore } from '@/lib/store'
import Icon from './Icon'

// Телефон экрани пастидаги навигация: Asosiy, Qidiruv, «+», Chat, Profil.
export default function BottomNav({ active = '', onHome, onSearch, onPost, onOpenAccount, onOpenProfile, onOpenMyListings }) {
  const { t, account, profile, inbox, openChat } = useStore()
  const [sheet, setSheet] = useState(false)
  const photo = profile?.photo || account?.photo || ''

  // Пастки бўшлиқ, «Ilovani o'rnatish» банери ва билдиришномалар панел устида турсин.
  useEffect(() => {
    document.body.classList.add('has-nav')
    return () => document.body.classList.remove('has-nav')
  }, [])

  const chat = () => { if (account) openChat({}); else onOpenAccount() }
  const me = () => { if (account) setSheet(true); else onOpenAccount() }
  const pick = (fn) => () => { setSheet(false); fn() }

  return (
    <>
      <nav className="bnav" aria-label={t('navMenu')}>
        <button type="button" className={'bnav-item' + (active === 'home' ? ' on' : '')} onClick={onHome} aria-current={active === 'home' ? 'page' : undefined}>
          <Icon name="home" size={23} strokeWidth={1.9} /><span>{t('navHome')}</span>
        </button>
        <button type="button" className="bnav-item" onClick={onSearch}>
          <Icon name="search" size={23} strokeWidth={1.9} /><span>{t('navSearch')}</span>
        </button>
        <button type="button" className="bnav-item bnav-post" onClick={onPost} aria-label={t('hubPost')}>
          <span className="bnav-plus"><Icon name="plus" size={26} strokeWidth={2.4} /></span><span>{t('navPost')}</span>
        </button>
        <button type="button" className="bnav-item" onClick={chat}>
          <span className="bnav-ic">
            <Icon name="chat" size={23} strokeWidth={1.9} />
            {inbox.unread > 0 && <b className="bnav-badge">{inbox.unread > 99 ? '99+' : inbox.unread}</b>}
          </span>
          <span>{t('navChat')}</span>
        </button>
        <button type="button" className="bnav-item" onClick={me}>
          {photo
            ? <img className="bnav-ava" src={photo} alt="" referrerPolicy="no-referrer" loading="lazy" decoding="async" />
            : <Icon name="user" size={23} strokeWidth={1.9} />}
          <span>{t('navProfile')}</span>
        </button>
      </nav>

      {sheet && (
        <div className="modal-overlay" onClick={() => setSheet(false)}>
          <div className="modal fsheet me-sheet" role="dialog" aria-modal="true" aria-label={t('navProfile')} onClick={(e) => e.stopPropagation()}>
            <div className="modal-head">
              <div className="sheet-title">
                <span className="sheet-ic accent"><Icon name="user" size={18} strokeWidth={2.2} /></span>
                <h2>{[profile?.firstName, profile?.lastName].filter(Boolean).join(' ') || account?.name || t('navProfile')}</h2>
              </div>
              <button type="button" className="modal-close" onClick={() => setSheet(false)} aria-label={t('close')}><Icon name="close" size={20} /></button>
            </div>
            <div className="modal-body me-list">
              <button type="button" onClick={pick(onOpenProfile)}><Icon name="user" size={20} /> {t('profileMenu')}<Icon name="chevron" size={18} className="me-chev" /></button>
              <button type="button" onClick={pick(onOpenMyListings)}><Icon name="file" size={20} /> {t('myListings')}<Icon name="chevron" size={18} className="me-chev" /></button>
              <button type="button" onClick={pick(() => openChat({}))}>
                <Icon name="chat" size={20} /> {t('myMessages')}
                {inbox.unread > 0 && <b className="count-badge">{inbox.unread}</b>}
                <Icon name="chevron" size={18} className="me-chev" />
              </button>
              <Link href="/shops?manage=1" onClick={() => setSheet(false)}><Icon name="store" size={20} /> {t('myShop')}<Icon name="chevron" size={18} className="me-chev" /></Link>
              {/* v18: «Chiqish» бу ердан олиб ташланди (тасодифан 2 марта босиб чиқиб кетмаслик учун) —
                  у энди фақат «Profil sozlamalari» энг пастида, «Ha / Yo'q» тасдиқлаш билан. */}
              <p className="me-exit-hint"><Icon name="shield" size={15} /> {t('logoutWhere')}</p>
            </div>
          </div>
        </div>
      )}
    </>
  )
}
