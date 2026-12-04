'use client'
import { useEffect } from 'react'

// Тўлиқ экранли ойна: орқа саҳифа қимирламайди; iPhone клавиатураси чиққанда кўринадиган майдонга мослашади.
export function useFullScreen(ref, open) {
  useEffect(() => {
    if (!open) return
    const prev = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    const vv = window.visualViewport
    const fit = () => {
      const el = ref.current
      if (!el || !vv || vv.scale > 1.01) return
      el.style.height = vv.height + 'px'
      el.style.top = vv.offsetTop + 'px'
    }
    fit()
    vv?.addEventListener('resize', fit)
    vv?.addEventListener('scroll', fit)
    return () => {
      document.body.style.overflow = prev
      vv?.removeEventListener('resize', fit)
      vv?.removeEventListener('scroll', fit)
    }
  }, [ref, open])
}
