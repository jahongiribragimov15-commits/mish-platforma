'use client'
// v1.2.1: ✎ «Yangi suhbat» ойнаси (Guruh ochish, Kontaktlarim, @username қидируви) ва «Kontaktga saqlash».
import { useEffect, useRef, useState } from 'react'
import { useStore } from '@/lib/store'
import { api } from '@/lib/api'
import { useContacts, loadContacts, saveContact, removeContact } from '@/lib/contacts'
import Icon, { VerifiedTick } from './Icon'
import { Avatar } from './ChatModal'

const CONTACT_ERRORS = {
  contacts_not_ready: 'contactsNotReady', contacts_full: 'contactsFull', too_many: 'errTooMany', bad_input: 'contactBadName',
  not_found: 'chatError', auth: 'errRelogin', not_configured: 'chatNotReady',
}

// Пастдан чиқувчи ойна (чатдаги бошқа ойналар билан бир хил кўриниш).
function Sheet({ className = '', title, onClose, children }) {
  const { t } = useStore()
  return (
    <div className="modal-overlay sheet-overlay" onClick={onClose}>
      <div className={'modal modal-small sheet chat-sheet ' + className} role="dialog" aria-modal="true" aria-label={title} onClick={(e) => e.stopPropagation()}>
        <div className="sheet-grip" aria-hidden="true" />
        <div className="modal-head"><h2>{title}</h2><button type="button" className="modal-close" onClick={onClose} aria-label={t('close')}><Icon name="close" size={20} /></button></div>
        <div className="modal-body">{children}</div>
      </div>
    </div>
  )
}

function ContactRow({ c, onOpen, onEdit }) {
  const { t } = useStore()
  return (
    <div className="contact-row">
      <button type="button" className="contact-main" onClick={() => onOpen(c)}>
        <Avatar photo={c.photo} name={c.name} size={44} />
        <span className="contact-text">
          <strong><span>{c.name}</span>{c.verified && <VerifiedTick size={14} />}</strong>
          <em>{c.username ? '@' + c.username : c.realName || t('chatKindUser')}</em>
        </span>
      </button>
      {onEdit && (
        <button type="button" className="contact-edit" onClick={() => onEdit(c)} aria-label={t('contactEdit')} title={t('contactEdit')}>
          <Icon name="pen" size={18} strokeWidth={2} />
        </button>
      )}
    </div>
  )
}

// ✎ тугмаси: «Guruh ochish», «Kontaktlarim» ва @username орқали янги суҳбат.
export function ComposeSheet({ onClose, onGroup, onStart }) {
  const { t, account, myUid, blockedSet } = useStore()
  const contacts = useContacts()
  const [query, setQuery] = useState('')
  const [found, setFound] = useState({ q: '', results: [], loading: false })
  const [edit, setEdit] = useState(null)
  const inputRef = useRef(null)
  const clean = query.trim()
  const needle = clean.replace(/^@+/, '').toLowerCase()

  useEffect(() => { loadContacts(account, myUid) }, [account, myUid])

  // Сервердаги қидирув — одамлар @username бўйича, дўконлар номи бўйича (чат рўйхатидаги каби).
  useEffect(() => {
    if (needle.length < 2) { setFound({ q: '', results: [], loading: false }); return undefined }
    setFound((f) => ({ ...f, loading: true }))
    let alive = true
    const id = setTimeout(async () => {
      const r = await api('/api/username?q=' + encodeURIComponent(clean), { account })
      if (alive) setFound({ q: clean, results: r.ok ? r.results || [] : [], loading: false })
    }, 350)
    return () => { alive = false; clearTimeout(id) }
  }, [clean]) // eslint-disable-line react-hooks/exhaustive-deps

  const mine = contacts.list.filter((c) => !blockedSet.has(c.uid))
  const shown = needle ? mine.filter((c) => `${c.name} ${c.realName || ''} ${c.username || ''}`.toLowerCase().includes(needle)) : mine
  const saved = new Set(mine.map((c) => c.uid))
  const global = found.results.filter((x) => !blockedSet.has(x.peer) && !(x.kind === 'user' && saved.has(x.peer)))
  const open = (c) => onStart({ kind: 'user', peer: c.uid, name: c.name })

  return (
    <>
    <Sheet className="compose-sheet" title={t('composeTitle')} onClose={onClose}>
      <label className="compose-search">
        <Icon name="search" size={18} strokeWidth={2} />
        <input
          ref={inputRef}
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder={t('chatSearchPh')}
          aria-label={t('chatSearchPh')}
          autoCapitalize="none"
          autoCorrect="off"
          autoComplete="off"
          spellCheck={false}
          enterKeyHint="search"
          maxLength={40}
        />
        {query && <button type="button" className="compose-clear" onClick={() => { setQuery(''); inputRef.current?.focus() }} aria-label={t('close')}><Icon name="close" size={15} strokeWidth={2.2} /></button>}
      </label>

      {!clean && (
        <button type="button" className="compose-act" onClick={onGroup}>
          <span className="compose-ic group"><Icon name="users" size={22} strokeWidth={2} /></span>
          <span className="compose-act-text"><strong>{t('groupNew')}</strong><em>{t('groupNewSub')}</em></span>
          <Icon name="chevron" size={18} className="compose-chev" />
        </button>
      )}

      <div className="compose-sec">
        <span className="compose-ic book"><Icon name="user" size={20} strokeWidth={2} /></span>
        <strong>{t('contactsTitle')}</strong>
        {contacts.loaded && mine.length > 0 && <em>{mine.length}</em>}
      </div>
      <div className="contact-list">
        {!contacts.loaded && <p className="chat-note"><span className="spin" /></p>}
        {contacts.loaded && contacts.error && contacts.error !== 'cache' && !(contacts.error === 'network' && contacts.list.length) && <p className="chat-note">{t(CONTACT_ERRORS[contacts.error] || 'chatError')}</p>}
        {shown.map((c) => <ContactRow key={c.uid} c={c} onOpen={open} onEdit={setEdit} />)}
        {contacts.loaded && !contacts.error && mine.length === 0 && (
          <div className="contact-empty">
            <span className="contact-empty-ic"><Icon name="user" size={26} strokeWidth={1.9} /></span>
            <p>{t('contactsEmpty')}</p>
          </div>
        )}
        {contacts.loaded && mine.length > 0 && needle && shown.length === 0 && <p className="chat-note">{t('contactsNone')}</p>}
      </div>

      {needle.length >= 2 && (
        <>
          <h4 className="chat-sec-title">{t('chatSearchGlobal')}{found.loading && <span className="spin" />}</h4>
          <div className="contact-list">
            {global.map((x) => (
              <ContactRow
                key={x.kind + (x.shopId || x.peer)}
                c={{ uid: x.peer, name: x.name, photo: x.photo, username: x.username, verified: x.verified, realName: t(x.kind === 'shop' ? 'chatKindShop' : 'chatKindUser') }}
                onOpen={() => onStart(x)}
              />
            ))}
            {!found.loading && found.q === clean && global.length === 0 && <p className="chat-note">{t('chatSearchNone')}</p>}
          </div>
        </>
      )}

    </Sheet>
    {edit && <ContactSaveSheet person={edit} onClose={() => setEdit(null)} />}
    </>
  )
}

