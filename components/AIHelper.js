'use client'
import { useEffect, useRef, useState } from 'react'
import { useStore } from '@/lib/store'
import { localize } from '@/lib/translit'
import { parseQuery, searchListings, hasCriteria } from '@/lib/ai'
import { StarsDisplay } from './Stars'
import { carTitle, isGoods } from '@/lib/categories'

function formatPrice(price, currency) {
  if (price === null || price === undefined || price === '') return ''
  const n = Number(price)
  const s = Number.isNaN(n) ? String(price) : n.toLocaleString('ru-RU').replace(/\u00A0/g, ' ')
  return currency === '$' ? `$${s}` : `${s} so'm`
}

export default function AIHelper({ open, setOpen, onOpenAdd, onOpenReviews }) {
  const { t, lang, listings, professions, getRating, incCall } = useStore()
  const [input, setInput] = useState('')
  const [listening, setListening] = useState(false)
  const [messages, setMessages] = useState([{ id: 'w', role: 'ai', kind: 'welcome' }])
  const bodyRef = useRef(null)
  const recRef = useRef(null)
  const panelRef = useRef(null)

  // Очиқ пайтда орқа саҳифа қимирламайди; iPhone клавиатураси чиққанда ойна кўринадиган майдонга мослашади.
  useEffect(() => {
    if (!open) return
    const prev = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    const vv = window.visualViewport
    const fit = () => {
      const el = panelRef.current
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
  }, [open])

  useEffect(() => {
    if (bodyRef.current) bodyRef.current.scrollTop = bodyRef.current.scrollHeight
  }, [messages, open])

  const send = (text) => {
    const q = (text !== undefined ? text : input).trim()
    if (!q) return
    const parsed = parseQuery(q, professions)
    let res = { exact: [], close: [] }
    if (hasCriteria(parsed)) res = searchListings(listings, parsed)
    const found = res.exact.length > 0
    setMessages((m) => [
      ...m,
      { id: 'u' + Date.now(), role: 'user', text: q },
      { id: 'a' + Date.now(), role: 'ai', kind: 'results', found, listings: found ? res.exact : res.close, parsed },
    ])
    setInput('')
  }

  const startVoice = () => {
    const SR = typeof window !== 'undefined' && (window.SpeechRecognition || window.webkitSpeechRecognition)
    if (!SR) { alert(t('aiVoiceUnsupported')); return }
    const rec = new SR()
    rec.lang = 'uz-UZ'
    rec.interimResults = false
    rec.maxAlternatives = 1
    rec.onstart = () => setListening(true)
    rec.onend = () => setListening(false)
    rec.onerror = () => setListening(false)
    rec.onresult = (e) => {
      const text = e.results[0][0].transcript
      setInput(text)
      send(text)
    }
    recRef.current = rec
    rec.start()
  }

  const quick = [t('quick1'), t('quick2'), t('quick3'), t('quick4')]

  return (
    <>
      <button className={'ai-fab' + (open ? ' hidden' : '')} onClick={() => setOpen(true)} aria-label={t('aiTitle')}>
        <span className="ai-fab-ic">🤖</span>
        <span className="ai-fab-text">AI</span>
      </button>

      {open && (
        <div className="ai-panel" ref={panelRef} role="dialog" aria-modal="true">
          <div className="ai-head">
            <button type="button" className="full-back" onClick={() => setOpen(false)}>← {t('back')}</button>
            <div className="ai-head-title">
              <span className="ai-bot">🤖</span>
              <div>
                <strong>{t('aiTitle')}</strong>
                <span className="ai-online">● online</span>
              </div>
            </div>
            <button type="button" className="full-close" onClick={() => setOpen(false)}>{t('close')} ✕</button>
          </div>

          <div className="ai-body" ref={bodyRef}>
            {messages.map((m) => {
              if (m.role === 'user') {
                return <div className="msg user" key={m.id}>{m.text}</div>
              }
              if (m.kind === 'welcome') {
                return <div className="msg ai" key={m.id}>{t('aiWelcome')}</div>
              }
              return (
                <div className="msg ai" key={m.id}>
                  <p>{m.found
                    ? `${m.listings.length} ${t('aiFound')}`
                    : (m.listings.length ? t('aiNotFound') : t('aiEmpty'))}</p>
                  {m.listings.length > 0 && (
                    <div className="ai-results">
                      {m.listings.map((l) => {
                        const r = getRating(l.id)
                        return (
                          <div className="ai-result-card" key={l.id}>
                            <div className="ai-result-head">
                              <span className={'type-dot ' + (l.type === 'house' ? 'house' : l.type === 'employer' ? 'employer' : 'work')} />
                              <strong>{l.type === 'auto' ? carTitle(l) : isGoods(l.type) ? l.profession : localize(l.name, lang)}</strong>
                              {l.urgent && <span className="badge badge-urgent sm">🔥</span>}
                            </div>
                            <div className="ai-result-meta">
                              {localize(l.district, lang)}, {localize(l.region, lang)}
                              {l.type === 'house' ? ` · ${l.rooms} ${t('roomsWord')}` : l.profession && !isGoods(l.type) ? ` · ${localize(l.profession, lang)}` : ''}
                            </div>
                            <div className="ai-result-foot">
                              <span className="ai-price">{formatPrice(l.price, l.currency)}</span>
                              {r.count > 0 && <span className="ai-rating"><StarsDisplay value={r.avg} size={12} /> {r.avg}</span>}
                            </div>
                            <div className="ai-result-actions">
                              <a className="btn btn-call sm" href={`tel:${String(l.phone || '').replace(/\s/g, '')}`} onClick={() => incCall(l.id)}>📞</a>
                              <a className="btn btn-tg sm" href={`https://t.me/${String(l.telegram || '').replace(/^@/, '')}`} target="_blank" rel="noreferrer">✈️</a>
                              <button className="btn btn-ghost sm" onClick={() => onOpenReviews(l)}>⭐</button>
                            </div>
                          </div>
                        )
                      })}
                    </div>
                  )}
                  <button className="btn btn-primary btn-ai" onClick={() => onOpenAdd()}>+ {t('postNow')}</button>
                </div>
              )
            })}
          </div>

          <div className="ai-quick">
            {quick.map((q) => (
              <button key={q} className="quick-btn" onClick={() => send(q)}>{q}</button>
            ))}
          </div>

          <div className="ai-input">
            <input
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => { if (e.key === 'Enter') send() }}
              placeholder={listening ? t('aiListening') : t('aiPlaceholder')}
            />
            <button className={'mic-btn' + (listening ? ' on' : '')} onClick={startVoice} aria-label="voice">🎤</button>
            <button className="send-btn" onClick={() => send()} aria-label={t('aiSend')}>➤</button>
          </div>
        </div>
      )}
    </>
  )
}
