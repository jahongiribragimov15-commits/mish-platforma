'use client'
import { SOCIALS, socialUrl, socialLabel } from '@/lib/socials'
import { BrandIcon } from './Icon'

const NAMES = { telegram: 'Telegram', instagram: 'Instagram', whatsapp: 'WhatsApp' }

// Фақат тўлдирилган тармоқлар кўринади; босилганда тўғридан-тўғри иловага ўтади.
// v18.2: verified = { telegram, instagram, whatsapp } — тасдиқланганлари ✓ белги билан.
export default function SocialLinks({ telegram, instagram, whatsapp, verified, size = 34, labels = false, className = '' }) {
  const values = { telegram, instagram, whatsapp }
  const items = SOCIALS.map((k) => ({ k, url: socialUrl(k, values[k]), ok: !!verified?.[k] })).filter((x) => x.url)
  if (!items.length) return null
  return (
    <span className={'socials' + (labels ? ' with-labels' : '') + (className ? ' ' + className : '')}>
      {items.map(({ k, url, ok }) => (
        <a
          key={k}
          className={'social ' + k + (ok ? ' is-verified' : '')}
          href={url}
          target="_blank"
          rel="noopener noreferrer"
          aria-label={NAMES[k] + (ok ? ' ✓' : '')}
          title={NAMES[k] + ' · ' + socialLabel(k, values[k]) + (ok ? ' ✓' : '')}
        >
          <BrandIcon name={k} size={size} />
          {ok && <i className="social-ok" aria-hidden="true">✓</i>}
          {labels && <span>{socialLabel(k, values[k])}{ok && <b className="social-ok-text"> ✓</b>}</span>}
        </a>
      ))}
    </span>
  )
}