// «Kontaktga saqlash» / «Kontaktni tahrirlash»: ўзи хоҳлаган исм билан.
export function ContactSaveSheet({ person, onClose }) {
  const { t, account, myUid, showNotice } = useStore()
  const contacts = useContacts()
  const existing = contacts.byUid[person.uid]
  const [name, setName] = useState(existing?.name || person.realName || person.name || '')
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')

  useEffect(() => { loadContacts(account, myUid) }, [account, myUid])

  const save = async (e) => {
    e.preventDefault()
    const clean = name.replace(/\s+/g, ' ').trim()
    if (busy || !clean) return
    setBusy(true)
    setErr('')
    const r = await saveContact(account, myUid, {
      uid: person.uid, name: clean, photo: person.photo || '', username: person.username || '',
      realName: person.realName || person.name || '', verified: !!person.verified,
    })
    setBusy(false)
    if (!r.ok) { setErr(CONTACT_ERRORS[r.error] || 'chatError'); return }
    showNotice(t(existing ? 'contactUpdated' : 'contactSaved'))
    onClose()
  }

  const remove = async () => {
    if (busy) return
    setBusy(true)
    const r = await removeContact(account, myUid, person.uid)
    setBusy(false)
    if (!r.ok) { setErr(CONTACT_ERRORS[r.error] || 'chatError'); return }
    showNotice(t('contactRemoved'))
    onClose()
  }

  return (
    <Sheet className="contact-sheet" title={t(existing ? 'contactEdit' : 'contactSave')} onClose={onClose}>
      <form className="contact-form" onSubmit={save}>
        <div className="contact-who">
          <Avatar photo={person.photo} name={name || person.name} size={64} />
          <span>
            <strong>{person.realName || person.name || 'MIŞ'}</strong>
            {person.username && <em>@{person.username}</em>}
          </span>
        </div>
        <label className="field">
          <span className="field-label">{t('contactName')}</span>
          <input value={name} onChange={(e) => setName(e.target.value)} placeholder={t('contactNamePh')} maxLength={64} autoFocus enterKeyHint="done" />
        </label>
        {err && <p className="form-error">{t(err)}</p>}
        <button type="submit" className="btn btn-primary contact-save" disabled={busy || !name.trim()}>
          {busy ? <span className="spin light sm" /> : <Icon name="check" size={18} strokeWidth={2.4} />} {t(existing ? 'contactUpdate' : 'contactSave')}
        </button>
        {existing && (
          <button type="button" className="btn btn-ghost contact-del" onClick={remove} disabled={busy}>
            <Icon name="trash" size={17} /> {t('contactDelete')}
          </button>
        )}
      </form>
    </Sheet>
  )
}
