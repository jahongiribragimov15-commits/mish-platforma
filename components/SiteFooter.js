'use client'
import { useState } from 'react'
import Link from 'next/link'
import { useStore } from '@/lib/store'
import Icon from './Icon'
import SupportModal from './SupportCenter'
import { APP_VERSION } from '@/lib/version'

// Сайт пастки қисми: ҳуқуқий саҳифалар ҳаволалари (Google Play талаби) ва Қўллаб-қувватлаш маркази.
export default function SiteFooter() {
  const { t } = useStore()
  const [support, setSupport] = useState(false)
  return (
    <footer className="app-footer site-footer">
      <span className="footer-brand">MIŞ</span>
      <span>© {new Date().getFullYear()} · {APP_VERSION}</span>
      <nav className="footer-links" aria-label={t('legalNav')}>
        <button type="button" className="footer-support" onClick={() => setSupport(true)}>
          <Icon name="headset" size={15} strokeWidth={2} /> {t('supportMenu')}
        </button>
        <Link href="/privacy">{t('legalPrivacy')}</Link>
        <Link href="/terms">{t('legalTerms')}</Link>
        <Link href="/delete-account">{t('legalDelete')}</Link>
      </nav>
      <SupportModal open={support} onClose={() => setSupport(false)} />
    </footer>
  )
}
