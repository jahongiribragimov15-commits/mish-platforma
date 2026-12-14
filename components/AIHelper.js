'use client'
import { useEffect, useRef, useState } from 'react'
import { useStore } from '@/lib/store'
import { localize } from '@/lib/translit'
import { parseQuery, hasCriteria } from '@/lib/ai'
import { useFullScreen } from '@/lib/useFullScreen'
import { compressImage } from '@/lib/image'
import { formatPrice } from '@/lib/format'
import { carTitle, isGoods } from '@/lib/categories'
import TypeIcon from './TypeIcon'
import { fromRow } from '@/lib/fromRow'
import { listingQuery } from '@/lib/useListings'
import { api } from '@/lib/api'
import { useVoiceInput } from '@/lib/useVoiceInput'
import Icon from './Icon'
import { SafetySheet } from './SafetyActions'
import VerifiedBadge, { ShopName } from './VerifiedBadge'

const ERRORS = { ai_key: 'aiKeyError', ai_not_configured: 'aiNoKey', ai_busy: 'aiBusy' }

// AI ишламаса — платформадан оддий қидирув (серверда).
async function localSearch(q, professions) {
  const p = parseQuery(q, professions)
  if (!hasCriteria(p)) return []
  const strict = { type: p.type, region: p.region, district: p.district, profession: p.profession, rent: p.rentType, roomsMin: p.rooms, priceMax: p.budget, priceMin: p.budgetMin, cur: p.currency, urgent: p.urgent }
  for (const params of [strict, { type: p.type, region: p.region }]) {
    const r = await api('/api/listings?' + listingQuery(params))
    if (r.ok && r.listings.length) return r.listings.slice(0, 6)
  }
  return []
}

