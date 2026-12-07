// MIŞ брендининг ўз стикерлари: тўқ кўк «Мишка» маскоти, бошида логотипдаги тилларанг олмос,
// оғзида логотипдаги «табассум-йўл». Ҳаммаси қўлда чизилган SVG — тармоқсиз ҳам ишлайди.
const C = { navy: '#0F1E3D', navy2: '#1B3263', gold: '#B8924A', goldL: '#D9B872', ivory: '#F6F1E7' }
const W = { stroke: '#fff', strokeLinejoin: 'round', strokeLinecap: 'round', paintOrder: 'stroke' }

function Gem({ x, y, r = 10, glow }) {
  const i = r * 0.32
  const d = `M${x} ${y - r}L${x + i} ${y - i}L${x + r} ${y}L${x + i} ${y + i}L${x} ${y + r}L${x - i} ${y + i}L${x - r} ${y}L${x - i} ${y - i}Z`
  return (
    <g>
      {glow && <circle cx={x} cy={y} r={r * 1.7} fill={C.goldL} opacity=".28" />}
      <path d={d} fill={C.goldL} {...W} strokeWidth="3.5" />
      <path d={`M${x} ${y - r}L${x + i} ${y - i}L${x + r} ${y}L${x} ${y}Z`} fill="#fff" opacity=".45" />
      <path d={`M${x} ${y}L${x - r} ${y}L${x - i} ${y + i}L${x} ${y + r}Z`} fill={C.gold} />
    </g>
  )
}

const Sparkle = ({ x, y, r = 5, c = C.goldL }) => {
  const i = r * 0.28
  return <path d={`M${x} ${y - r}L${x + i} ${y - i}L${x + r} ${y}L${x + i} ${y + i}L${x} ${y + r}L${x - i} ${y + i}L${x - r} ${y}L${x - i} ${y - i}Z`} fill={c} />
}

const heart = (x, y, s) =>
  `M${x} ${y + s * 0.85}C${x - s * 1.25} ${y + s * 0.05} ${x - s * 0.85} ${y - s * 1.05} ${x} ${y - s * 0.38}C${x + s * 0.85} ${y - s * 1.05} ${x + s * 1.25} ${y + s * 0.05} ${x} ${y + s * 0.85}Z`

function Face({ mood, cx, cy, r }) {
  const k = r / 38
  const ex = 13 * k, ey = -4 * k
  const L = cx - ex, R = cx + ex, Y = cy + ey
  const arc = (x) => `M${x - 6 * k} ${Y + 2 * k}Q${x} ${Y - 7 * k} ${x + 6 * k} ${Y + 2 * k}`
  const eye = (x, up) => (
    <g>
      <ellipse cx={x} cy={Y} rx={5.6 * k} ry={7 * k} fill={C.ivory} />
      <circle cx={x + 1.2 * k} cy={Y + (up ? -2.6 : 1) * k} r={3 * k} fill={C.navy} />
      <circle cx={x + 2.4 * k} cy={Y + (up ? -4 : -1) * k} r={1.1 * k} fill="#fff" />
    </g>
  )
  const lid = (x) => <path d={arc(x)} fill="none" stroke={C.ivory} strokeWidth={4.6 * k} strokeLinecap="round" />
  const smile = <path d={`M${cx - 15 * k} ${cy + 12 * k}Q${cx} ${cy + 25 * k} ${cx + 15 * k} ${cy + 12 * k}`} fill="none" stroke={C.goldL} strokeWidth={4.8 * k} strokeLinecap="round" />
  const cheeks = (
    <g fill={C.goldL} opacity=".5">
      <circle cx={cx - 25 * k} cy={cy + 9 * k} r={4.5 * k} />
      <circle cx={cx + 25 * k} cy={cy + 9 * k} r={4.5 * k} />
    </g>
  )
  if (mood === 'love') return <g>{cheeks}<path d={heart(L, Y, 7 * k)} fill={C.goldL} /><path d={heart(R, Y, 7 * k)} fill={C.goldL} />{smile}</g>
  if (mood === 'wow') return <g>{cheeks}{eye(L)}{eye(R)}<ellipse cx={cx} cy={cy + 17 * k} rx={5.5 * k} ry={6.5 * k} fill={C.goldL} /></g>
  if (mood === 'laugh') {
    return (
      <g>{cheeks}{lid(L)}{lid(R)}
        <path d={`M${cx - 16 * k} ${cy + 9 * k}Q${cx} ${cy + 32 * k} ${cx + 16 * k} ${cy + 9 * k}Z`} fill={C.goldL} />
        <path d={`M${cx - 9 * k} ${cy + 19 * k}Q${cx} ${cy + 25 * k} ${cx + 9 * k} ${cy + 19 * k}`} fill="none" stroke={C.gold} strokeWidth={2.5 * k} />
        <path d={`M${L - 9 * k} ${Y + 4 * k}q-3 ${6 * k} 0 ${9 * k}q3 -${3 * k} 0 -${9 * k}Z`} fill="#9CC7FF" />
        <path d={`M${R + 9 * k} ${Y + 4 * k}q3 ${6 * k} 0 ${9 * k}q-3 -${3 * k} 0 -${9 * k}Z`} fill="#9CC7FF" />
      </g>
    )
  }
  if (mood === 'wink') return <g>{cheeks}{eye(L)}{lid(R)}{smile}</g>
  if (mood === 'think') return <g>{cheeks}{eye(L, true)}{eye(R, true)}<path d={`M${cx - 6 * k} ${cy + 16 * k}L${cx + 9 * k} ${cy + 13 * k}`} stroke={C.goldL} strokeWidth={4.5 * k} strokeLinecap="round" /></g>
  if (mood === 'calm') return <g>{cheeks}{eye(L)}{eye(R)}{smile}</g>
  return <g>{cheeks}{lid(L)}{lid(R)}{smile}</g>
}

