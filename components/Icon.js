// MIŞ ягона иконкалар тўплами: 24×24, 1.8 қалинликдаги чизиқ, юмалоқ учлар (iOS SF услубида).
// Ҳамма иконка currentColor билан чизилади — тун/кун режимида ўзи мослашади.

const STROKE = {
  back: 'M15 5l-7 7 7 7',
  chevron: 'M9 5l7 7-7 7',
  arrowRight: 'M5 12h14M13 6l6 6-6 6',
  send: 'M12 19V5M6 11l6-6 6 6',
  close: 'M6 6l12 12M18 6L6 18',
  check: 'M5 12.5l4.5 4.5L19 7',
  checks: 'M2.5 12.5L7 17 16.5 7M11.5 15.5L13 17l9.5-10',
  plus: 'M12 5v14M5 12h14',
  flag: 'M5.5 21V4.5M5.5 4.5h11.2l-2.2 4 2.2 4H5.5',
  camera: 'M4 8.6A2.6 2.6 0 016.6 6h1.5l1.5-2.2h4.8L15.9 6h1.5A2.6 2.6 0 0120 8.6v7.8a2.6 2.6 0 01-2.6 2.6H6.6A2.6 2.6 0 014 16.4z',
  mic: 'M12 3.2a3 3 0 00-3 3v5.6a3 3 0 006 0V6.2a3 3 0 00-3-3zM6.2 11.2a5.8 5.8 0 0011.6 0M12 17v3.8',
  image: 'M6.5 4.5h11a3 3 0 013 3v9a3 3 0 01-3 3h-11a3 3 0 01-3-3v-9a3 3 0 013-3zM20.5 15.2l-4.6-4.4-8.6 8.7',
  clip: 'M19.6 11.4l-7.7 7.7a4.9 4.9 0 01-7-7l8.1-8.1a3.3 3.3 0 014.7 4.7l-8.1 8.1a1.6 1.6 0 01-2.3-2.3l7.4-7.4',
  trash: 'M4.5 7h15M10 11v6M14 11v6M6.5 7l.9 11.6A2 2 0 009.4 20.5h5.2a2 2 0 002-1.9L17.5 7M9.5 7V4.5h5V7',
  pen: 'M4.5 19.5l3.8-.9L19 7.9a2.1 2.1 0 00-3-3L5.4 15.6zM14.6 6.4l3 3',
  crop: 'M6.5 2.5v13.5a1.5 1.5 0 001.5 1.5h13.5M2.5 6.5h13.5A1.5 1.5 0 0117.5 8v13.5',
  scissors: 'M8.6 8.4L20 18M8.6 15.6L20 6',
  rotate: 'M4.5 12a7.5 7.5 0 1 0 2.2-5.3M4.5 4v4.5H9',
  undo: 'M9 14L4 9l5-5M4 9h10.5a5.5 5.5 0 010 11H11',
  store: 'M4 9.2L5.6 4h12.8L20 9.2M4 9.2a2.7 2.7 0 005.3 0 2.7 2.7 0 005.4 0 2.7 2.7 0 005.3 0M5.2 11.5V20h13.6v-8.5M9.8 20v-4.6h4.4V20',
  chat: 'M20 11.6a8 8 0 01-11.7 7.1L4 20l1.2-4.1A8 8 0 1120 11.6z',
  phone: 'M5.2 4h3l1.9 4.8-2.4 1.5a11 11 0 005 5l1.5-2.4L19 14.8v3a2 2 0 01-2.1 2A15.8 15.8 0 013.2 6.1 2 2 0 015.2 4z',
  file: 'M13.8 3H7.2a2.2 2.2 0 00-2.2 2.2v13.6A2.2 2.2 0 007.2 21h9.6a2.2 2.2 0 002.2-2.2V8.2zM13.8 3v5.2H19',
  download: 'M12 4v11M7 10.5l5 5 5-5M5 20h14',
  user: 'M4.5 20.5a7.5 7.5 0 0115 0',
  shield: 'M12 3l7 3v5.2c0 4.7-3 8.3-7 9.8-4-1.5-7-5.1-7-9.8V6zM8.8 12l2.2 2.2 4.2-4.4',
  block: 'M6.3 6.3l11.4 11.4',
  palette: 'M12 3.2a8.8 8.8 0 100 17.6c1.1 0 1.7-.8 1.7-1.6 0-.5-.2-.9-.5-1.2-.3-.4-.5-.7-.5-1.2 0-.9.7-1.6 1.6-1.6h1.9a4.9 4.9 0 004.9-4.9c0-4-4-7.1-9.1-7.1z',
  sparkle: 'M12 3.5l1.9 5.1 5.1 1.9-5.1 1.9-1.9 5.1-1.9-5.1-5.1-1.9 5.1-1.9zM18.5 15.5l.8 2 2 .8-2 .8-.8 2-.8-2-2-.8 2-.8z',
  tag: 'M3.5 12.2V4.5a1 1 0 011-1h7.7l8.3 8.3a1.4 1.4 0 010 2l-6.7 6.7a1.4 1.4 0 01-2 0z',
  video: 'M3.5 7.5a2.5 2.5 0 012.5-2.5h7.5A2.5 2.5 0 0116 7.5v9a2.5 2.5 0 01-2.5 2.5H6a2.5 2.5 0 01-2.5-2.5zM16 10.2l4.5-2.7v9l-4.5-2.7',
  volume: 'M4 9.3h3.6L12.5 5v14l-4.9-4.3H4zM16 9a4.2 4.2 0 010 6M18.6 6.4a8 8 0 010 11.2',
  mute: 'M4 9.3h3.6L12.5 5v14l-4.9-4.3H4zM16.5 9.5l5 5M21.5 9.5l-5 5',
  eye: 'M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12z',
  clock: 'M12 7.5V12l3 2',
  gear: 'M12 8.8a3.2 3.2 0 100 6.4 3.2 3.2 0 000-6.4z',
  moon: 'M20 14.2A8 8 0 019.8 4a8 8 0 1010.2 10.2z',
  logout: 'M15 4h3a2 2 0 012 2v12a2 2 0 01-2 2h-3M10 16l-4-4 4-4M6 12h10',
  link: 'M10 14a4 4 0 005.7 0l3-3a4 4 0 00-5.7-5.7l-1 1M14 10a4 4 0 00-5.7 0l-3 3a4 4 0 005.7 5.7l1-1',
  bell: 'M6 16.5V11a6 6 0 0112 0v5.5l1.6 2.2H4.4zM10 21a2.2 2.2 0 004 0',
  gift: 'M3.8 8.6h16.4v3.6H3.8zM5.4 12.2V20.2h13.2v-8M12 8.6v11.6M12 8.6C10.6 5 6.6 4.4 6.6 6.9 6.6 8.2 9.4 8.6 12 8.6zM12 8.6c1.4-3.6 5.4-4.2 5.4-1.7 0 1.3-2.8 1.7-5.4 1.7z',
  sun: 'M12 2.6v2.2M12 19.2v2.2M4.9 4.9l1.6 1.6M17.5 17.5l1.6 1.6M2.6 12h2.2M19.2 12h2.2M4.9 19.1l1.6-1.6M17.5 6.5l1.6-1.6',
  key: 'M11.1 12.9l8.9-8.9M17.2 6.8l2.6 2.6M14.6 9.4l2 2',
  mail: 'M4.6 5.5h14.8a2.1 2.1 0 012.1 2.1v8.8a2.1 2.1 0 01-2.1 2.1H4.6a2.1 2.1 0 01-2.1-2.1V7.6a2.1 2.1 0 012.1-2.1zM3.2 7.2l8.8 6.4 8.8-6.4',
  alert: 'M10.3 4.3L2.9 17.4a2 2 0 001.7 3h14.8a2 2 0 001.7-3L13.7 4.3a2 2 0 00-3.4 0zM12 9.5v4.4M12 17v.2',
  users: 'M2.8 19.5a6.2 6.2 0 0112.4 0M15.6 4.6a3.4 3.4 0 010 6.6M17.6 14a5.6 5.6 0 013.6 5.5',
  pin: 'M12 21s-6.5-5.6-6.5-11a6.5 6.5 0 0113 0c0 5.4-6.5 11-6.5 11z',
}

