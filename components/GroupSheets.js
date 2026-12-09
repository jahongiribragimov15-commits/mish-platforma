'use client'
import { useEffect, useState } from 'react'
import { useStore } from '@/lib/store'
import { api } from '@/lib/api'
import { compressImage } from '@/lib/image'
import Icon, { VerifiedTick } from './Icon'
import { Avatar } from './ChatModal'

export const GROUP_ERRORS = {
  groups_not_ready: 'groupsNotReady', too_many: 'errTooMany', banned: 'errBanned', bad_input: 'groupBadInput',
  group_full: 'groupFull', nobody_added: 'groupNobody', forbidden: 'chatError', not_found: 'chatError', auth: 'errRelogin',
}

// Гуруҳ расми: 256 px, ≈40 КБ — базада сақланади (Storage шарт эмас).
const shrink = (file) => compressImage(file, { maxSide: 256, maxBytes: 40 * 1024, quality: 0.8 })

// @username орқали дўстларни қўшиш: ёзганда таклифлар чиқади, «Qo'shish» билан аниқ ном ҳам қўшилади.
function MemberAdder({ value, onChange }) {
  const { t, account } = useStore()
  const [text, setText] = useState('')
  const [hits, setHits] = useState([])
  const handle = text.trim().replace(/^@+/, '').toLowerCase()

  useEffect(() => {
    if (handle.length < 3 || !/^[a-z0-9_]+$/.test(handle)) { setHits([]); return undefined }
    let alive = true
    const id = setTimeout(async () => {
      const r = await api('/api/username?q=' + encodeURIComponent('@' + handle), { account })
      if (alive) setHits(r.ok ? (r.results || []).filter((x) => x.kind === 'user' && x.username) : [])
    }, 300)
    return () => { alive = false; clearTimeout(id) }
  }, [handle]) // eslint-disable-line react-hooks/exhaustive-deps

  const add = (x) => {
    const name = String(x.username || '').toLowerCase()
    if (!/^[a-z0-9_]{3,32}$/.test(name) || value.some((v) => v.username === name)) { setText(''); return }
    onChange([...value, { username: name, name: x.name || '@' + name, photo: x.photo || '' }])
    setText('')
    setHits([])
  }

  return (
    <div className="grp-adder">
      <form className="grp-adder-row" onSubmit={(e) => { e.preventDefault(); add({ username: handle }) }}>
        <span className="grp-at">@</span>
        <input
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder={t('groupAddPh')}
          aria-label={t('groupAddPh')}
          autoCapitalize="none"
          autoCorrect="off"
          autoComplete="off"
          spellCheck={false}
          maxLength={33}
        />
        <button type="submit" className="btn btn-primary sm" disabled={handle.length < 3}>{t('groupAdd')}</button>
      </form>
      {hits.length > 0 && (
        <div className="grp-hits">
          {hits.slice(0, 5).map((x) => (
            <button key={x.peer} type="button" className="grp-hit" onClick={() => add(x)}>
              <Avatar photo={x.photo} name={x.name} size={34} />
              <span><strong>{x.name}{x.verified && <VerifiedTick size={13} />}</strong><em>@{x.username}</em></span>
              <Icon name="plus" size={18} strokeWidth={2.4} />
            </button>
          ))}
        </div>
      )}
      {value.length > 0 && (
        <div className="grp-chips">
          {value.map((m) => (
            <span key={m.username} className="grp-chip">
              <Avatar photo={m.photo} name={m.name} size={24} />
              <span>@{m.username}</span>
              <button type="button" onClick={() => onChange(value.filter((v) => v.username !== m.username))} aria-label={t('delete')}><Icon name="close" size={14} strokeWidth={2.4} /></button>
            </span>
          ))}
        </div>
      )}
    </div>
  )
}