function Mascot({ mood = 'happy', cx = 60, cy = 66, r = 36, glow }) {
  return (
    <g>
      <ellipse cx={cx} cy={cy + r + 2} rx={r * 0.8} ry="4" fill={C.navy} opacity=".14" />
      <path d={`M${cx} ${cy - r - 2}V${cy - r + 6}`} stroke={C.navy} strokeWidth="4" />
      <circle cx={cx} cy={cy} r={r} fill={C.navy} {...W} strokeWidth="6" />
      <path d={`M${cx - r * 0.62} ${cy - r * 0.55}Q${cx - r * 0.2} ${cy - r * 0.92} ${cx + r * 0.25} ${cy - r * 0.86}`} fill="none" stroke={C.navy2} strokeWidth="5" strokeLinecap="round" />
      <Gem x={cx} y={cy - r - 9} r={9.5} glow={glow} />
      <Face mood={mood} cx={cx} cy={cy} r={r} />
    </g>
  )
}

const check = (d, w = 7, c = C.ivory) => <path d={d} fill="none" stroke={c} strokeWidth={w} strokeLinecap="round" strokeLinejoin="round" />

const SHIELD = 'M60 14L95 25V57C95 81 80 97 60 107C40 97 25 81 25 57V25Z'
const SHIELD_IN = 'M60 22L88 31V57C88 76 76 89 60 98C44 89 32 76 32 57V31Z'

