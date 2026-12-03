'use client'
import { useState } from 'react'
import Link from 'next/link'
import { useStore } from '@/lib/store'
import Logo from './Logo'

export default function Header({ onOpenAccount, onOpenMyListings, onInstall }) {
  const { t, lang, setLang, tab, setTab, account, logout, notify, setNotify } = useStore()
  const [menuOpen, setMenuOpen] = useState(false)
  const [langMenu, setLangMenu] = useState(false)

  // Ўзбекча — Крил/Лотин алмаштиргичи ишлайдиган режим.
  const isUz = lang === 'cyr' || lang === 'lat'
  const pickUz = () => { setLang(isUz ? lang : 'lat'); setLangMenu(false) }
  const pickLang = (l) => { setLang(l); setLangMenu(false) }

  return (
    <header className="app-header">
      <div className="header-top">
        <div className="brand">
          <Logo size={46} className="brand-logo" />
          <div className="brand-text">
            <span className="brand-name">MIŞ</span>
            <span className="brand-tagline">{t('brandTagline')}</span>
          </div>
        </div>

        <div className="header-controls">
          <div className="lang-wrap">
            <div className="lang-switch" role="group" aria-label="Language">
              <button
                className={lang === 'cyr' ? 'active' : ''}
                onClick={() => setLang('cyr')}
              >
                Ўзб <span className="lang-sub">(Кирилл)</span>
              </button>
              <button
                className={lang === 'lat' ? 'active' : ''}
                onClick={() => setLang('lat')}
              >
                O&apos;zb <span className="lang-sub">(Lotin)</span>
              </button>
            </div>
            <button
              className={'btn-icon lang-globe' + (langMenu ? ' on' : '')}
              onClick={() => setLangMenu((v) => !v)}
              title={t('langUz')}
              aria-label="Language"
              aria-haspopup="menu"
              aria-expanded={langMenu}
            >
              🌐
            </button>
            {langMenu && (
              <>
                <div className="menu-backdrop" onClick={() => setLangMenu(false)} />
                <div className="lang-menu">
                  <button className={isUz ? 'active' : ''} onClick={pickUz}>
                    {t('langUz')}
                    <span className="lang-menu-sub">{lang === 'cyr' ? 'Кирилл' : 'Lotin'}</span>
                  </button>
                  <button className={lang === 'ru' ? 'active' : ''} onClick={() => pickLang('ru')}>{t('langRu')}</button>
                  <button className={lang === 'en' ? 'active' : ''} onClick={() => pickLang('en')}>{t('langEn')}</button>
                </div>
              </>
            )}
          </div>

          <button className="btn-icon install-mini" onClick={onInstall} title={t('install')} aria-label={t('install')}>
            <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M12 3v12" /><path d="M7 10l5 5 5-5" /><path d="M5 21h14" />
            </svg>
            <span className="install-mini-text">{t('install')}</span>
          </button>

          <div className="account-wrap">
            {account ? (
              <>
                <button className="btn-account" onClick={() => setMenuOpen((v) => !v)}>
                  {account.photo
                    ? <img className="avatar avatar-img" src={account.photo} alt="" referrerPolicy="no-referrer" />
                    : <span className="avatar">{(account.name || account.phone || 'M').charAt(0).toUpperCase()}</span>}
                  <span className="account-name">{account.name || account.phone}</span>
                </button>
                {menuOpen && (
                  <>
                    <div className="menu-backdrop" onClick={() => setMenuOpen(false)} />
                    <div className="account-menu">
                      <div className="account-menu-head">
                        <strong>{account.name || account.phone}</strong>
                        {account.phone && <span>{account.phone}</span>}
                      </div>
                      <button onClick={() => { setMenuOpen(false); onOpenMyListings() }}>{t('myListings')}</button>
                      <button className={'account-toggle' + (notify ? ' on' : '')} onClick={() => setNotify(!notify)}>
                        {notify ? t('notifyOnShort') : t('notifyOn')}
                      </button>
                      <Link className="account-link" href="/admin" onClick={() => setMenuOpen(false)}>🛡️ {t('adminTitle')}</Link>
                      <button className="danger" onClick={() => { setMenuOpen(false); logout() }}>{t('logout')}</button>
                    </div>
                  </>
                )}
              </>
            ) : (
              <button className="btn-account login" onClick={onOpenAccount}>
                <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <circle cx="12" cy="8" r="4" /><path d="M4 21c0-4 4-6 8-6s8 2 8 6" />
                </svg>
                {t('login')}
              </button>
            )}
          </div>
        </div>
      </div>

      <nav className="tabs">
        <button
          className={'tab tab-work' + (tab === 'work' ? ' active' : '')}
          onClick={() => setTab('work')}
        >
          <span className="tab-title">{t('tabWork')}</span>
          <span className="tab-sub">{t('tabWorkSub')}</span>
        </button>
        <button
          className={'tab tab-house' + (tab === 'house' ? ' active' : '')}
          onClick={() => setTab('house')}
        >
          <span className="tab-title">{t('tabHouse')}</span>
          <span className="tab-sub">{t('tabHouseSub')}</span>
        </button>
      </nav>
    </header>
  )
}
