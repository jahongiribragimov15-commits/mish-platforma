'use client'
// «Xaritada» карточкаси (эълон ва дўкон): харита, пастида масофа, мўлжал ва харита иловаларига ҳаволалар.
import { useStore } from '@/lib/store'
import { pointOf, yandexUrl, googleUrl } from '@/lib/geo'
import ShopMap from './ShopMap'
import Distance from './Distance'
import MapCredit from './MapCredit'
import Icon from './Icon'

export default function MapCard({ item, radius = 0 }) {
  const { t } = useStore()
  const point = pointOf(item)
  if (!point) return null
  return (
    <div className="mcard">
      <ShopMap lat={point.lat} lng={point.lng} radius={radius} />
      <div className="mcard-body">
        <Distance item={item} ask className="dist mcard-dist" />
        {item.landmark && <p className="mcard-mark">🧭 <span>{t('lpLandmark')}: <b>{item.landmark}</b></span></p>}
        <div className="mcard-links">
          <a href={yandexUrl(point)} target="_blank" rel="noopener noreferrer"><Icon name="pin" size={17} strokeWidth={2.2} /> Yandex Maps</a>
          <a href={googleUrl(point)} target="_blank" rel="noopener noreferrer"><Icon name="pin" size={17} strokeWidth={2.2} /> Google Maps</a>
        </div>
        <MapCredit />
      </div>
    </div>
  )
}
