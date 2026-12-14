// AI провайдерлар (Groq → Gemini) учун умумий ёрдамчилар. Калитлар фақат серверда.
export const GROQ_CHAT = 'https://api.groq.com/openai/v1/chat/completions'
export const geminiUrl = () => `https://generativelanguage.googleapis.com/v1beta/models/${process.env.GEMINI_MODEL || 'gemini-3.5-flash-lite'}:generateContent`
export const groqVisionModel = () => process.env.GROQ_VISION_MODEL || 'qwen/qwen3.8-27b'
export const groqKey = () => process.env.GROQ_API_KEY?.trim() || ''
export const geminiKey = () => process.env.GEMINI_API_KEY?.trim() || ''

export const geminiText = (j) => (j.candidates?.[0]?.content?.parts || []).map((p) => (p.thought ? '' : p.text || '')).join('')
export const groqText = (j) => j.choices?.[0]?.message?.content

// data:image/...;base64 → { mimeType, data }.
export function parseImage(v) {
  const s = String(v || '')
  if (!s || s.length > 700000) return null
  const m = /^data:(image\/(?:jpeg|png|webp));base64,([A-Za-z0-9+/]+=*)$/.exec(s)
  return m ? { mimeType: m[1], data: m[2] } : null
}

// Хато сабаби фойдаланувчига кўрсатилади — калитга ўхшаш ҳамма нарса олиб ташланади.
export function reasonText(provider, status, body) {
  let message = String(body || '')
  try { message = JSON.parse(body)?.error?.message || message } catch {}
  message = message
    .replace(/(gsk_|AIza|AQ\.|sk-)[A-Za-z0-9_.\-]+/g, '***')
    .replace(/Bearer\s+\S+/gi, 'Bearer ***')
    .replace(/\borg(anization)?[_ ]`?[A-Za-z0-9_]{8,}`?/gi, 'org ***')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 160)
  return `${provider}${status ? ' ' + status : ''}${message ? ': ' + message : ''}`
}

export const codeFor = (status, body) => (status === 429 ? 'ai_busy' : status === 401 || status === 403 || /api[ _-]?key/i.test(body) ? 'ai_key' : 'ai_failed')

// Битта сўров → { text } ёки { error, reason, status }. body: объект (JSON) ёки FormData.
export async function askAI(provider, url, headers, body, pick, timeout = 27000) {
  try {
    const form = body instanceof FormData
    const res = await fetch(url, {
      method: 'POST',
      cache: 'no-store',
      signal: AbortSignal.timeout(timeout),
      headers: { ...(form ? {} : { 'Content-Type': 'application/json' }), ...headers },
      body: form ? body : JSON.stringify(body),
    })
    if (!res.ok) {
      const text = await res.text().catch(() => '')
      console.error(provider, res.status, reasonText(provider, res.status, text))
      return { error: codeFor(res.status, text), status: res.status, reason: reasonText(provider, res.status, text) }
    }
    const text = String(pick(await res.json()) || '').replace(/<think>[\s\S]*?(<\/think>|$)/g, '').trim()
    return text ? { text } : { error: 'ai_failed', reason: reasonText(provider, 0, 'бўш жавоб') }
  } catch (e) {
    return { error: 'ai_failed', reason: reasonText(provider, 0, e?.name === 'TimeoutError' ? 'timeout' : 'network') }
  }
}
