// Эълон тури учун вектор (SVG) плитка — эмодзи ўрнида.
import { CategoryTile } from './CategoryIcons'

const TILES = {
  work: ['work', 't-work'],
  employer: ['job', 't-employer'],
  house: ['sale', 't-house'],
  market: ['market', 'market'],
  auto: ['auto', 'auto'],
  build: ['build', 'build'],
  service: ['service', 'service'],
}

export default function TypeIcon({ type, size = 36 }) {
  const [name, tone] = TILES[type] || TILES.market
  return <CategoryTile name={name} tone={tone} size={size} glyph={Math.round(size * 0.57)} />
}
