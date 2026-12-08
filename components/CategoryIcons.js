// 7 та йўналиш учун MIŞ услубида махсус чизилган иконкалар.
// Ягона қоида: 24×24, оқ чизиқ (1.7), ички қисм 22% оқ билан тўлдирилган, тилларанг олмос — бренд белгиси.

const BODY = { fill: 'rgba(255,255,255,.22)', stroke: '#fff', strokeWidth: 1.7, strokeLinejoin: 'round', strokeLinecap: 'round' }
const LINE = { fill: 'none', stroke: '#fff', strokeWidth: 1.7, strokeLinejoin: 'round', strokeLinecap: 'round' }
const GEM = '#F3D9A0'

const gem = (x, y, r = 2) => `M${x} ${y - r}l${r * 0.8} ${r}-${r * 0.8} ${r}-${r * 0.8}-${r}z`

const GLYPHS = {
  // Miş Market — сумка ичида бренд олмоси
  market: (
    <>
      <path {...BODY} d="M5.6 8.4h12.8l-.9 10.9a1.6 1.6 0 01-1.6 1.5H8.1a1.6 1.6 0 01-1.6-1.5z" />
      <path {...LINE} d="M9 10.6V7.3a3 3 0 016 0v3.3" />
      <path d={gem(12, 15.2, 2.2)} fill={GEM} />
    </>
  ),
  // Авто савдо — паст, узун спорткар силуэти
  auto: (
    <>
      <path {...BODY} d="M2.8 15.9v-1.8c0-.9.6-1.6 1.5-1.8l3.6-.9 2.8-2.5c.5-.5 1.2-.7 1.8-.7h2.7c.8 0 1.5.3 2 .9l2.1 2.3 1.6.4c.8.2 1.4.9 1.4 1.7v2.4a.8.8 0 01-.8.8H3.6a.8.8 0 01-.8-.8z" />
      <path {...LINE} d="M10.3 11.2h7" />
      <circle cx="7.4" cy="16.6" r="2.15" fill="#fff" />
      <circle cx="17" cy="16.6" r="2.15" fill="#fff" />
      <circle cx="7.4" cy="16.6" r=".8" fill="rgba(15,30,61,.55)" />
      <circle cx="17" cy="16.6" r=".8" fill="rgba(15,30,61,.55)" />
    </>
  ),
  // Уй олди-сотди — уй ва ўсиш белгиси
  sale: (
    <>
      <path {...BODY} d="M5.5 10.4v8.9a1.2 1.2 0 001.2 1.2h10.6a1.2 1.2 0 001.2-1.2v-8.9L12 5z" />
      <path {...LINE} d="M3.4 11.8L12 4.5l8.6 7.3" />
      <path {...LINE} d="M10 20.5v-4.2a2 2 0 014 0v4.2" />
      <path d={gem(12, 10.6, 1.7)} fill={GEM} />
    </>
  ),
  // Уй ижара — калит
  rent: (
    <>
      <circle {...BODY} cx="8" cy="12" r="4.2" />
      <circle cx="8" cy="12" r="1.25" fill="#fff" />
      <path {...LINE} d="M12.2 12h8.3M17.2 12v3.1M20.2 12v2.2" />
    </>
  ),
  // Уста ва ишчилар — калит (гайка калити)
  work: (
    <>
      <path {...BODY} d="M14.6 6.4a1 1 0 000 1.4l1.6 1.6a1 1 0 001.4 0l3.3-3.3a5.6 5.6 0 01-7.4 7.4l-6.4 6.4a2 2 0 01-2.8-2.8l6.4-6.4a5.6 5.6 0 017.4-7.4z" />
      <path d={gem(17.6, 17.4, 1.8)} fill={GEM} />
    </>
  ),
  // Иш эълон — портфель
  job: (
    <>
      <path {...BODY} d="M3.8 9.6a1.7 1.7 0 011.7-1.7h13a1.7 1.7 0 011.7 1.7v8.3a1.7 1.7 0 01-1.7 1.7h-13a1.7 1.7 0 01-1.7-1.7z" />
      <path {...LINE} d="M9 7.9V6.4A1.6 1.6 0 0110.6 4.8h2.8A1.6 1.6 0 0115 6.4v1.5M3.8 12.7h16.4" />
      <rect x="10.7" y="11.5" width="2.6" height="2.5" rx=".6" fill={GEM} />
    </>
  ),
  // Қурилиш — каска
  build: (
    <>
      <path {...BODY} d="M5 16.4a7 7 0 0114 0z" />
      <path {...LINE} d="M10.2 9.7V8.2h3.6v1.5M12 9.6v3.4" />
      <path fill="#fff" d="M3.2 16.2h17.6v1.6a1 1 0 01-1 1H4.2a1 1 0 01-1-1z" />
    </>
  ),
  // MIŞ Servis — чақирув қўнғироғи
  service: (
    <>
      <path {...BODY} d="M4.6 17a7.4 7.4 0 0114.8 0z" />
      <path {...LINE} d="M3 19.6h18M12 9.6V7.4M9.8 7.2h4.4" />
      <path d={gem(12, 13.6, 1.9)} fill={GEM} />
    </>
  ),
  // MIŞ Дўконлар — айвонли дўкон
  shops: (
    <>
      <path {...BODY} d="M5.2 11.3V20h13.6v-8.7" />
      <path {...LINE} d="M4 9.4L5.6 4.3h12.8L20 9.4" />
      <path {...LINE} d="M4 9.4a2 2 0 004 0 2 2 0 004 0 2 2 0 004 0 2 2 0 004 0" />
      <path {...LINE} d="M10 20v-4.3h4V20" />
      <path d={gem(16.6, 14.4, 1.5)} fill={GEM} />
    </>
  ),
}

export default function CategoryIcon({ name, size = 30 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true" className="cat-glyph">
      {GLYPHS[name] || GLYPHS.market}
    </svg>
  )
}

// Карточка: градиентли «squircle» плитка ичида иконка. tone — бошқа ранг (масалан, 'house').
export function CategoryTile({ name, tone, size = 54, glyph = 30 }) {
  return (
    <span className={'cat-tile cat-' + (tone || name)} style={{ width: size, height: size }}>
      <CategoryIcon name={name} size={glyph} />
    </span>
  )
}