function PhotoPick({ photo, name, onPick, disabled }) {
  const { t, showNotice } = useStore()
  return (
    <label className={'grp-photo' + (disabled ? ' off' : '')}>
      {photo ? <img src={photo} alt="" /> : <span className="grp-photo-ph"><Icon name="camera" size={28} /></span>}
      {!disabled && <em>{t(photo ? 'groupPhotoChange' : 'groupPhoto')}</em>}
      {!disabled && (
        <input type="file" accept="image/*" hidden onChange={async (e) => {
          const f = e.target.files?.[0]
          e.target.value = ''
          if (!f) return
          try { onPick(await shrink(f)) } catch { showNotice(t('photoError'), 'error') }
        }} />
      )}
      <span className="sr-only">{name}</span>
    </label>
  )
}

// ➕ Guruh ochish: ном, расм ва @username орқали аъзолар.
export function GroupCreateSheet({ onClose, onCreated }) {
  const { t, account, showNotice } = useStore()
  const [name, setName] = useState('')
  const [photo, setPhoto] = useState('')
  const [members, setMembers] = useState([])
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')

  const create = async (e) => {
    e.preventDefault()
    if (busy || !name.trim()) return
    setBusy(true)
    setErr('')
    const r = await api('/api/groups', { account, method: 'POST', body: { name: name.trim(), photo, usernames: members.map((m) => m.username) } })
    setBusy(false)
    if (!r.ok) { setErr(GROUP_ERRORS[r.error] || 'chatError'); return }
    if (members.length && r.added < members.length) showNotice(t('groupSomeSkipped', { n: members.length - r.added }), 'error')
    else showNotice(t('groupCreated'))
    onCreated(r.group)
  }

  return (
    <div className="modal-overlay sheet-overlay" onClick={onClose}>
      <div className="modal modal-small sheet chat-sheet grp-sheet" role="dialog" aria-modal="true" aria-label={t('groupNew')} onClick={(e) => e.stopPropagation()}>
        <div className="sheet-grip" aria-hidden="true" />
        <div className="modal-head"><h2>➕ {t('groupNew')}</h2><button type="button" className="modal-close" onClick={onClose} aria-label={t('close')}><Icon name="close" size={20} /></button></div>
        <div className="modal-body">
          <form className="grp-form" onSubmit={create}>
            <div className="grp-top">
              <PhotoPick photo={photo} name={name} onPick={setPhoto} />
              <label className="field grp-name">
                <span className="field-label">{t('groupName')}</span>
                <input value={name} onChange={(e) => setName(e.target.value)} maxLength={64} placeholder={t('groupNamePh')} autoFocus />
              </label>
            </div>
            <span className="field-label">{t('groupMembers')}</span>
          </form>
          <MemberAdder value={members} onChange={setMembers} />
          <p className="field-hint">{t('groupMembersHint')}</p>
          {err && <p className="form-error">{t(err)}</p>}
          <button type="button" className="btn btn-primary grp-go" disabled={busy || !name.trim()} onClick={create}>
            {busy ? <span className="spin light" /> : <><Icon name="users" size={18} /> {t('groupCreateBtn')}</>}
          </button>
        </div>
      </div>
    </div>
  )
}

