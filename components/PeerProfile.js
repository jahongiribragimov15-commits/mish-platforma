'use client'
// v1.7: суҳбатдош профили — чат тепасидаги исм босилганда очилади.
import { useEffect, useMemo, useState } from 'react'
import Link from 'next/link'
import { useStore } from '@/lib/store'
import { api } from '@/lib/api'
import { readLocal, keepPeer } from '@/lib/localdb'
import { useContacts } from '@/lib/contacts'
import Icon, { VerifiedTick } from './Icon'
import SocialLinks from './SocialLinks'
import AudioPlayer from './AudioPlayer'
import { UsernameChip } from './UsernameField'
import { ContactSaveSheet } from './ContactSheets'
import { Avatar } from './ChatModal'

const clockOf = (d) => d.toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' })
const dateOf = (v) => new Date(v).toLocaleDateString('ru-RU', { day: '2-digit', month: '2-digit' })

// Кэшдаги эски «онлайн» ҳолати ҳақиқатга ўхшаб қолмасин — 5 дақиқадан кейин вақти кўрсатилади.
const isOnline = (p) => !!p?.online && Date.now() - p.at < 300000

// «onlayn», «5 daqiqa oldin…», «bugun 14:20…», «kecha 09:10…», «12.12.2026…».
function seenText(t, p) {
  if (!p) return ''
  if (isOnline(p)) return t('peerOnline')
  const d = new Date(p.at)
  const ago = Math.round((Date.now() - p.at) / 60000)
  if (ago < 60) return t('peerSeenMin', { n: Math.max(1, ago) })
  if (d.toDateString() === new Date().toDateString()) return t('peerSeenToday', { time: clockOf(d) })
  if (d.toDateString() === new Date(Date.now() - 86400000).toDateString()) return t('peerSeenYesterday', { time: clockOf(d) })
  return t('peerSeenDate', { date: d.toLocaleDateString('ru-RU') })
}