// AI Ёрдамчи — Groq ёки Gemini (/api/ai/chat).
// open: true, { text } — дарҳол шу савол юборилади, { listen: true } — дарҳол микрофон ёқилади.
export default function AIHelper({ open, onClose }) {
  const { t, lang, professions, decorate, incCall, openChat, myUid } = useStore()
  const [input, setInput] = useState('')
  const [note, setNote] = useState('')
  const [busy, setBusy] = useState(false)
  const [messages, setMessages] = useState([])
  const [photo, setPhoto] = useState('')
  const [flag, setFlag] = useState(null) // шикоят қилинаётган жавоб
  const fileRef = useRef(null)
  const bodyRef = useRef(null)
  const panelRef = useRef(null)

  useFullScreen(panelRef, open)

  useEffect(() => {
    if (bodyRef.current) bodyRef.current.scrollTop = bodyRef.current.scrollHeight
  }, [messages, busy, open])

  const send = async (text) => {
    const typed = (text !== undefined ? text : input).trim()
    const q = typed || (photo ? t('aiImagePrompt') : '')
    if (!q || busy) return
    setNote('')
    const history = [...messages, { id: 'u' + Date.now(), role: 'user', text: q, image: photo }]
    setMessages(history)
    setInput('')
    setPhoto('')
    setBusy(true)
    let answer
    const withImage = history.filter((m) => m.image).pop()
    try {
      const res = await fetch('/api/ai/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ lang, messages: history.filter((m) => !m.failed).map((m) => ({ role: m.role, text: m.text, ...(m === withImage ? { image: m.image } : {}) })) }),
      })
      const j = await res.json()
      if (!j.ok) throw Object.assign(new Error(j.error), { reason: j.reason })
      answer = { text: j.reply, results: (j.listings || []).map(fromRow) }
    } catch (e) {
      const list = (await localSearch(q, professions).catch(() => [])).map(fromRow)
      answer = {
        failed: true,
        // Аниқ сабаб фойдаланувчига кўрсатилади.
        text: t(ERRORS[e.message] || 'aiFailed') + (e.reason ? '\n' + t('aiReason') + ': ' + e.reason : '') + (list.length ? '\n\n' + t('aiLocalResults') : ''),
        results: list,
      }
    }
    setBusy(false)
    setMessages((m) => [...m, { id: 'a' + Date.now(), role: 'ai', question: q, ...answer }])
  }

  const pickImage = async (file) => {
    if (!file) return
    try { setPhoto(await compressImage(file, { maxSide: 1024 })) } catch { alert(t('photoError')) }
  }

  const voice = useVoiceInput({ lang, onText: (text) => send(text), onError: setNote })
  const listening = voice.state === 'listening'
  const startVoice = () => { setNote(''); voice.toggle() }

  // Бош саҳифадаги қидирувдан очилганда: тайёр савол ёки микрофон билан.
  useEffect(() => {
    if (!open) { voice.cancel(); setNote(''); return }
    if (open.text) send(open.text)
    else if (open.listen) startVoice()
  }, [open]) // eslint-disable-line react-hooks/exhaustive-deps

  if (!open) return null

  const title = (l) => (l.type === 'auto' ? carTitle(l) : isGoods(l.type) || l.type === 'service' ? l.profession : l.type === 'house' ? `${l.rooms} ${t('roomsWord')} ${t('houseWord')}` : localize(l.profession || l.name, lang))
  const quick = [t('aiBudgetQuick'), t('quick1'), t('quick2'), t('aiQuickCar'), t('aiQuickBiz')]

  return (
    <div className="ai-panel" ref={panelRef} role="dialog" aria-modal="true">
      <div className="ai-head">
        <button type="button" className="full-back" onClick={onClose}>← {t('back')}</button>
        <div className="ai-head-title ai-head-sticker"><span className="ai-orb sm"><Icon name="sparkle" size={18} /></span><strong>{t('hubAI')}</strong></div>
        <button type="button" className="full-close" onClick={onClose} aria-label={t('close')}>✕</button>
      </div>

      <div className="ai-body" ref={bodyRef}>
        <div className="ai-hello">
          <span className="ai-orb"><Icon name="sparkle" size={30} /></span>
          <div className="msg ai">{t('aiHello')}</div>
        </div>
        {messages.map((m) => {
          if (m.role === 'user') return <div className="msg user" key={m.id}>{m.image && <img loading="lazy" decoding="async" className="msg-img" src={m.image} alt="" />}{m.text}</div>
          const found = (m.results || []).map(decorate).filter((l) => !l.hidden)
          return (
            <div className="msg ai" key={m.id}>
              <div className="msg-text">{m.text.replace(/\*\*/g, '')}</div>
              {found.length > 0 && (
                <div className="ai-results">
                  {found.map((l) => (
                    <div className="ai-result-card" key={l.id}>
                      <div className="ai-result-head"><TypeIcon type={l.type} size={24} /><a href={'/listing/' + l.id}><strong>{title(l)}</strong></a></div>
                      <div className="ai-result-meta">{localize(l.district, lang)}, {localize(l.region, lang)}</div>
                      {l.verified && <VerifiedBadge />}
                      {l.shop && <a className="card-shop" href={'/shop/' + l.shop.slug}><ShopName shop={l.shop} as="span" prefix="🏪 " /></a>}
                      <div className="ai-result-foot"><span className="ai-price">{l.type === 'service' && !l.price ? t('priceNegotiable') : formatPrice(l.price, l.currency)}</span></div>
                      <div className="ai-result-actions">
                        <a className="btn btn-call sm" href={`tel:${String(l.phone || '').replace(/\s/g, '')}`} onClick={() => incCall(l.id)}>📞 {t('call')}</a>
                        {l.ownerKey !== myUid && (
                          <button type="button" className="btn btn-ghost sm" onClick={() => { onClose(); openChat({ listingId: l.id, peer: l.ownerKey, title: title(l), peerName: l.name }) }}>💬</button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
              {!m.failed && (
                <button type="button" className="ai-flag" onClick={() => setFlag(m)} disabled={m.reported}>
                  <Icon name={m.reported ? 'check' : 'flag'} size={14} /> {t(m.reported ? 'aiReported' : 'reportBtn')}
                </button>
              )}
            </div>
          )
        })}
        {busy && <div className="msg ai typing">✨ {t('aiThinking')}</div>}
      </div>

      <div className="ai-quick">
        {quick.map((q) => <button key={q} type="button" className="quick-btn" onClick={() => send(q)}>{q}</button>)}
      </div>

      {photo && (
        <div className="ai-attach">
          <img loading="lazy" decoding="async" src={photo} alt="" />
          <button type="button" className="btn btn-ghost sm" onClick={() => setPhoto('')}>✕</button>
        </div>
      )}

      {note && <p className="ai-note" role="status">{t(note)}</p>}
      <div className="ai-input">
        <button type="button" className="mic-btn" onClick={() => fileRef.current?.click()} aria-label={t('aiPhoto')} title={t('aiPhoto')}><Icon name="camera" size={21} /></button>
        <input ref={fileRef} type="file" accept="image/*" hidden onChange={(e) => { pickImage(e.target.files?.[0]); e.target.value = '' }} />
        <input
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={(e) => { if (e.key === 'Enter') send() }}
          placeholder={listening ? t('aiListening') : voice.state === 'working' ? t('aiVoiceWorking') : t('aiAsk')}
          maxLength={2000}
        />
        <button type="button" className={'mic-btn' + (listening ? ' on' : '')} onClick={startVoice} disabled={busy || voice.state === 'working'} aria-label={listening ? t('aiVoiceStop') : t('aiVoice')}>{voice.state === 'working' ? <span className="spin" /> : <Icon name={listening ? 'stop' : 'mic'} size={21} />}</button>
        <button type="button" className="send-btn" onClick={() => send()} disabled={busy} aria-label={t('aiSend')}><Icon name="send" size={20} strokeWidth={2.4} /></button>
      </div>

      {flag && (
        <SafetySheet
          mode="report"
          type="ai"
          context={{ place: 'chat', question: flag.question, answer: flag.text }}
          onReported={() => setMessages((list) => list.map((x) => (x.id === flag.id ? { ...x, reported: true } : x)))}
          onClose={() => setFlag(null)}
        />
      )}
    </div>
  )
}
