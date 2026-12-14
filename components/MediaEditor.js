'use client'
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { useStore } from '@/lib/store'
import { clock } from './AudioPlayer'
import Icon from './Icon'
import { compressCanvas } from '@/lib/image'
import { optimizeVideo, createAudioContext } from '@/lib/video'

// Юборишдан олдин расм/видео муҳаррири: Aa матн, ✎ чизиш, ✂️ қирқиш (видеода — кесиш), изоҳ.
// Расмда ҳаммаси битта WebP'га «пиширилади»; видеода матн ва чизма шаффоф PNG қатлам бўлиб
// видео устида кўрсатилади, кесиш эса бошланиш/тугаш вақти сифатида сақланади.

const COLORS = ['#FFFFFF', '#111111', '#E8C98A', '#FF3B30', '#FF9500', '#FFD60A', '#34C759', '#0A84FF', '#BF5AF2', '#FF2D55']
const BRUSH = [0.008, 0.014, 0.024]
const MAX_SIDE = 1600
const ASPECTS = [['free', 0], ['1:1', 1], ['4:5', 0.8], ['16:9', 16 / 9]]
const FONT = '"SF Pro Display", system-ui, -apple-system, "Segoe UI", Roboto, sans-serif'

const loadImg = (src) => new Promise((resolve, reject) => {
  const img = new Image()
  img.onload = () => resolve(img)
  img.onerror = reject
  img.src = src
})

const toBlob = (canvas, type, q) => new Promise((resolve) => canvas.toBlob((b) => resolve(b), type, q))
const ink = (c) => (['#FFFFFF', '#FFD60A', '#E8C98A'].includes(c) ? '#111' : '#fff')

function paintStrokes(ctx, strokes, W, H) {
  for (const s of strokes) {
    const pts = s.pts
    if (!pts.length) continue
    ctx.strokeStyle = s.color
    ctx.fillStyle = s.color
    ctx.lineWidth = s.size * W
    ctx.lineCap = 'round'
    ctx.lineJoin = 'round'
    if (pts.length === 1) {
      ctx.beginPath()
      ctx.arc(pts[0][0] * W, pts[0][1] * H, (s.size * W) / 2, 0, Math.PI * 2)
      ctx.fill()
      continue
    }
    ctx.beginPath()
    ctx.moveTo(pts[0][0] * W, pts[0][1] * H)
    for (let i = 1; i < pts.length - 1; i++) {
      const mx = ((pts[i][0] + pts[i + 1][0]) / 2) * W
      const my = ((pts[i][1] + pts[i + 1][1]) / 2) * H
      ctx.quadraticCurveTo(pts[i][0] * W, pts[i][1] * H, mx, my)
    }
    const last = pts[pts.length - 1]
    ctx.lineTo(last[0] * W, last[1] * H)
    ctx.stroke()
  }
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath()
  ctx.moveTo(x + r, y)
  ctx.arcTo(x + w, y, x + w, y + h, r)
  ctx.arcTo(x + w, y + h, x, y + h, r)
  ctx.arcTo(x, y + h, x, y, r)
  ctx.arcTo(x, y, x + w, y, r)
  ctx.closePath()
}

function paintTexts(ctx, texts, W, H) {
  for (const t of texts) {
    const size = t.size * W
    const lines = t.text.split('\n')
    ctx.font = `700 ${size}px ${FONT}`
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    const lh = size * 1.22
    const width = Math.max(...lines.map((l) => ctx.measureText(l).width))
    const cx = t.x * W
    const cy = t.y * H
    const top = cy - (lines.length * lh) / 2
    if (t.bg) {
      ctx.fillStyle = t.color
      roundRect(ctx, cx - width / 2 - size * 0.45, top - size * 0.22, width + size * 0.9, lines.length * lh + size * 0.44, size * 0.38)
      ctx.fill()
      ctx.fillStyle = ink(t.color)
      ctx.shadowColor = 'transparent'
    } else {
      ctx.fillStyle = t.color
      ctx.shadowColor = 'rgba(0,0,0,.38)'
      ctx.shadowBlur = size * 0.18
    }
    lines.forEach((l, i) => ctx.fillText(l, cx, top + lh * i + lh / 2))
    ctx.shadowColor = 'transparent'
    ctx.shadowBlur = 0
  }
}

