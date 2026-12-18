'use client'
import { useEffect, useRef, useState } from 'react'
import { useStore } from '@/lib/store'
import { api } from '@/lib/api'
import { uploadFile, UPLOAD_ERRORS } from '@/lib/upload'
import MediaEditor from './MediaEditor'
import Icon from './Icon'

const MAX_VIDEO_SECONDS = 30
const HOURS = [24, 48, 72]
const HOURS_KEY = 'mish_story_hours'

const STORY_ERRORS = { ...UPLOAD_ERRORS, bad_format: 'storyFileNotAllowed', stories_not_ready: 'storiesNotReady', v16_not_ready: 'v16NotReady', story_limit: 'storyTooMany', profanity: 'errProfanity', bad_input: 'uploadFailed', db_error: 'uploadFailed' }

// Муддат танлаш: 24 / 48 / 72 соат (муҳаррир пастида).
function StoryDuration({ value, onChange }) {
  const { t } = useStore()
  return (
    <div className="me-duration" role="radiogroup" aria-label={t('storyDuration')}>
      <span className="me-duration-label"><Icon name="clock" size={17} /> {t('storyDuration')}</span>
      <div className="me-duration-opts">
        {HOURS.map((h) => (
          <button key={h} type="button" role="radio" aria-checked={value === h} className={'me-chip' + (value === h ? ' on' : '')} onClick={() => onChange(h)}>
            {t('storyHours', { n: h })}
          </button>
        ))}
      </div>
    </div>
  )
}

// Дўкон эгаси учун «Янги история»: файл танлаш → муҳаррир → муддат → жойлаш.
// { pick, node } — pick() файл ойнасини очади, node саҳифага қўйилади.
export function useStoryComposer(onPosted) {
  const { t, account, showNotice } = useStore()
  const fileRef = useRef(null)
  const [draft, setDraft] = useState(null) // { file, kind }
  const [busy, setBusy] = useState(false)
  const [progress, setProgress] = useState(0)
  const [error, setError] = useState('')
  const [hours, setHours] = useState(24)

  useEffect(() => { try { const h = Number(localStorage.getItem(HOURS_KEY)); if (HOURS.includes(h)) setHours(h) } catch {} }, [])
  const chooseHours = (h) => {
    setHours(h)
    try { localStorage.setItem(HOURS_KEY, String(h)) } catch {}
  }

  const pickFile = (file) => {
    if (!file) return
    setError('')
    const kind = file.type.startsWith('video/') ? 'video' : file.type.startsWith('image/') ? 'image' : ''
    if (!kind) { showNotice(t('mediaBadFormat'), 'error'); return }
    setDraft({ file, kind })
  }

  const publish = async (out) => {
    setBusy(true)
    setError('')
    setProgress(0)
    const up = await uploadFile(account, out.blob, { purpose: 'story', name: out.name, onProgress: setProgress })
    if (!up.ok) { setBusy(false); setError(STORY_ERRORS[up.error] || 'uploadFailed'); return }
    let overlayUrl = ''
    if (out.overlay) {
      const ov = await uploadFile(account, out.overlay, { purpose: 'story', name: 'overlay.png' })
      if (ov.ok) overlayUrl = ov.url
    }
    const r = await api('/api/stories', {
      account,
      method: 'POST',
      body: { mediaUrl: up.url, mediaType: out.kind, overlayUrl, caption: out.caption, price: out.price, trim: out.trim, duration: out.duration, hours },
    })
    setBusy(false)
    if (!r.ok) { setError(STORY_ERRORS[r.error] || 'uploadFailed'); return }
    setDraft(null)
    showNotice(t('storyPostedH', { n: hours }), 'posted')
    onPosted?.(r.story)
  }

  const node = (
    <>
      <input ref={fileRef} type="file" accept="image/*,video/*" hidden onChange={(e) => { pickFile(e.target.files?.[0]); e.target.value = '' }} />
      {draft && (
        <MediaEditor
          file={draft.file}
          kind={draft.kind}
          maxSeconds={MAX_VIDEO_SECONDS}
          withPrice
          extra={<StoryDuration value={hours} onChange={chooseHours} />}
          sendLabel={t('storyPost')}
          captionPlaceholder={t('storyCaption')}
          busy={busy}
          progress={progress}
          error={error}
          onCancel={() => { if (!busy) { setDraft(null); setError('') } }}
          onDone={publish}
        />
      )}
    </>
  )

  return { pick: () => fileRef.current?.click(), node }
}
