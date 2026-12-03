'use client'

// Касбга мос ягона услубдаги (линияли) вектор иконкалар.
// Ҳар бир иконка 24×24, currentColor, бир хил қалинликда — аралаш эможи йўқ.

const ICONS = {
  plumber: {
    paths: [
      'M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.77-3.77a6 6 0 0 1-7.94 7.94l-6.91 6.91a2.12 2.12 0 0 1-3-3l6.91-6.91a6 6 0 0 1 7.94-7.94l-3.76 3.76z',
    ],
  },
  electric: { paths: ['M13 2 3 14h9l-1 8 10-12h-9l1-8z'] },
  ac: {
    paths: [
      'M2 12h20', 'M12 2v20', 'M20 16l-4-4 4-4', 'M4 8l4 4-4 4',
      'M16 4l-4 4-4-4', 'M8 20l4-4 4 4',
    ],
  },
  driver: {
    paths: ['M10 17h4V5H2v12h3', 'M20 17h2v-3.34a4 4 0 0 0-1.17-2.83L19 9h-5v8h1'],
    circles: [[7.5, 17.5, 2.5], [17.5, 17.5, 2.5]],
  },
  cook: {
    paths: [
      'M17 21a1 1 0 0 0 1-1v-5.35c0-.457.316-.844.727-1.041a4 4 0 0 0-2.134-7.589 5 5 0 0 0-9.186 0 4 4 0 0 0-2.134 7.588c.411.198.727.585.727 1.041V20a1 1 0 0 0 1 1Z',
      'M6 17h12',
    ],
  },
  tailor: {
    paths: ['M8.12 8.12 12 12', 'M20 4 8.12 15.88', 'M14.8 14.8 20 20'],
    circles: [[6, 6, 3], [6, 18, 3]],
  },
  seller: {
    paths: ['M6 2 3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4Z', 'M3 6h18', 'M16 10a4 4 0 0 1-8 0'],
  },
  weld: {
    paths: [
      'M9.94 15.5a2 2 0 0 0-1.44-1.44L2.37 12.5a.5.5 0 0 1 0-.96L8.5 9.94A2 2 0 0 0 9.94 8.5l1.58-6.14a.5.5 0 0 1 .96 0L14.06 8.5A2 2 0 0 0 15.5 9.94l6.13 1.58a.5.5 0 0 1 0 .96L15.5 14.06a2 2 0 0 0-1.44 1.44l-1.58 6.14a.5.5 0 0 1-.96 0z',
    ],
  },
  paint: {
    paths: ['M3 3h14v5H3z', 'M10 8v3a1 1 0 0 0 1 1h5a1 1 0 0 0 1-1V8', 'M4 13v6a2 2 0 0 0 2 2h5a2 2 0 0 0 2-2v-3'],
  },
  garden: {
    paths: [
      'M7 20h10', 'M10 20c5.5-2.5.8-6.4 3-10',
      'M9.5 9.4c1.1.8 1.8 2.2 2.3 3.7-2 .4-3.5.4-4.8-.3-1.2-.6-2.3-1.9-3-4.2 2.8-.5 4.4 0 5.5.8z',
      'M14.1 6a7 7 0 0 0-1.1 4c1.9-.1 3.3-.6 4.3-1.4 1-1 1.6-2.3 1.7-4.6-2.7.1-4 1-4.9 2z',
    ],
  },
  clean: {
    paths: [
      'M9.06 11.9l8.07-8.06a2.85 2.85 0 1 1 4.03 4.03l-8.06 8.08',
      'M7.07 14.94c-1.66 0-3 1.35-3 3.02 0 1.33-2.5 1.52-2 2.02 1.08 1.1 2.49 2.02 4 2.02 2.2 0 4-1.8 4-4.04a3.01 3.01 0 0 0-3-3.02z',
    ],
  },
  tile: { paths: ['M3 3h18v18H3z', 'M3 12h18', 'M12 3v18'] },
  carpenter: {
    paths: [
      'M15 12l-8.37 8.37a1 1 0 1 1-3-3L12 9', 'M18 15l4-4',
      'M21.5 11.5l-1.91-1.91A2 2 0 0 1 19 8.17V7l-2.26-2.26a6 6 0 0 0-4.2-1.76L9 2.96l.92.82A6.18 6.18 0 0 1 12 8.4V10l2 2h1.17a2 2 0 0 1 1.41.59l1.92 1.91',
    ],
  },
  builder: {
    paths: [
      'M2 18a1 1 0 0 0 1 1h18a1 1 0 0 0 1-1v-2a1 1 0 0 0-1-1H3a1 1 0 0 0-1 1z',
      'M10 10V5a1 1 0 0 1 1-1h2a1 1 0 0 1 1 1v5',
      'M4 15v-3a6 6 0 0 1 6-6', 'M14 6a6 6 0 0 1 6 6v3',
    ],
  },
  worker: {
    paths: ['M2 7h20v14H2z', 'M16 21V5a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v16'],
  },
}

const RULES = [
  [/santex|san ?tex|plumb|quvur|водопровод|сантех/i, 'plumber'],
  [/elektr|электр/i, 'electric'],
  [/konditsioner|кондиц/i, 'ac'],
  [/haydov|shofyor|yuk tashu|driver|водител|шоф/i, 'driver'],
  [/oshpaz|paz|kuk|повар|chef|cook/i, 'cook'],
  [/tikuv|чевар|seam|шве|портн/i, 'tailor'],
  [/sotuv|savdo|продав|sell|shop/i, 'seller'],
  [/payvand|свар|weld/i, 'weld'],
  [/bo'?yoq|boyoq|маляр|paint/i, 'paint'],
  [/bog'?bon|bogbon|сад|garden|sprout/i, 'garden'],
  [/tozala|tozal|clean|убор|клинер/i, 'clean'],
  [/plitka|suvoq|плитк|штукатур|tile|trowel/i, 'tile'],
  [/duradgor|mebel|столяр|плотн|carpent|furnit|мебел/i, 'carpenter'],
  [/quruv|usta|строй|build|прораб|мастер/i, 'builder'],
]

export function professionKind(profession) {
  const s = String(profession || '')
  for (const [re, kind] of RULES) {
    if (re.test(s)) return kind
  }
  return 'worker'
}

export default function ProfessionIcon({ profession, size = 24, className = '' }) {
  const ic = ICONS[professionKind(profession)] || ICONS.worker
  return (
    <svg
      viewBox="0 0 24 24"
      width={size}
      height={size}
      className={className}
      fill="none"
      stroke="currentColor"
      strokeWidth="1.7"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {ic.paths.map((d, i) => <path key={i} d={d} />)}
      {(ic.circles || []).map((c, i) => <circle key={'c' + i} cx={c[0]} cy={c[1]} r={c[2]} />)}
    </svg>
  )
}
