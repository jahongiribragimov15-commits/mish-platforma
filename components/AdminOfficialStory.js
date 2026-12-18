'use client'
import { useEffect, useRef, useState } from 'react'
import { useStore } from '@/lib/store'
import { api } from '@/lib/api'
import { uploadFile, UPLOAD_ERRORS } from '@/lib/upload'
import MediaEditor from './MediaEditor'
import Icon from './Icon'

const ERRORS = { ...UPLOAD_ERRORS, bad_format: 'storyFileNotAllowed', official_not_ready: 'adminOfficialNotReady', forbidden: 'adminRelogin', bad_input: 'uploadFailed', db_error: 'uploadFailed' }

// Админ: расмий MIŞ историясига расм/видео қўшиш ва ўчириш (муддатсиз).
export default function AdminOfficialStory() {
  const { t, account, showNotice } = useStore()
  const fileRef = useRef(null)
  const [list, setList] = useState(null)
  const [draft, setDraft] = useState(null)
  const [busy, setBusy] = useState(false)
  const [progress, setProgress] = useState(0)
  const [error, setError] = useState('')
  const [loadError, setLoadError] = useState('')

  const load = async () => {
    const r = await api('/api/admin/official-story', { account })
    if (r.ok) { setList(r.stories); setLoadError('') }
    else { setList([]); setLoadError(ERRORS[r.error] || 'loadError') }
  }
  useEffect(() => { load() }, []) // eslint-disable-line react-hooks/exhaustive-deps

  const pick = (file) => {
    if (!file) return
    const kind = file.type.startsWith('video/') ? 'video' : file.type.startsWith('image/') ? 'image' : ''
    if (!kind) { showNotice(t('mediaBadFormat'), 'error'); return }
    setError('')
    setDraft({ file, kind })
  }

  const publish = async (out) => {
    setBusy(true)
    setError('')
    setProgress(0)
    const up = await uploadFile(account, out.blob, { purpose: 'official', name: out.name, onProgress: setProgress })
    if (!up.ok) { setBusy(false); setError(ERRORS[up.error] || 'uploadFailed'); return }
    let overlayUrl = ''
    if (out.overlay) {
      const ov = await uploadFile(account, out.overlay, { purpose: 'official', name: 'overlay.webp' })
      if (ov.ok) overlayUrl = ov.url
    }
    const r = await api('/api/admin/official-story', {
      account,
      method: 'POST',
      body: { mediaUrl: up.url, mediaType: out.kind, overlayUrl, caption: out.caption, trim: out.trim, duration: out.duration },
    })
    setBusy(false)
    if (!r.ok) { setError(ERRORS[r.error] || 'uploadFailed'); return }
    setDraft(null)
    load()
  }

  const remove = async (story) => {
    if (!window.confirm(t('storyDeleteAsk'))) return
    const r = await api('/api/admin/official-story?id=' + encodeURIComponent(story.id), { account, method: 'DELETE' })
    if (r.ok) { showNotice(t('storyDeleted')); load() }
    else showNotice(t(ERRORS[r.error] || 'loadError'), 'error')
  }

  return (
    <div className="admin-list">
      <p className="chat-note">{t('adminOfficialHint')}</p>
      <button type="button" className="btn btn-primary" onClick={() => fileRef.current?.click()}>
        <Icon name="plus" size={17} strokeWidth={2.4} /> {t('adminOfficialAdd')}
      </button>
      <input ref={fileRef} type="file" accept="image/*,video/*" hidden onChange={(e) => { pick(e.target.files?.[0]); e.target.value = '' }} />
      {loadError && <p className="form-error">{t(loadError)}</p>}
      {list?.length === 0 && !loadError && <p className="admin-empty">{t('adminOfficialEmpty')}</p>}
      <div className="official-admin-grid">
        {(list || []).map((s) => (
          <figure key={s.id}>
            {s.mediaType === 'video'
              ? <video src={s.mediaUrl} preload="metadata" muted playsInline controls />
              : <img src={s.mediaUrl} alt="" loading="lazy" decoding="async" />}
            {s.caption && <figcaption>{s.caption}</figcaption>}
            <button type="button" className="btn btn-danger sm" onClick={() => remove(s)}>
              <Icon name="trash" size={15} /> {t('adminDelete')}
            </button>
          </figure>
        ))}
      </div>

      {draft && (
        <MediaEditor
          file={draft.file}
          kind={draft.kind}
          maxSeconds={60}
          sendLabel={t('storyPost')}
          captionPlaceholder={t('storyCaption')}
          busy={busy}
          progress={progress}
          error={error}
          onCancel={() => { if (!busy) { setDraft(null); setError('') } }}
          onDone={publish}
        />
      )}
    </div>
  )
}