// Тўлдирилган (fill) қисмлар.
const FILL = {
  play: 'M8 5.6v12.8a1 1 0 001.5.9l10.2-6.4a1 1 0 000-1.8L9.5 4.7A1 1 0 008 5.6z',
  pause: 'M7 5h3.2v14H7zM13.8 5H17v14h-3.2z',
  stop: 'M7 7h10v10H7z',
  flame: 'M12 21.5c-4 0-7.2-2.8-7.2-6.8 0-3 1.8-4.8 3.3-6.4.2 1.8 1.1 2.8 2.2 3.3-.3-3.5 1.7-6.6 4.8-8.1-.4 2.7.6 4.5 2 6.2 1.2 1.5 2.1 3.1 2.1 5.4 0 3.9-3.2 6.4-7.2 6.4z',
}

const DOTS = { more: [[12, 5.2], [12, 12], [12, 18.8]], dotsH: [[5.2, 12], [12, 12], [18.8, 12]] }
const RINGS = {
  camera: [[12, 12.4, 3.6]], image: [[9, 9.8, 1.6]], user: [[12, 8, 3.8]], block: [[12, 12, 8.5]],
  eye: [[12, 12, 3]], clock: [[12, 12, 8.6]], gear: [[12, 12, 8.4]], sun: [[12, 12, 4]], key: [[8, 16, 4.2]],
  users: [[9, 8, 3.6]], pin: [[12, 10, 2.4]],
}