// Расмни (ва устидаги чизма/матнни) янги ўлчамда чизади: қирқиш ва буриш учун.
async function bake(src, nat, strokes, texts, { crop, rotate } = {}) {
  const img = await loadImg(src)
  const scale = Math.min(1, MAX_SIDE / Math.max(nat.w, nat.h))
  const W = Math.round(nat.w * scale)
  const H = Math.round(nat.h * scale)
  const full = document.createElement('canvas')
  full.width = W
  full.height = H
  const c = full.getContext('2d')
  c.drawImage(img, 0, 0, W, H)
  paintStrokes(c, strokes, W, H)
  paintTexts(c, texts, W, H)
  let out = full
  if (crop) {
    const cw = Math.max(1, Math.round(crop.w * W))
    const ch = Math.max(1, Math.round(crop.h * H))
    out = document.createElement('canvas')
    out.width = cw
    out.height = ch
    out.getContext('2d').drawImage(full, Math.round(crop.x * W), Math.round(crop.y * H), cw, ch, 0, 0, cw, ch)
  }
  if (rotate) {
    const r = document.createElement('canvas')
    r.width = out.height
    r.height = out.width
    const rc = r.getContext('2d')
    rc.translate(r.width, 0)
    rc.rotate(Math.PI / 2)
    rc.drawImage(out, 0, 0)
    out = r
  }
  return out
}

