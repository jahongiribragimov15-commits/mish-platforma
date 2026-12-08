'use client'
// История кўрилганини серверга бир марта билдириш (кўрганлар сони — дўкон эгаси учун).
import { api } from './api'

const DEVICE_KEY = 'mish_device'
const SENT_KEY = 'mish_story_views'
const sent = new Set()

function deviceId() {
  try {
    let id = localStorage.getItem(DEVICE_KEY)
    if (!id || !/^[A-Za-z0-9_-]{12,64}$/.test(id)) {
      const bytes = crypto.getRandomValues(new Uint8Array(12))
      id = 'w' + Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('')
      localStorage.setItem(DEVICE_KEY, id)
    }
    return id
  } catch {
    return ''
  }
}

export function recordStoryView(id, account) {
  const key = (account?.uid || 'guest') + ':' + id
  if (!id || sent.has(key)) return
  sent.add(key)
  try {
    const list = JSON.parse(localStorage.getItem(SENT_KEY) || '[]')
    if (list.includes(key)) return
    localStorage.setItem(SENT_KEY, JSON.stringify([...list, key].slice(-500)))
  } catch {}
  api('/api/stories/view', { account, method: 'POST', body: { id, device: deviceId() } })
}
