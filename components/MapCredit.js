// Харита муаллифлари ёзуви. Лицензия талаби: харита ёнида кўриниб туриши шарт.
// Хаританинг ўзи тоза қолиши учун доим ташқарисига, остига қўйилади.
import { HAS_CARTO } from '@/lib/tiles'

export default function MapCredit({ className = '' }) {
  return (
    <small className={'map-credit ' + className}>
      <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer">© OpenStreetMap</a>
      {HAS_CARTO && <a href="https://carto.com/attributions" target="_blank" rel="noopener noreferrer">© CARTO</a>}
    </small>
  )
}