// Гуруҳ ҳақида: аъзолар, одам қўшиш, ном/расм (эгаси), гуруҳдан чиқиш.
export function GroupInfoSheet({ group, myUid, onClose, onChanged, onLeft, onVoice }) {
  const { t, account, showNotice } = useStore()
  const [members, setMembers] = useState([])
  const [name, setName] = useState(group?.name || '')
  const [busy, setBusy] = useState(false)
  const owner = group?.myRole === 'owner'

  const patch = async (body, okText) => {
    if (busy) return null
    setBusy(true)
    const r = await api('/api/groups', { account, method: 'PATCH', body: { id: group.id, ...body } })
    setBusy(false)
    if (!r.ok) { showNotice(t(GROUP_ERRORS[r.error] || 'chatError', { n: r.limit || 50 }), 'error'); return null }
    if (okText) showNotice(t(okText, { n: r.added || 0 }))
    return r
  }

  const addMembers = async () => {
    if (!members.length) return
    if (await patch({ action: 'add', usernames: members.map((m) => m.username) }, 'groupAddedN')) { setMembers([]); onChanged() }
  }
  const leave = async () => {
    if (!window.confirm(t('groupLeaveAsk'))) return
    if (await patch({ action: 'leave' }, 'groupLeftDone')) onLeft()
  }
  const remove = async (m) => {
    if (!window.confirm(t('groupRemoveAsk', { name: m.name }))) return
    if (await patch({ action: 'remove', uid: m.uid })) onChanged()
  }
  const rename = async () => {
    const v = name.trim()
    if (!v || v === group.name) return
    if (await patch({ action: 'rename', name: v }, 'groupSaved')) onChanged()
  }
  const setPhoto = async (photo) => { if (await patch({ action: 'rename', photo }, 'groupSaved')) onChanged() }

  if (!group) return null
  return (
    <div className="modal-overlay sheet-overlay" onClick={onClose}>
      <div className="modal modal-small sheet chat-sheet grp-sheet" role="dialog" aria-modal="true" aria-label={group.name} onClick={(e) => e.stopPropagation()}>
        <div className="sheet-grip" aria-hidden="true" />
        <div className="modal-head"><h2>{t('groupInfo')}</h2><button type="button" className="modal-close" onClick={onClose} aria-label={t('close')}><Icon name="close" size={20} /></button></div>
        <div className="modal-body">
          <div className="grp-top">
            <PhotoPick photo={group.photo} name={group.name} onPick={setPhoto} disabled={!owner} />
            {owner ? (
              <label className="field grp-name">
                <span className="field-label">{t('groupName')}</span>
                <span className="grp-rename">
                  <input value={name} onChange={(e) => setName(e.target.value)} maxLength={64} />
                  {name.trim() && name.trim() !== group.name && <button type="button" className="btn btn-primary sm" onClick={rename} disabled={busy}>{t('groupSave')}</button>}
                </span>
              </label>
            ) : (
              <div className="grp-name static"><strong>{group.name}</strong><em>{t('groupMembersN', { n: group.members?.length || 0 })}</em></div>
            )}
          </div>

          <button type="button" className="voice-pill in-sheet" onClick={onVoice}>
            <span className="voice-pill-ic">🎙️</span>
            <span className="voice-pill-text"><strong>{t('voiceChatBtn')}</strong><em>{group.call ? t('voiceChatLive', { n: group.call.count }) : t('voiceChatSub')}</em></span>
          </button>

          <h4 className="chat-sec-title">{t('groupMembersN', { n: group.members?.length || 0 })}</h4>
          <div className="grp-members">
            {(group.members || []).map((m) => (
              <div key={m.uid} className="grp-member">
                <Avatar photo={m.photo} name={m.name} size={40} />
                <span className="grp-member-text">
                  <strong>{m.name}{m.verified && <VerifiedTick size={13} />}{m.uid === myUid && <small> · {t('replyYou')}</small>}</strong>
                  <em>{m.username ? '@' + m.username : ''}{m.role === 'owner' && <b className="grp-role">{t('groupOwner')}</b>}</em>
                </span>
                {owner && m.uid !== myUid && (
                  <button type="button" className="grp-member-x" onClick={() => remove(m)} aria-label={t('delete')}><Icon name="close" size={16} strokeWidth={2.3} /></button>
                )}
              </div>
            ))}
          </div>

          <h4 className="chat-sec-title">{t('groupAddMembers')}</h4>
          <MemberAdder value={members} onChange={setMembers} />
          {members.length > 0 && <button type="button" className="btn btn-primary grp-go" disabled={busy} onClick={addMembers}><Icon name="plus" size={17} strokeWidth={2.4} /> {t('groupAdd')} ({members.length})</button>}

          <button type="button" className="btn btn-ghost danger grp-leave" onClick={leave} disabled={busy}><Icon name="logout" size={18} /> {t('groupLeave')}</button>
        </div>
      </div>
    </div>
  )
}
