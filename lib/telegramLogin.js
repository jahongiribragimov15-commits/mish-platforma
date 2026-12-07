'use client'
// Асосий браузердаги Telegram кириш сессияси: token сақланади ва ҳар 2 сонияда текширилади.
const KEY = 'mish_tg_session'
let memory = '' // localStorage ёпиқ бўлса (махфий режим)

export function savedToken() {
  try { return localStorage.getItem(KEY) || memory } catch { return memory }
}
export function saveToken(token) {
  memory = token
  try { localStorage.setItem(KEY, token) } catch {}
}
export function clearToken() {
  memory = ''
  try { localStorage.removeItem(KEY) } catch {}
}

export const toAccount = (j) => ({
  provider: 'telegram',
  uid: j.uid || '',
  session: j.session || '',
  name: j.user?.name || j.user?.username || 'Telegram',
  telegram: j.user?.username || '',
  photo: j.user?.photo || '',
  phone: '',
})

const emit = (name, detail) => window.dispatchEvent(new CustomEvent(name, { detail }))

export function finishTelegramLogin(login, token, j) {
  clearToken()
  login(toAccount(j))
  emit('mish:tg-login')
  if (token) fetch('/api/auth/telegram/status?token=' + encodeURIComponent(token), { method: 'DELETE', keepalive: true }).catch(() => {})
}

// Саҳифа очиқ турган бутун вақт ишлайди: token пайдо бўлса — текширади. Тўхтатиш функциясини қайтаради.
export function watchTelegramLogin(login) {
  let busy = false
  let alive = true

  const check = async () => {
    const token = savedToken()
    if (!alive || busy || !token) return
    busy = true
    try {
      const res = await fetch('/api/auth/telegram/status?token=' + encodeURIComponent(token), { cache: 'no-store' })
      const j = await res.json().catch(() => null)
      if (!alive || savedToken() !== token) return
      if (j?.status === 'confirmed') finishTelegramLogin(login, token, j)
      else if (j?.status === 'none' || j?.error === 'bad_input') { clearToken(); emit('mish:tg-expired') }
      else if (j?.status === 'scanned') emit('mish:tg-scanned')
    } catch {
      // Тармоқ узилди — кейинги уринишда давом этамиз.
    } finally {
      busy = false
    }
  }

  // Фойдаланувчи Telegram'дан браузерга қайтган заҳоти дарҳол текширамиз.
  const onWake = () => { if (document.visibilityState === 'visible') check() }
  const timer = setInterval(check, 2000)
  document.addEventListener('visibilitychange', onWake)
  window.addEventListener('focus', onWake)
  window.addEventListener('pageshow', onWake)
  check()
  return () => {
    alive = false
    clearInterval(timer)
    document.removeEventListener('visibilitychange', onWake)
    window.removeEventListener('focus', onWake)
    window.removeEventListener('pageshow', onWake)
  }
}