const ART = {
  // ✅ Эълон жойланди
  posted: (
    <g>
      <Sparkle x={18} y={26} r={6} /><Sparkle x={106} y={18} r={5} /><Sparkle x={12} y={92} r={4} />
      <Mascot mood="happy" cx={48} cy={68} r={33} />
      <g transform="rotate(9 92 66)">
        <rect x="74" y="42" width="36" height="46" rx="7" fill={C.ivory} {...W} strokeWidth="5" />
        <rect x="74" y="42" width="36" height="46" rx="7" fill="none" stroke={C.goldL} strokeWidth="2" />
        <rect x="80" y="50" width="24" height="12" rx="3" fill={C.goldL} />
        <path d="M80 69H104M80 76H96" stroke={C.navy} strokeWidth="3.5" strokeLinecap="round" />
      </g>
      <circle cx="104" cy="90" r="12" fill={C.gold} {...W} strokeWidth="4" />
      {check('M98 90L102.5 94.5L110 86', 4.5)}
    </g>
  ),
  // 📦 Буюртма юборилди
  order: (
    <g>
      <path d="M58 34Q74 16 90 26" fill="none" stroke={C.goldL} strokeWidth="3" strokeDasharray="2 6" strokeLinecap="round" />
      <path d="M84 30L114 14L102 43L97 33Z" fill={C.navy} {...W} strokeWidth="4" />
      <path d="M97 33L114 14" stroke={C.goldL} strokeWidth="2.5" />
      <Mascot mood="wink" cx={46} cy={72} r={32} />
      <path d="M82 66Q91 46 100 66" fill="none" stroke={C.navy} strokeWidth="4.5" {...W} />
      <rect x="74" y="62" width="36" height="40" rx="7" fill={C.goldL} {...W} strokeWidth="5" />
      <path d="M82 66Q91 50 100 66" fill="none" stroke={C.navy} strokeWidth="4" strokeLinecap="round" />
      {check('M82 83L89 90L102 76', 5.5, C.navy)}
    </g>
  ),
  // 🛡️ Дўкон тасдиқланди
  verified: (
    <g>
      <Sparkle x={16} y={30} r={6} /><Sparkle x={106} y={40} r={5} /><Sparkle x={100} y={100} r={4} />
      <path d={SHIELD} fill={C.navy} {...W} strokeWidth="7" />
      <path d={SHIELD_IN} fill="none" stroke={C.goldL} strokeWidth="3" />
      {check('M44 59L55 70L77 47', 8.5)}
      <Gem x={60} y={14} r={11} />
    </g>
  ),
  // 🤖 AI ёрдамчи
  ai: (
    <g>
      <rect x="72" y="10" width="40" height="27" rx="13" fill={C.ivory} {...W} strokeWidth="4" />
      <rect x="72" y="10" width="40" height="27" rx="13" fill="none" stroke={C.goldL} strokeWidth="2" />
      <path d="M80 35L76 44L88 36Z" fill={C.ivory} />
      <circle cx="83" cy="23.5" r="3" fill={C.navy} /><circle cx="92" cy="23.5" r="3" fill={C.gold} /><circle cx="101" cy="23.5" r="3" fill={C.navy} />
      <Sparkle x={14} y={34} r={6} /><Sparkle x={104} y={92} r={5} />
      <Mascot mood="calm" cx={52} cy={72} r={34} glow />
    </g>
  ),
  // 🛡️ Шикоят қабул қилинди
  shield: (
    <g>
      <path d={SHIELD} fill={C.navy} {...W} strokeWidth="7" />
      <path d={SHIELD_IN} fill="none" stroke={C.goldL} strokeWidth="3" />
      <path d={heart(60, 60, 17)} fill={C.goldL} />
      <Sparkle x={18} y={86} r={5} /><Sparkle x={104} y={30} r={5} />
    </g>
  ),
  // 🚫 Блокланди
  block: (
    <g>
      <circle cx="60" cy="60" r="44" fill={C.navy} {...W} strokeWidth="7" />
      <circle cx="60" cy="60" r="27" fill="none" stroke={C.goldL} strokeWidth="9" />
      <path d="M41 79L79 41" stroke={C.goldL} strokeWidth="9" strokeLinecap="round" />
    </g>
  ),
  // 💬 Чат стикерлари
  hello: (
    <g>
      <Mascot mood="happy" cx={52} cy={68} r={35} />
      <path d="M100 22Q110 28 110 40M106 14Q120 24 118 42" fill="none" stroke={C.goldL} strokeWidth="3.5" strokeLinecap="round" />
      <g transform="rotate(-18 96 52)">
        <rect x="84" y="40" width="24" height="28" rx="11" fill={C.goldL} {...W} strokeWidth="4.5" />
        <rect x="80" y="54" width="9" height="15" rx="4.5" fill={C.goldL} {...W} strokeWidth="3.5" />
        <path d="M90 42V52M96 41V52M102 42V52" stroke={C.gold} strokeWidth="2.2" strokeLinecap="round" />
      </g>
    </g>
  ),
  thanks: (
    <g>
      <Mascot mood="happy" cx={52} cy={70} r={34} />
      <path d={heart(95, 34, 17)} fill={C.goldL} {...W} strokeWidth="5" />
      <path d={heart(108, 66, 7)} fill={C.gold} {...W} strokeWidth="3" />
      <Sparkle x={16} y={30} r={5} />
    </g>
  ),
  ok: (
    <g>
      <Mascot mood="wink" cx={50} cy={68} r={34} />
      <rect x="94" y="30" width="12" height="30" rx="6" fill={C.goldL} {...W} strokeWidth="4.5" />
      <rect x="84" y="54" width="28" height="32" rx="8" fill={C.goldL} {...W} strokeWidth="5" />
      <path d="M88 64H104M88 71H104M88 78H102" stroke={C.gold} strokeWidth="2.4" strokeLinecap="round" />
      <Sparkle x={16} y={28} r={5} /><Sparkle x={112} y={20} r={4} />
    </g>
  ),
  price: (
    <g>
      <Mascot mood="think" cx={50} cy={70} r={34} />
      <circle cx="94" cy="32" r="19" fill={C.goldL} {...W} strokeWidth="5" />
      <circle cx="94" cy="32" r="13" fill="none" stroke={C.gold} strokeWidth="2.5" />
      <path d="M88.5 27.5Q89 21 94.5 21Q100 21 100 26.5Q100 30.5 95 32.5V35.5" fill="none" stroke={C.navy} strokeWidth="4" strokeLinecap="round" />
      <circle cx="95" cy="41.5" r="2.4" fill={C.navy} />
    </g>
  ),
  wait: (
    <g>
      <Mascot mood="calm" cx={50} cy={70} r={34} />
      <circle cx="94" cy="32" r="20" fill={C.ivory} {...W} strokeWidth="5" />
      <circle cx="94" cy="32" r="20" fill="none" stroke={C.goldL} strokeWidth="2" />
      <circle cx="94" cy="32" r="15" fill="none" stroke={C.navy} strokeWidth="3" />
      <path d="M94 22V32L101 37" fill="none" stroke={C.gold} strokeWidth="3.6" strokeLinecap="round" strokeLinejoin="round" />
      <rect x="90" y="6" width="8" height="6" rx="2" fill={C.navy} />
    </g>
  ),
  love: (
    <g>
      <path d={heart(22, 30, 9)} fill={C.goldL} /><path d={heart(102, 24, 12)} fill={C.goldL} {...W} strokeWidth="3.5" /><path d={heart(108, 88, 7)} fill={C.gold} />
      <Mascot mood="love" cx={58} cy={68} r={36} />
    </g>
  ),
  laugh: (
    <g>
      <Sparkle x={16} y={32} r={5} /><Sparkle x={104} y={28} r={6} />
      <Mascot mood="laugh" cx={60} cy={68} r={37} />
    </g>
  ),
  wow: (
    <g>
      <Sparkle x={18} y={26} r={7} /><Sparkle x={104} y={22} r={6} /><Sparkle x={108} y={84} r={4} /><Sparkle x={12} y={84} r={4} />
      <Mascot mood="wow" cx={60} cy={68} r={37} glow />
    </g>
  ),
}

export const CHAT_STICKERS = ['hello', 'thanks', 'ok', 'price', 'wait', 'love', 'laugh', 'wow']
export const STICKER_RE = /^\[\[sticker:([a-z]+)\]\]$/
export const stickerToken = (name) => `[[sticker:${name}]]`
export const stickerOf = (body) => {
  const m = STICKER_RE.exec(String(body || '').trim())
  return m && ART[m[1]] ? m[1] : ''
}

export default function Sticker({ name, size = 96, title, className = '' }) {
  const art = ART[name]
  if (!art) return null
  return (
    <svg viewBox="0 0 120 120" width={size} height={size} className={('sticker ' + className).trim()} role="img" aria-label={title || name}>
      {art}
    </svg>
  )
}
