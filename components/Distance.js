'use client'
import { useState } from 'react'
import { useStore } from '@/lib/store'
import { useMyPosition, locate, distanceKm, etaMinutes, kmText, pointOf } from '@/lib/geo'

// «📍 Sizdan 2,4 km (~6 daq)». ask=true — рухсат ҳали берилмаган бўлса, сўраш тугмаси кўринади.
export default function Distance({ item, ask = false, className = 'dist' }) {
  const { t } = useStore()
  const me = useMyPosition()
  const [failed, setFailed] = useState(false)
  const point = pointOf(item)
  if (!point) return null
  if (!me) {
    if (!ask) return null
    return (
      <button type="button" className={className + ' dist-ask'} onClick={() => locate().catch(() => setFailed(true))}>
        📍 {t(failed ? 'geoError' : 'distShow')}
      </button>
    )
  }
  const km = distanceKm(me, point)
  return <span className={className}>📍 {t('distFromYou', { km: kmText(km), min: etaMinutes(km) })}</span>
}
