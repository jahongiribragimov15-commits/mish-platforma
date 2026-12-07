'use client'
import { useStore } from '@/lib/store'

// ☀️/🌙 — 1 босишда тун ва кун режими алмашади (танлов сақланади).
export default function ThemeToggle({ withLabel = false }) {
  const { t, theme, toggleTheme } = useStore()
  const dark = theme === 'dark'
  const label = dark ? t('themeLight') : t('themeDark')
  return (
    <button
      type="button"
      className={'theme-toggle' + (withLabel ? ' with-label' : '')}
      onClick={toggleTheme}
      title={label}
      aria-label={label}
      aria-pressed={dark}
    >
      <span className="theme-toggle-ic" aria-hidden="true">{dark ? '☀️' : '🌙'}</span>
      {withLabel && <span>{label}</span>}
    </button>
  )
}
