'use client'
import Link from 'next/link'
import { useStore } from '@/lib/store'

// Сайт пастки қисми: ҳуқуқий саҳифалар ҳаволалари (Google Play талаби).
export default function SiteFooter() {
  const { t } = useStore()
  return (
    <footer className="app-footer site-footer">
      <span className="footer-brand">MIŞ</span>
      <span>© {new Date().getFullYear()}</span>
      <nav className="footer-links" aria-label={t('legalNav')}>
        <Link href="/privacy">{t('legalPrivacy')}</Link>
        <Link href="/terms">{t('legalTerms')}</Link>
        <Link href="/delete-account">{t('legalDelete')}</Link>
      </nav>
    </footer>
  )
}
