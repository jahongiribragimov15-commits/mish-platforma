'use client'
// Катта видеони браузернинг ўзида 720p MP4'га кичрайтириш (кутубхонасиз, MediaRecorder орқали).
// Видео бир марта «ижро этиб» қайта ёзилади, шунинг учун вақт видео узунлигига тенг.
// Ҳар қандай шубҳали ҳолатда null қайтади ва асл файл юкланади — овоз ёки сифат йўқолмайди.

const MAX_LONG = 1280
const MAX_SHORT = 720
const VIDEO_BPS = 1_800_000
const AUDIO_BPS = 96_000
const SKIP_BYTES = 4 * 1024 * 1024 // бундан кичиги қайта ёзилмайди
const MAX_SECONDS = 180
// Фақат MP4: WebM эски iPhone'ларда очилмайди.
const TYPES = ['video/mp4;codecs=avc1.4d002a,mp4a.40.2', 'video/mp4;codecs=avc1,mp4a', 'video/mp4']

export function createAudioContext() {
  try {
    const Ctx = window.AudioContext || window.webkitAudioContext
    const ctx = Ctx ? new Ctx() : null
    ctx?.resume().catch(() => {})
    return ctx
  } catch {
    return null
  }
}

const once = (el, name, ms = 8000) => new Promise((resolve, reject) => {
  const timer = setTimeout(() => reject(new Error('timeout')), ms)
  el.addEventListener(name, () => { clearTimeout(timer); resolve() }, { once: true })
  el.addEventListener('error', () => { clearTimeout(timer); reject(new Error('media')) }, { once: true })
})

const even = (n) => Math.max(2, Math.round(n / 2) * 2)

export async function optimizeVideo(file, { start = 0, end = 0, audio, onProgress } = {}) {
  if (typeof MediaRecorder === 'undefined' || !audio || document.hidden) return null
  const mimeType = TYPES.find((t) => MediaRecorder.isTypeSupported(t))
  if (!mimeType) return null

  const url = URL.createObjectURL(file)
  const video = document.createElement('video')
  video.preload = 'auto'
  video.playsInline = true
  let stream = null
  let timer = 0
  try {
    const meta = once(video, 'loadedmetadata')
    video.src = url
    await meta
    const total = Number.isFinite(video.duration) ? video.duration : 0
    const from = Math.max(0, start || 0)
    const to = end > from ? end : total
    const length = to - from
    const w = video.videoWidth
    const h = video.videoHeight
    if (!w || !h || !(length > 0) || length > MAX_SECONDS) return null

    const scale = Math.min(1, MAX_LONG / Math.max(w, h), MAX_SHORT / Math.min(w, h))
    // Аллақачон кичик ва тежамкор бўлса, қайта ёзиш фойда бермайди.
    const heavy = total > 0 && (file.size * 8) / total > (VIDEO_BPS + AUDIO_BPS) * 1.4
    if (file.size <= SKIP_BYTES || (scale === 1 && !heavy)) return null

    if (audio.state !== 'running') await Promise.race([audio.resume(), new Promise((r) => setTimeout(r, 800))])
    if (audio.state !== 'running') return null

    const canvas = document.createElement('canvas')
    canvas.width = even(w * scale)
    canvas.height = even(h * scale)
    const ctx = canvas.getContext('2d')
    const sink = audio.createMediaStreamDestination()
    // Овоз фақат ёзувга боради, колонкада эшитилмайди.
    audio.createMediaElementSource(video).connect(sink)

    if (from > 0) {
      const seeked = once(video, 'seeked')
      video.currentTime = from
      await seeked
    }

    stream = canvas.captureStream(30)
    for (const track of sink.stream.getAudioTracks()) stream.addTrack(track)
    const recorder = new MediaRecorder(stream, { mimeType, videoBitsPerSecond: VIDEO_BPS, audioBitsPerSecond: AUDIO_BPS })
    const chunks = []
    recorder.ondataavailable = (e) => { if (e.data.size) chunks.push(e.data) }
    const stopped = new Promise((resolve) => { recorder.onstop = resolve })

    ctx.drawImage(video, 0, 0, canvas.width, canvas.height)
    await video.play()
    recorder.start(1000)

    const finished = await new Promise((resolve) => {
      const deadline = Date.now() + (length + 20) * 1000
      timer = setInterval(() => {
        // Ойна орқага ўтса кадрлар музлайди — бундай ёзув яроқсиз.
        if (document.hidden || Date.now() > deadline) return resolve(false)
        ctx.drawImage(video, 0, 0, canvas.width, canvas.height)
        onProgress?.(Math.min(0.99, Math.max(0.01, (video.currentTime - from) / length)))
        if (video.ended || video.currentTime >= to - 0.03) resolve(true)
      }, 33)
    })
    clearInterval(timer)
    video.pause()
    recorder.stop()
    await stopped
    if (!finished) return null

    const out = new Blob(chunks, { type: 'video/mp4' })
    // Натижа бўш ёки аслидан катта бўлса — асл файл яхшироқ.
    return out.size > 10_000 && out.size < file.size ? out : null
  } catch {
    return null
  } finally {
    clearInterval(timer)
    video.pause()
    video.removeAttribute('src')
    stream?.getTracks().forEach((t) => t.stop())
    URL.revokeObjectURL(url)
  }
}