export default function MediaEditor({ file, kind, maxSeconds = 0, withPrice, extra, sendLabel, captionPlaceholder, busy, progress, error, instant, onCancel, onDone }) {
  const { t } = useStore()
  const isVideo = kind === 'video'
  const [src, setSrc] = useState('')
  const [nat, setNat] = useState(null)
  const [box, setBox] = useState({ w: 0, h: 0 })
  const [tool, setTool] = useState('')
  const [strokes, setStrokes] = useState([])
  const [texts, setTexts] = useState([])
  const [color, setColor] = useState('#FF3B30')
  const [brush, setBrush] = useState(1)
  const [edit, setEdit] = useState(null)
  const [crop, setCrop] = useState(null)
  const [aspect, setAspect] = useState('free')
  const [duration, setDuration] = useState(0)
  const [trim, setTrim] = useState([0, 0])
  const [caption, setCaption] = useState('')
  const [price, setPrice] = useState('')
  const [failed, setFailed] = useState('')
  const [working, setWorking] = useState(false)
  const [encoding, setEncoding] = useState(0)
  const stageRef = useRef(null)
  const canvasRef = useRef(null)
  const videoRef = useRef(null)
  const drawRef = useRef(null)
  const dragRef = useRef(null)
  const originalUrl = useRef('')
  const baseRef = useRef(file) // ҳозирги асос: асл файл ёки қирқилган нусха

  // Асл файл.
  useEffect(() => {
    const url = URL.createObjectURL(file)
    originalUrl.current = url
    baseRef.current = file
    setSrc(url)
    if (!isVideo) {
      loadImg(url).then((img) => setNat({ w: img.naturalWidth, h: img.naturalHeight })).catch(() => setFailed('mediaBadFormat'))
    }
    return () => URL.revokeObjectURL(url)
  }, [file, isVideo])

  // Қирқилган/бурилган янги нусхалар учун ҳам эски URL тозаланади.
  useEffect(() => () => { if (src && src !== originalUrl.current && src.startsWith('blob:')) URL.revokeObjectURL(src) }, [src])

  useLayoutEffect(() => {
    const el = stageRef.current
    if (!el) return
    const measure = () => setBox({ w: el.clientWidth, h: el.clientHeight })
    measure()
    const ro = new ResizeObserver(measure)
    ro.observe(el)
    return () => ro.disconnect()
  }, [])

  const fit = nat && box.w && box.h ? Math.min(box.w / nat.w, box.h / nat.h) : 0
  const dw = nat ? Math.round(nat.w * fit) : 0
  const dh = nat ? Math.round(nat.h * fit) : 0

  // Чизмани қайта чизиш.
  const redraw = useCallback(() => {
    const cv = canvasRef.current
    if (!cv || !dw) return
    const dpr = Math.min(2, window.devicePixelRatio || 1)
    cv.width = Math.round(dw * dpr)
    cv.height = Math.round(dh * dpr)
    const ctx = cv.getContext('2d')
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
    ctx.clearRect(0, 0, dw, dh)
    paintStrokes(ctx, drawRef.current ? [...strokes, drawRef.current] : strokes, dw, dh)
  }, [strokes, dw, dh])
  useEffect(() => { redraw() }, [redraw])

  const point = (e) => {
    const r = canvasRef.current.getBoundingClientRect()
    return [Math.max(0, Math.min(1, (e.clientX - r.left) / r.width)), Math.max(0, Math.min(1, (e.clientY - r.top) / r.height))]
  }

  const drawDown = (e) => {
    if (tool !== 'draw') return
    e.currentTarget.setPointerCapture?.(e.pointerId)
    drawRef.current = { color, size: BRUSH[brush], pts: [point(e)] }
    redraw()
  }
  const drawMove = (e) => {
    if (!drawRef.current) return
    drawRef.current.pts.push(point(e))
    redraw()
  }
  const drawUp = () => {
    if (!drawRef.current) return
    const s = drawRef.current
    drawRef.current = null
    setStrokes((v) => [...v, s])
  }

  // Матнни судраш; жойидан қимирламаса — таҳрирлаш.
  const textDown = (e, item) => {
    if (tool === 'draw' || tool === 'crop') return
    e.stopPropagation()
    e.currentTarget.setPointerCapture?.(e.pointerId)
    dragRef.current = { id: item.id, sx: e.clientX, sy: e.clientY, x: item.x, y: item.y, moved: false }
  }
  const textMove = (e) => {
    const d = dragRef.current
    if (!d || !dw) return
    const dx = (e.clientX - d.sx) / dw
    const dy = (e.clientY - d.sy) / dh
    if (Math.abs(dx) + Math.abs(dy) > 0.01) d.moved = true
    setTexts((v) => v.map((x) => (x.id === d.id ? { ...x, x: Math.max(0.02, Math.min(0.98, d.x + dx)), y: Math.max(0.02, Math.min(0.98, d.y + dy)) } : x)))
  }
  const textUp = () => {
    const d = dragRef.current
    dragRef.current = null
    if (d && !d.moved) {
      const item = texts.find((x) => x.id === d.id)
      if (item) setEdit({ ...item })
    }
  }

  const openText = () => {
    setTool('')
    setEdit({ id: '', text: '', color: '#FFFFFF', size: 0.07, bg: false, x: 0.5, y: 0.45 })
  }
  const saveText = () => {
    const e = edit
    setEdit(null)
    if (!e) return
    const text = e.text.replace(/\s+$/, '')
    if (!text) { setTexts((v) => v.filter((x) => x.id !== e.id)); return }
    if (e.id) setTexts((v) => v.map((x) => (x.id === e.id ? { ...e, text } : x)))
    else setTexts((v) => [...v, { ...e, text, id: 't' + Date.now() }])
  }

  // ---------- Қирқиш ----------
  const startCrop = () => {
    setTool('crop')
    setAspect('free')
    setCrop({ x: 0.06, y: 0.06, w: 0.88, h: 0.88 })
  }
  const applyAspect = (key, ratio) => {
    setAspect(key)
    if (!ratio || !nat) { setCrop({ x: 0.06, y: 0.06, w: 0.88, h: 0.88 }); return }
    // ratio — пикселда энг/бўй.
    let w = 0.92
    let h = (w * nat.w) / ratio / nat.h
    if (h > 0.92) { h = 0.92; w = (h * nat.h * ratio) / nat.w }
    setCrop({ x: (1 - w) / 2, y: (1 - h) / 2, w, h })
  }
  const cropDown = (e, handle) => {
    e.stopPropagation()
    e.currentTarget.setPointerCapture?.(e.pointerId)
    dragRef.current = { handle, sx: e.clientX, sy: e.clientY, start: { ...crop } }
  }
  const cropMove = (e) => {
    const d = dragRef.current
    if (!d || !d.handle || !dw) return
    const dx = (e.clientX - d.sx) / dw
    const dy = (e.clientY - d.sy) / dh
    const s = d.start
    const ratio = ASPECTS.find(([k]) => k === aspect)?.[1] || 0
    const MIN = 0.12
    let { x, y, w, h } = s
    if (d.handle === 'move') {
      x = Math.max(0, Math.min(1 - w, s.x + dx))
      y = Math.max(0, Math.min(1 - h, s.y + dy))
    } else {
      const left = d.handle.includes('l')
      const top = d.handle.includes('t')
      if (left) { x = Math.max(0, Math.min(s.x + s.w - MIN, s.x + dx)); w = s.x + s.w - x } else w = Math.max(MIN, Math.min(1 - s.x, s.w + dx))
      if (ratio && nat) {
        h = (w * nat.w) / ratio / nat.h
        if (top) y = s.y + s.h - h
        if (y < 0 || y + h > 1) return
      } else if (top) { y = Math.max(0, Math.min(s.y + s.h - MIN, s.y + dy)); h = s.y + s.h - y } else h = Math.max(MIN, Math.min(1 - s.y, s.h + dy))
    }
    setCrop({ x, y, w, h })
  }
  const cropUp = () => { dragRef.current = null }

  const replaceBase = async (opts) => {
    setWorking(true)
    try {
      const canvas = await bake(src, nat, strokes, texts, opts)
      const blob = await toBlob(canvas, 'image/jpeg', 0.94)
      setStrokes([])
      setTexts([])
      setNat({ w: canvas.width, h: canvas.height })
      baseRef.current = blob
      setSrc(URL.createObjectURL(blob))
    } catch {
      setFailed('mediaBadFormat')
    }
    setWorking(false)
  }
  const doneCrop = async () => {
    const c = crop
    setTool('')
    setCrop(null)
    if (c && (c.w < 0.995 || c.h < 0.995)) await replaceBase({ crop: c })
  }

  // ---------- Видео ----------
  const onMeta = (e) => {
    const v = e.currentTarget
    setNat({ w: v.videoWidth || 720, h: v.videoHeight || 1280 })
    const d = Number.isFinite(v.duration) ? v.duration : 0
    setDuration(d)
    setTrim([0, maxSeconds && d > maxSeconds ? maxSeconds : d])
  }
  const loop = (e) => {
    const v = e.currentTarget
    if (trim[1] && v.currentTime >= trim[1] - 0.05) v.currentTime = trim[0]
  }
  const setTrimAt = (i, value) => {
    setTrim(([a, b]) => {
      let na = i === 0 ? Math.min(value, b - 0.5) : a
      let nb = i === 1 ? Math.max(value, a + 0.5) : b
      if (maxSeconds && nb - na > maxSeconds) {
        if (i === 0) nb = na + maxSeconds
        else na = nb - maxSeconds
      }
      if (videoRef.current) videoRef.current.currentTime = i === 0 ? na : Math.max(na, nb - 1)
      return [Math.max(0, na), Math.min(duration, nb)]
    })
  }

  // ---------- Юбориш ----------
  // Якуний файлни тайёрлаш. from — расм манзили (муҳаррир ёпилса ҳам амал қиладигани бўлиши мумкин).
  const build = async (from, audio, onProgress) => {
    try {
      const out = { kind, caption: caption.trim(), price: price.trim(), w: nat.w, h: nat.h }
      if (isVideo) {
        // Катта видео 720p'га кичрайтирилади (фақат танланган қисми). Имкон бўлмаса — асл файл.
        const small = await optimizeVideo(file, { start: trim[0] || 0, end: trim[1] || duration, audio, onProgress })
        out.blob = small || file
        out.name = small ? 'video.mp4' : file.name || 'video.mp4'
        if (strokes.length || texts.length) {
          const scale = Math.min(1, 1280 / Math.max(nat.w, nat.h))
          const cv = document.createElement('canvas')
          cv.width = Math.round(nat.w * scale)
          cv.height = Math.round(nat.h * scale)
          const c = cv.getContext('2d')
          paintStrokes(c, strokes, cv.width, cv.height)
          paintTexts(c, texts, cv.width, cv.height)
          out.overlay = await toBlob(cv, 'image/webp', 0.9)
        }
        // Қайта ёзилган видео аллақачон кесилган.
        const changed = !small && (trim[0] > 0.2 || (duration && trim[1] < duration - 0.2))
        if (changed) out.trim = [Math.round(trim[0] * 10) / 10, Math.round(trim[1] * 10) / 10]
        out.duration = Math.round(((trim[1] || duration) - trim[0]) * 10) / 10
      } else {
        const canvas = await bake(from, nat, strokes, texts)
        out.blob = await compressCanvas(canvas)
        out.name = out.blob.type === 'image/webp' ? 'photo.webp' : 'photo.jpg'
        out.w = canvas.width
        out.h = canvas.height
      }
      return out
    } finally {
      audio?.close().catch(() => {})
    }
  }

  const finish = async () => {
    if (working || busy || !nat) return
    if (isVideo && maxSeconds && trim[1] - trim[0] > maxSeconds + 0.5) { setFailed('storyVideoLong'); return }
    // Овозни ушлаб олиш учун AudioContext тугма босилган заҳоти очилиши шарт.
    const audio = isVideo ? createAudioContext() : null
    if (instant) {
      // v1.6 (чат): ойна дарҳол ёпилади, файл эса орқа фонда тайёрланади.
      const preview = URL.createObjectURL(baseRef.current)
      const size = baseRef.current.size
      onDone({ kind, caption: caption.trim(), w: nat.w, h: nat.h, name: file.name || '', size, preview, ...(isVideo && duration ? { trim } : {}), work: (onProgress) => build(preview, audio, onProgress) })
      return
    }
    setWorking(true)
    setFailed('')
    try {
      const out = await build(src, audio, setEncoding)
      setEncoding(0)
      setWorking(false)
      await onDone(out)
    } catch {
      setWorking(false)
      setEncoding(0)
      setFailed('mediaBadFormat')
    }
  }

  const sending = working || busy
  const handles = ['tl', 'tr', 'bl', 'br']

  return createPortal(
    <div className="me" role="dialog" aria-modal="true">
      <div className="me-top">
        {tool ? (
          <button type="button" className="me-pill" onClick={() => { setTool(''); setCrop(null) }}>{t('cancel')}</button>
        ) : (
          <button type="button" className="me-round" onClick={onCancel} aria-label={t('close')}><Icon name="close" size={22} /></button>
        )}
        <div className="me-tools">
          {!tool && (
            <>
              <button type="button" className="me-round me-aa" onClick={openText} aria-label={t('mediaText')} title={t('mediaText')}>Aa</button>
              <button type="button" className="me-round" onClick={() => setTool('draw')} aria-label={t('mediaDraw')} title={t('mediaDraw')}><Icon name="pen" size={21} /></button>
              <button
                type="button"
                className="me-round"
                onClick={() => (isVideo ? setTool('trim') : startCrop())}
                aria-label={isVideo ? t('mediaTrim') : t('mediaCrop')}
                title={isVideo ? t('mediaTrim') : t('mediaCrop')}
                disabled={!nat}
              >
                <Icon name={isVideo ? 'scissors' : 'crop'} size={21} />
              </button>
            </>
          )}
          {tool === 'draw' && (
            <>
              <button type="button" className="me-round" onClick={() => setStrokes((v) => v.slice(0, -1))} disabled={!strokes.length} aria-label={t('mediaUndo')}><Icon name="undo" size={20} /></button>
              <button type="button" className="me-pill on" onClick={() => setTool('')}>{t('mediaDone')}</button>
            </>
          )}
          {tool === 'crop' && (
            <>
              <button type="button" className="me-round" onClick={() => { setTool(''); setCrop(null); replaceBase({ rotate: true }) }} aria-label={t('mediaRotate')} title={t('mediaRotate')}><Icon name="rotate" size={20} /></button>
              <button type="button" className="me-pill on" onClick={doneCrop}>{t('mediaDone')}</button>
            </>
          )}
          {tool === 'trim' && <button type="button" className="me-pill on" onClick={() => setTool('')}>{t('mediaDone')}</button>}
        </div>
      </div>

      <div className="me-stage" ref={stageRef}>
        {src && (
          <div className="me-frame" style={{ width: dw || '100%', height: dh || '100%' }}>
            {isVideo ? (
              <video
                ref={videoRef}
                src={src}
                className="me-media"
                playsInline
                autoPlay
                muted
                loop
                onLoadedMetadata={onMeta}
                onError={() => { if (!nat) { setNat({ w: 720, h: 1280 }); setFailed('mediaNoPreview') } }}
                onTimeUpdate={loop}
                onClick={(e) => { if (!tool) { const v = e.currentTarget; if (v.paused) v.play().catch(() => {}); else v.pause() } }}
              />
            ) : (
              <img src={src} alt="" className="me-media" draggable={false} />
            )}
            <canvas
              ref={canvasRef}
              className={'me-ink' + (tool === 'draw' ? ' drawing' : '')}
              style={{ width: dw, height: dh }}
              onPointerDown={drawDown}
              onPointerMove={drawMove}
              onPointerUp={drawUp}
              onPointerCancel={drawUp}
            />
            {texts.map((x) => (
              <div
                key={x.id}
                className={'me-text' + (x.bg ? ' bg' : '')}
                style={{ left: x.x * dw, top: x.y * dh, fontSize: x.size * dw, color: x.bg ? ink(x.color) : x.color, background: x.bg ? x.color : 'transparent' }}
                onPointerDown={(e) => textDown(e, x)}
                onPointerMove={textMove}
                onPointerUp={textUp}
                onPointerCancel={textUp}
              >
                {x.text}
              </div>
            ))}
            {tool === 'crop' && crop && (
              <div className="me-crop" onPointerMove={cropMove} onPointerUp={cropUp} onPointerCancel={cropUp}>
                <div
                  className="me-crop-box"
                  style={{ left: crop.x * dw, top: crop.y * dh, width: crop.w * dw, height: crop.h * dh }}
                  onPointerDown={(e) => cropDown(e, 'move')}
                >
                  <i className="grid-v" /><i className="grid-h" />
                  {handles.map((h) => <span key={h} className={'me-handle ' + h} onPointerDown={(e) => cropDown(e, h)} />)}
                </div>
              </div>
            )}
          </div>
        )}
        {(working || (!nat && !failed)) && (
          <span className="me-busy">
            <span className="spin" />
            {encoding > 0 && <b className="me-encoding">{t('videoOptimizing', { n: Math.round(encoding * 100) })}</b>}
          </span>
        )}
      </div>

      <div className="me-bottom">
        {tool === 'draw' && (
          <div className="me-palette">
            {BRUSH.map((b, i) => (
              <button key={b} type="button" className={'me-brush' + (brush === i ? ' on' : '')} onClick={() => setBrush(i)} aria-label={'brush ' + (i + 1)}>
                <i style={{ width: 6 + i * 5, height: 6 + i * 5, background: color }} />
              </button>
            ))}
            <span className="me-sep" />
            {COLORS.map((c) => <button key={c} type="button" className={'me-color' + (color === c ? ' on' : '')} style={{ background: c }} onClick={() => setColor(c)} aria-label={c} />)}
          </div>
        )}
        {tool === 'crop' && (
          <div className="me-aspects">
            {ASPECTS.map(([key, ratio]) => (
              <button key={key} type="button" className={'me-chip' + (aspect === key ? ' on' : '')} onClick={() => applyAspect(key, ratio)}>{key === 'free' ? t('mediaFree') : key}</button>
            ))}
          </div>
        )}
        {tool === 'trim' && (
          <div className="me-trim">
            <div className="me-trim-track">
              <i style={{ left: (duration ? (trim[0] / duration) * 100 : 0) + '%', right: (duration ? 100 - (trim[1] / duration) * 100 : 0) + '%' }} />
              <input type="range" min={0} max={duration || 0} step={0.1} value={trim[0]} onChange={(e) => setTrimAt(0, Number(e.target.value))} aria-label="start" />
              <input type="range" min={0} max={duration || 0} step={0.1} value={trim[1]} onChange={(e) => setTrimAt(1, Number(e.target.value))} aria-label="end" />
            </div>
            <div className="me-trim-times"><span>{clock(trim[0])}</span><b>{clock(trim[1] - trim[0])}{maxSeconds ? ' / ' + clock(maxSeconds) : ''}</b><span>{clock(trim[1])}</span></div>
          </div>
        )}
        {!tool && (
          <>
            {(failed || error) && <p className="me-error">{t(failed || error)}</p>}
            {extra}
            {withPrice && (
              <label className="me-price">
                <Icon name="tag" size={18} />
                <input value={price} onChange={(e) => setPrice(e.target.value)} maxLength={40} placeholder={t('storyPrice')} />
              </label>
            )}
            <div className="me-send-row">
              <input
                className="me-caption"
                value={caption}
                onChange={(e) => setCaption(e.target.value)}
                onKeyDown={(e) => { if (e.key === 'Enter') finish() }}
                maxLength={withPrice ? 200 : 1000}
                placeholder={captionPlaceholder || t('mediaCaption')}
                enterKeyHint="send"
              />
              <button type="button" className={'me-send' + (sendLabel ? ' wide' : '')} onClick={finish} disabled={sending || !nat} aria-label={sendLabel || t('aiSend')}>
                {sending ? (
                  progress > 0 && progress < 1 ? <b>{Math.round(progress * 100)}%</b> : <span className="spin light" />
                ) : sendLabel ? <>{sendLabel} <Icon name="arrowRight" size={18} strokeWidth={2.2} /></> : <Icon name="send" size={22} strokeWidth={2.3} />}
              </button>
            </div>
          </>
        )}
      </div>

      {edit && (
        <div className="me-textsheet" onPointerDown={(e) => { if (e.target === e.currentTarget) saveText() }}>
          <div className="me-textsheet-top">
            <button type="button" className={'me-round me-aa' + (edit.bg ? ' on' : '')} onClick={() => setEdit((v) => ({ ...v, bg: !v.bg }))} aria-label={t('mediaBg')} title={t('mediaBg')}>A</button>
            <input type="range" className="me-size" min={0.035} max={0.16} step={0.005} value={edit.size} onChange={(e) => setEdit((v) => ({ ...v, size: Number(e.target.value) }))} aria-label="size" />
            <button type="button" className="me-pill on" onClick={saveText}>{t('mediaDone')}</button>
          </div>
          <textarea
            autoFocus
            rows={3}
            value={edit.text}
            maxLength={160}
            onChange={(e) => setEdit((v) => ({ ...v, text: e.target.value }))}
            placeholder={t('mediaTextPh')}
            className={'me-textinput' + (edit.bg ? ' bg' : '')}
            style={{ color: edit.bg ? ink(edit.color) : edit.color, background: edit.bg ? edit.color : 'transparent', fontSize: Math.min(44, Math.max(18, edit.size * (dw || 360))) }}
          />
          <div className="me-palette">
            {COLORS.map((c) => <button key={c} type="button" className={'me-color' + (edit.color === c ? ' on' : '')} style={{ background: c }} onClick={() => setEdit((v) => ({ ...v, color: c }))} aria-label={c} />)}
          </div>
        </div>
      )}
    </div>,
    document.body
  )
}