export default function Icon({ name, size = 22, className = '', strokeWidth = 1.8, title, style }) {
  const d = STROKE[name]
  const f = FILL[name]
  const dots = DOTS[name]
  const rings = RINGS[name]
  return (
    <svg
      className={'ic ' + className}
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden={title ? undefined : 'true'}
      role={title ? 'img' : undefined}
      style={style}
    >
      {title && <title>{title}</title>}
      {d && <path d={d} />}
      {f && <path d={f} fill="currentColor" stroke="none" />}
      {rings && rings.map(([cx, cy, r]) => <circle key={cx + '-' + cy} cx={cx} cy={cy} r={r} />)}
      {dots && dots.map(([cx, cy]) => <circle key={cx + '-' + cy} cx={cx} cy={cy} r="1.7" fill="currentColor" stroke="none" />)}
      {name === 'palette' && [[7.6, 11.4], [9.6, 7.6], [14.4, 7.4], [17, 11]].map(([cx, cy]) => <circle key={cx} cx={cx} cy={cy} r="1.25" fill="currentColor" stroke="none" />)}
    </svg>
  )
}

// Тасдиқланган белгиси: тўлқинсимон муҳр ичида оқ белги.
export function VerifiedTick({ size = 16, className = '' }) {
  return (
    <svg className={'ic verified-tick ' + className} width={size} height={size} viewBox="0 0 24 24" aria-hidden="true">
      <path fill="#1D9BF0" d="M12 1.8l2.5 1.9 3.1-.2.9 3 2.6 1.8-1 2.9 1 2.9-2.6 1.8-.9 3-3.1-.2L12 22.2l-2.5-1.9-3.1.2-.9-3-2.6-1.8 1-2.9-1-2.9 2.6-1.8.9-3 3.1.2z" />
      <path d="M8 12.3l2.7 2.7L16.2 9.4" fill="none" stroke="#fff" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  )
}

// Ижтимоий тармоқларнинг расмий кўринишидаги иконкалари.
export function BrandIcon({ name, size = 22 }) {
  if (name === 'telegram') {
    return (
      <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true">
        <defs><linearGradient id="mish-tg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#37BBFE" /><stop offset="1" stopColor="#007DBB" /></linearGradient></defs>
        <circle cx="12" cy="12" r="12" fill="url(#mish-tg)" />
        <path fill="#fff" d="M17.7 7.1l-2.1 10c-.2.7-.6.9-1.2.6l-3.2-2.4-1.6 1.5c-.2.2-.3.3-.7.3l.2-3.3 6-5.4c.3-.2-.1-.4-.4-.2l-7.4 4.7-3.2-1c-.7-.2-.7-.7.1-1l12.5-4.8c.6-.2 1.1.1 1 1z" />
      </svg>
    )
  }
  if (name === 'instagram') {
    return (
      <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true">
        <defs>
          <radialGradient id="mish-ig" cx="0.3" cy="1.07" r="1.2">
            <stop offset="0" stopColor="#FFDD55" /><stop offset=".1" stopColor="#FFDD55" />
            <stop offset=".5" stopColor="#FF543E" /><stop offset="1" stopColor="#C837AB" />
          </radialGradient>
        </defs>
        <rect width="24" height="24" rx="6.5" fill="url(#mish-ig)" />
        <rect x="5.4" y="5.4" width="13.2" height="13.2" rx="4" fill="none" stroke="#fff" strokeWidth="1.8" />
        <circle cx="12" cy="12" r="3.1" fill="none" stroke="#fff" strokeWidth="1.8" />
        <circle cx="16" cy="8" r="1" fill="#fff" />
      </svg>
    )
  }
  if (name === 'whatsapp') {
    return (
      <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true">
        <circle cx="12" cy="12" r="12" fill="#25D366" />
        <path fill="none" stroke="#fff" strokeWidth="1.6" strokeLinejoin="round" d="M12 5.3a6.7 6.7 0 00-5.8 10.1L5.3 18.7l3.4-.9A6.7 6.7 0 1012 5.3z" />
        <path fill="#fff" d="M9.6 8.7c.2-.3.3-.3.5-.3h.4c.1 0 .3 0 .5.4l.6 1.4c0 .2 0 .3 0 .4l-.4.5c-.1.1-.2.3 0 .5.5.9 1.2 1.6 2.2 2.1.2.1.4.1.5 0l.5-.6c.2-.2.3-.2.5-.1l1.3.6c.2.1.4.2.4.3 0 .4-.2 1-.6 1.3-.5.4-1.1.5-1.9.3-1.2-.3-2.6-1.2-3.6-2.4-.8-.9-1.3-2-1.3-2.8 0-.6.2-1.1.4-1.4z" />
      </svg>
    )
  }
  return null
}
