'use client'
import { SOCIALS, socialUrl, socialLabel } from '@/lib/socials'
import { BrandIcon } from './Icon'

const NAMES = { telegram: 'Telegram', instagram: 'Instagram', whatsapp: 'WhatsApp' }

// Фақат тўлдирилган тармоқлар кўринади; босилганда тўғридан-тўғри иловага ўтади.
export default function SocialLinks({ telegram, instagram, whatsapp, size = 34, labels = false, className = '' }) {
  const values = { telegram, instagram, whatsapp }
  const items = SOCIALS.map((k) => ({ k, url: socialUrl(k, values[k]) })).filter((x) => x.url)
  if (!items.length) return null
  return (
    <span className={'socials' + (labels ? ' with-labels' : '') + (className ? ' ' + className : '')}>
      {items.map(({ k, url }) => (
        <a key={k} className={'social ' + k} href={url} target="_blank" rel="noopener noreferrer" aria-label={NAMES[k]} title={NAMES[k] + ' · ' + socialLabel(k, values[k])}>
          <BrandIcon name={k} size={size} />
          {labels && <span>{socialLabel(k, values[k])}</span>}
        </a>
      ))}
    </span>
  )
}
