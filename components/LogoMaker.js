'use client'
import { useMemo, useState } from 'react'
import { useStore } from '@/lib/store'
import { PALETTES, makeLogos, svgUrl, svgToImage } from '@/lib/logo'

// «✨ AI билан логотип ясаш»: 3 вариант, ранг танлаш, 1 босишда сақлаш.
export default function LogoMaker({ name, category, onPick }) {
  const { t } = useStore()
  const [palette, setPalette] = useState(0)
  const [seed, setSeed] = useState(0)
  const logos = useMemo(() => makeLogos(name, category, palette, seed), [name, category, palette, seed])

  if (!name.trim()) return <p className="field-note">{t('logoNeedName')}</p>

  const pick = async (svg) => {
    try { onPick(await svgToImage(svg)) } catch {}
  }

  return (
    <div className="logo-maker">
      <div className="logo-palettes">
        {PALETTES.map((p, i) => (
          <button key={i} type="button" className={'swatch' + (i === palette ? ' on' : '')} style={{ background: `linear-gradient(135deg, ${p[0]} 50%, ${p[1]} 50%)` }} onClick={() => setPalette(i)} aria-label={'color ' + (i + 1)} />
        ))}
        <button type="button" className="btn btn-ghost sm" onClick={() => setSeed((s) => s + 1)}>🔄 {t('logoMore')}</button>
      </div>
      <div className="logo-options">
        {logos.map((svg, i) => (
          <button key={i} type="button" className="logo-option" onClick={() => pick(svg)}>
            <img loading="lazy" decoding="async" src={svgUrl(svg)} alt={'logo ' + (i + 1)} />
          </button>
        ))}
      </div>
      <p className="field-note">{t('logoHint')}</p>
    </div>
  )
}
