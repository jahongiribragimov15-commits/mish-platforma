// v19.2: хабарни ўнгга суриш (swipe-to-reply). Ҳолат ref'да сақланади: { cur, swipedAt }.
// Горизонтал ҳаракат бўлсагина ишлайди; тик скролл халақит бермайди (CSS: touch-action: pan-y).
const TRIGGER = 56
const MAX = 80

export function swipeHandlers(state, onReply) {
  return {
    onTouchStart: (e) => {
      const t = e.touches[0]
      state.cur = { x: t.clientX, y: t.clientY, dx: 0, live: false, el: e.currentTarget }
    },
    onTouchMove: (e) => {
      const s = state.cur
      if (!s) return
      const t = e.touches[0]
      const dx = t.clientX - s.x
      const dy = t.clientY - s.y
      if (!s.live) {
        if (Math.abs(dy) > 12 && Math.abs(dy) > Math.abs(dx)) { state.cur = null; return }
        if (!(dx > 10 && dx > Math.abs(dy))) return
        s.live = true
      }
      s.dx = Math.min(Math.max(dx, 0), MAX)
      s.el.style.transition = 'none'
      s.el.style.transform = `translateX(${s.dx * 0.8}px)`
      s.el.classList.toggle('swipe-ready', s.dx >= TRIGGER)
    },
    onTouchEnd: () => {
      const s = state.cur
      state.cur = null
      if (!s?.live) return
      state.swipedAt = Date.now()
      s.el.style.transition = 'transform .2s ease'
      s.el.style.transform = ''
      s.el.classList.remove('swipe-ready')
      if (s.dx >= TRIGGER) {
        try { navigator.vibrate?.(12) } catch {}
        onReply()
      }
    },
    onTouchCancel: () => {
      const s = state.cur
      state.cur = null
      if (s?.live) { s.el.style.transition = 'transform .2s ease'; s.el.style.transform = ''; s.el.classList.remove('swipe-ready') }
    },
  }
}
