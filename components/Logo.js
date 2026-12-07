import { BRAND, GEM_FACETS, LOGO_BOX, LOGO_PATHS, LOGO_VIEWBOX, fitTransform } from '@/lib/brandLogo'

// Ҳарф контурлари + олмос + "табассум-йўл". ink — ҳарфлар ранги, road — пастки тилларанг чизиқ.
function Mark({ ink, road }) {
  return (
    <>
      <path d={LOGO_PATHS.m} fill={ink} />
      <path d={LOGO_PATHS.i} fill={ink} />
      <path d={LOGO_PATHS.s} fill={ink} />
      {GEM_FACETS.map((g) => <path key={g.d} d={g.d} fill={g.fill} />)}
      <path d={LOGO_PATHS.road} style={{ fill: road }} />
    </>
  )
}

// Расмий MIŞ логотипи (v12).
//   variant="wordmark" — фонсиз ёзув; ҳарфлар ранги CSS'даги color'дан олинади (тун/кун режимига мос).
//   variant="icon"     — тўқ кўк плиткадаги иконка (кириш ойнаси, Telegram саҳифаси ва ҳ.к.).
export default function Logo({ size = 44, className = '', variant = 'icon' }) {
  if (variant === 'wordmark') {
    return (
      <svg
        viewBox={LOGO_VIEWBOX}
        height={size}
        width={Math.round((size * LOGO_BOX.w) / LOGO_BOX.h)}
        className={('mish-wordmark ' + className).trim()}
        role="img"
        aria-label="MIŞ"
      >
        <Mark ink="currentColor" road="var(--logo-road, #B8924A)" />
      </svg>
    )
  }
  return (
    <svg viewBox="0 0 512 512" width={size} height={size} className={className} role="img" aria-label="MIŞ">
      <rect width="512" height="512" rx="112" fill={BRAND.navy} />
      <g transform={fitTransform(512)}>
        <Mark ink={BRAND.ivory} road={BRAND.goldLight} />
      </g>
    </svg>
  )
}