export default function PeerProfile({ listingId, peer, name, data, title, contactable, messages, blocked, onCall, onSafety, onUnblock, onOpenImage, onJump, onLeave, onClose }) {
  const { t, account, myUid } = useStore()
  const contact = useContacts().byUid[peer] || null
  const [info, setInfo] = useState(null)
  const [failed, setFailed] = useState(false)
  const [tab, setTab] = useState('')
  const [risk, setRisk] = useState(false)
  const [edit, setEdit] = useState(false)

  useEffect(() => {
    let alive = true
    let fresh = false
    const key = `peer:${listingId}|${peer}`
    readLocal(myUid, key).then((old) => { if (alive && !fresh && old) setInfo(old) })
    api(`/api/chat/peer?listing=${encodeURIComponent(listingId)}&peer=${encodeURIComponent(peer)}`, { account }).then((r) => {
      if (!alive) return
      if (!r.ok) { setFailed(true); return }
      fresh = true
      const next = { presence: r.presence, listings: r.listings, total: r.total, shop: r.shop }
      setInfo(next)
      if (!blocked) keepPeer(myUid, listingId + '|' + peer, next)
    })
    return () => { alive = false }
  }, [listingId, peer, myUid]) // eslint-disable-line react-hooks/exhaustive-deps

  // Умумий медиа — шу чатнинг юкланган хабарларидан (алоҳида сўров йўқ), янгиси биринчи.
  const media = useMemo(() => {
    const list = [...(messages || [])].reverse()
    return {
      photo: list.filter((m) => ['image', 'video'].includes(m.media?.kind)),
      voice: list.filter((m) => m.voiceUrl),
      place: list.filter((m) => m.card?.type === 'location'),
      file: list.filter((m) => m.media?.kind === 'file'),
    }
  }, [messages])
  const tabs = [['photo', 'image', 'peerPhotos'], ['voice', 'mic', 'peerVoices'], ['place', 'pin', 'peerPlaces'], ['file', 'file', 'kindFile']].filter(([k]) => media[k].length)
  const active = tabs.some(([k]) => k === tab) ? tab : tabs[0]?.[0]
  const shop = info?.shop || (data?.kind === 'shop' && data.slug ? { slug: data.slug, name: data.name, logo: data.photo, verified: data.verified } : null)
  const seen = seenText(t, info?.presence)

  return (
    <>
      <div className="modal-overlay sheet-overlay" onClick={onClose}>
        <div className="modal modal-small sheet chat-sheet pp" role="dialog" aria-modal="true" aria-label={name} onClick={(e) => e.stopPropagation()}>
          <div className="sheet-grip" aria-hidden="true" />
          <button type="button" className="modal-close pp-x" onClick={onClose} aria-label={t('close')}><Icon name="close" size={20} /></button>
          <div className="modal-body pp-body">
            <div className="pp-head">
              {data?.photo
                ? <button type="button" className="pp-ava" onClick={() => onOpenImage(data.photo)} aria-label={name}><Avatar photo={data.photo} name={name} size={104} /></button>
                : <span className="pp-ava"><Avatar name={name} size={104} /></span>}
              <h2><span>{name}</span>{data?.verified && <VerifiedTick size={20} />}</h2>
              {seen && <p className={'pp-seen' + (isOnline(info.presence) ? ' on' : '')}>{seen}</p>}
              {contact && data?.name && contact.name !== data.name && <p className="pp-real">{data.name}</p>}
              {data?.username && <UsernameChip username={data.username} />}
              {title && <p className="pp-about">{title}</p>}
              {contactable && (
                <button type="button" className="pp-contact" onClick={() => setEdit(true)}>
                  <Icon name={contact ? 'pen' : 'user'} size={17} strokeWidth={2} /> {t(contact ? 'contactEdit' : 'contactSave')}
                </button>
              )}
            </div>

            <div className="pp-acts">
              <button type="button" onClick={() => onCall('audio')} disabled={blocked}><Icon name="phone" size={22} strokeWidth={2} /><span>{t('peerCall')}</span></button>
              <button type="button" onClick={() => onCall('video')} disabled={blocked}><Icon name="video" size={23} strokeWidth={1.9} /><span>{t('peerVideo')}</span></button>
              <button type="button" className="danger" onClick={() => setRisk((v) => !v)} aria-expanded={risk}><Icon name="block" size={22} strokeWidth={2} /><span>{t('peerRisk')}</span></button>
            </div>
            {risk && (
              <div className="pp-risk">
                <button type="button" onClick={() => (blocked ? onUnblock() : onSafety('block'))}><Icon name="block" size={18} /> {t(blocked ? 'unblock' : 'blockBtn')}</button>
                <button type="button" onClick={() => onSafety('report')}><Icon name="flag" size={18} /> {t('reportBtn')}</button>
              </div>
            )}

            {data?.socials && <SocialLinks {...data.socials} size={40} labels />}

            {shop && (
              <Link className="pp-shop" href={'/shop/' + shop.slug} onClick={onLeave}>
                {shop.logo ? <img src={shop.logo} alt="" loading="lazy" decoding="async" /> : <span className="pp-shop-ph"><Icon name="store" size={24} /></span>}
                <span className="pp-shop-text"><em>{t('peerShop')}</em><strong>{shop.name}{shop.verified && <VerifiedTick size={15} />}</strong></span>
                <Icon name="chevron" size={19} />
              </Link>
            )}

            {info?.listings?.length > 0 && (
              <section className="pp-sec">
                <h3>{t('peerListings')} <b>{info.total}</b></h3>
                <div className="pp-cards">
                  {info.listings.map((l) => (
                    <Link key={l.id} className="pp-card" href={'/listing/' + l.id} onClick={onLeave}>
                      {l.image ? <img src={l.image} alt="" loading="lazy" decoding="async" /> : <span className="pp-card-ph"><Icon name="tag" size={24} /></span>}
                      <strong>{l.title}</strong>
                      <em>{l.price}</em>
                    </Link>
                  ))}
                </div>
              </section>
            )}
            {!info && !failed && <p className="pp-wait"><span className="spin" /></p>}

            <section className="pp-sec">
              <h3>{t('peerMedia')}</h3>
              {tabs.length === 0 ? <p className="pp-none">{t('peerMediaNone')}</p> : (
                <>
                  <div className="pp-tabs" role="tablist">
                    {tabs.map(([k, icon, label]) => (
                      <button key={k} type="button" role="tab" aria-selected={active === k} onClick={() => setTab(k)}><Icon name={icon} size={16} /> {t(label)} <b>{media[k].length}</b></button>
                    ))}
                  </div>
                  {active === 'photo' && (
                    <div className="pp-grid">
                      {media.photo.map((m) => (m.media.kind === 'image' ? (
                        <button key={m.id} type="button" onClick={() => onOpenImage(m.media.url)} aria-label={t('kindPhoto')}><img src={m.media.url} alt="" loading="lazy" decoding="async" /></button>
                      ) : (
                        <button key={m.id} type="button" onClick={() => onJump(m.id)} aria-label={t('kindVideo')}><video src={m.media.url + '#t=0.1'} muted playsInline preload="metadata" /><span className="pp-play"><Icon name="play" size={20} /></span></button>
                      )))}
                    </div>
                  )}
                  {active === 'voice' && (
                    <div className="pp-list">
                      {media.voice.map((m) => <div key={m.id} className="pp-voice"><AudioPlayer src={m.voiceUrl} seconds={m.voiceSeconds} peaks={m.voicePeaks} decode /><small>{dateOf(m.at)}</small></div>)}
                    </div>
                  )}
                  {(active === 'place' || active === 'file') && (
                    <div className="pp-list">
                      {media[active].map((m) => (
                        <button key={m.id} type="button" className="pp-row" onClick={() => onJump(m.id)}>
                          <Icon name={active === 'place' ? 'pin' : 'file'} size={20} />
                          <span>{active === 'place' ? m.card.label || t('locLabel') : m.media.name || t('kindFile')}</span>
                          <small>{dateOf(m.at)}</small>
                        </button>
                      ))}
                    </div>
                  )}
                </>
              )}
            </section>
          </div>
        </div>
      </div>
      {edit && (
        <ContactSaveSheet
          person={{ uid: peer, name: data?.name || name, realName: data?.name || name, photo: data?.photo || '', username: data?.username || '', verified: !!data?.verified }}
          onClose={() => setEdit(false)}
        />
      )}
    </>
  )
}
