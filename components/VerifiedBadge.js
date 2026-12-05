'use client'
import { useStore } from '@/lib/store'

// «✓ Тасдиқланган» — барча жойда бир хил кўринади.
export default function VerifiedBadge({ shop }) {
  const { t } = useStore()
  return <span className="verified-badge">✓ {t(shop ? 'shopVerified' : 'verifiedBadge')}</span>
}
