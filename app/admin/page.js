'use client'
import { useEffect, useMemo, useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useStore } from '@/lib/store'
import { localize } from '@/lib/translit'
import { supabase } from '@/lib/supabase'
import AdminShops from '@/components/AdminShops'
import { usePaged, Pager } from '@/components/Pagination'

// Фақат эга аккаунти кира олади; шахс ва парол (ADMIN_PASSWORD) серверда текширилади.
const ADMIN_KEY = 'mish_admin_ok'

export default function AdminPage() {
  const {
    t, lang, account, isOwner, hydrated, allListings, users, blocked, verifiedUsers,
    deleteListing, setVerified, setHidden, blockUser, unblockUser, setUserVerified,
  } = useStore()

  const [authed, setAuthed] = useState(false)
  const [pass, setPass] = useState('')
  const [err, setErr] = useState('')
  const [tab, setTab] = useState('listings')
  const [busy, setBusy] = useState(false)

  const router = useRouter()

  // Эга бўлмаган ҳар қандай одам дарҳол бош саҳифага йўналтирилади.
  useEffect(() => {
    if (!hydrated) return
    if (!isOwner) {
      try { sessionStorage.removeItem(ADMIN_KEY) } catch {}
      setAuthed(false)
      router.replace('/')
      return
    }
    try { setAuthed(sessionStorage.getItem(ADMIN_KEY) === '1') } catch {}
  }, [hydrated, isOwner, router])

  const login = async (e) => {
    e.preventDefault()
    if (busy) return
    try {
      setBusy(true)
      const session = supabase ? (await supabase.auth.getSession()).data?.session : null
      const res = await fetch('/api/admin/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ password: pass, accessToken: session?.access_token || '', ownerProof: account?.ownerProof || '' }),
      })
      const j = await res.json().catch(() => ({}))
      if (res.ok && j.ok) {
        try { sessionStorage.setItem(ADMIN_KEY, '1') } catch {}
        setAuthed(true)
        setErr('')
      } else {
        // 403 — аккаунт серверда тасдиқланмади: қайта кириш керак.
        setErr(t(res.status === 403 ? 'adminRelogin' : res.status === 503 ? 'adminNoPass' : res.status === 429 ? 'errTooMany' : 'adminWrongPass'))
      }
    } catch {
      setErr(t('adminWrongPass'))
    } finally {
      setBusy(false)
    }
  }

  const logout = () => {
    try { sessionStorage.removeItem(ADMIN_KEY) } catch {}
    setAuthed(false)
    setPass('')
  }

  const reported = useMemo(() => allListings.filter((l) => (l.reportCount || 0) > 0), [allListings])
  const allUsers = useMemo(() => {
    const map = new Map()
    ;(users || []).forEach((u) => map.set(u.phone || u.name, u))
    allListings.forEach((l) => {
      const k = l.phone || l.name
      if (!map.has(k)) map.set(k, { name: l.name, phone: l.phone, provider: 'listing' })
    })
    return Array.from(map.values())
  }, [users, allListings])

  const pagedListings = usePaged(allListings)
  const pagedReports = usePaged(reported)
  const pagedUsers = usePaged(allUsers)

  if (!hydrated || !isOwner) return null

  if (!authed) {
    return (
      <div className="admin-gate">
        <form className="admin-gate-card" onSubmit={login}>
          <div className="admin-gate-ic">🛡️</div>
          <h1>{t('adminAccess')}</h1>
          <p className="modal-sub">{t('adminSub')}</p>
          <label className="field">
            <span className="field-label">{t('adminPassword')}</span>
            <input
              type="password"
              autoCapitalize="none"
              autoCorrect="off"
              value={pass}
              onChange={(e) => setPass(e.target.value)}
              placeholder="••••••••"
              autoFocus
            />
          </label>
          {err && <p className="form-error">{err}</p>}
          <button type="submit" className="btn btn-primary" disabled={busy}>{t('adminEnter')}</button>
          <Link className="btn-link" href="/">← {t('adminBack')}</Link>
        </form>
      </div>
    )
  }

  const TABS = [
    { key: 'listings', label: t('adminListings'), count: allListings.length },
    { key: 'reports', label: t('adminReports'), count: reported.length },
    { key: 'users', label: t('adminUsers'), count: allUsers.length },
    { key: 'shops', label: '🏪 ' + t('adminShops') },
  ]

  return (
    <div className="admin">
      <header className="admin-head">
        <div>
          <h1>🛡️ {t('adminTitle')}</h1>
          <p>{t('adminSub')}</p>
        </div>
        <div className="admin-head-actions">
          <Link className="btn btn-ghost" href="/">{t('adminBack')}</Link>
          <button className="btn btn-ghost danger" onClick={logout}>{t('logout')}</button>
        </div>
      </header>

      <div className="admin-tabs">
        {TABS.map((tb) => (
          <button key={tb.key} className={'admin-tab' + (tab === tb.key ? ' on' : '')} onClick={() => setTab(tb.key)}>
            {tb.label} {tb.count !== undefined && <span className="admin-tab-count">{tb.count}</span>}
          </button>
        ))}
      </div>

      {tab === 'listings' && (
        <div className="admin-list">
          {allListings.length === 0 && <p className="admin-empty">{t('adminEmpty')}</p>}
          {pagedListings.shown.map((l) => (
            <div className={'admin-row' + (l.hidden ? ' is-hidden' : '')} key={l.id}>
              <div className="admin-row-main">
                <div className="admin-row-title">
                  <span className={'type-dot ' + (l.type === 'house' ? 'house' : l.type === 'employer' ? 'employer' : 'work')} />
                  {localize(l.name, lang)}
                  <span className="admin-tag">{l.type}</span>
                  {l.hidden && <span className="admin-badge red">{t('adminHidden')}</span>}
                  {l.verified && <span className="admin-badge green">{t('adminVerified')}</span>}
                  {blocked.includes(l.phone) && <span className="admin-badge red">{t('adminBlocked')}</span>}
                  {(l.reportCount || 0) > 0 && <span className="admin-badge yellow">⚠️ {l.reportCount}</span>}
                </div>
                <div className="admin-row-meta">
                  {localize(l.district, lang)}, {localize(l.region, lang)} · {l.phone}
                  {l.profession ? ' · ' + localize(l.profession, lang) : ''}
                </div>
                {l.desc && <div className="admin-row-desc">{localize(l.desc, lang)}</div>}
              </div>
              <div className="admin-row-actions">
                <button className={'btn sm ' + (l.verified ? 'btn-ghost' : 'btn-verify')} onClick={() => setVerified(l.id, !l.verified)}>
                  {l.verified ? t('adminUnverify') : t('adminVerify')}
                </button>
                <button className="btn btn-ghost sm" onClick={() => setHidden(l.id, !l.hidden)}>
                  {l.hidden ? t('adminShow') : t('adminHide')}
                </button>
                <button className="btn btn-ghost sm" onClick={() => (blocked.includes(l.phone) ? unblockUser(l.phone) : blockUser(l.phone))}>
                  {blocked.includes(l.phone) ? t('adminUnblock') : t('adminBlock')}
                </button>
                <button className="btn btn-danger sm" onClick={() => deleteListing(l.id)}>🗑️ {t('adminDelete')}</button>
              </div>
            </div>
          ))}
          <Pager page={pagedListings.page} pages={pagedListings.pages} onPage={pagedListings.setPage} />
        </div>
      )}

      {tab === 'reports' && (
        <div className="admin-list">
          {reported.length === 0 && <p className="admin-empty">{t('adminEmpty')}</p>}
          {pagedReports.shown.map((l) => (
            <div className={'admin-row' + (l.hidden ? ' is-hidden' : '')} key={l.id}>
              <div className="admin-row-main">
                <div className="admin-row-title">
                  <span className={'type-dot ' + (l.type === 'house' ? 'house' : l.type === 'employer' ? 'employer' : 'work')} />
                  {localize(l.name, lang)}
                  <span className="admin-badge yellow">⚠️ {l.reportCount} {t('adminReportsWord')}</span>
                  {l.hidden && <span className="admin-badge red">{t('adminHidden')}</span>}
                </div>
                <div className="admin-row-meta">{l.phone} · {localize(l.district, lang)}, {localize(l.region, lang)}</div>
              </div>
              <div className="admin-row-actions">
                <button className="btn btn-ghost sm" onClick={() => setHidden(l.id, !l.hidden)}>
                  {l.hidden ? t('adminShow') : t('adminHide')}
                </button>
                <button className="btn btn-danger sm" onClick={() => deleteListing(l.id)}>🗑️ {t('adminDelete')}</button>
              </div>
            </div>
          ))}
          <Pager page={pagedReports.page} pages={pagedReports.pages} onPage={pagedReports.setPage} />
        </div>
      )}

      {tab === 'shops' && <AdminShops />}

      {tab === 'users' && (
        <div className="admin-list">
          {allUsers.length === 0 && <p className="admin-empty">{t('adminEmpty')}</p>}
          {pagedUsers.shown.map((u) => {
            const isVerified = !!(u.phone && (verifiedUsers || []).includes(u.phone))
            return (
              <div className={'admin-row' + (blocked.includes(u.phone) ? ' is-hidden' : '')} key={(u.phone || u.name) + (u.provider || '')}>
                <div className="admin-row-main">
                  <div className="admin-row-title">
                    <span className="admin-avatar">{(u.name || 'U').charAt(0).toUpperCase()}</span>
                    {localize(u.name, lang)}
                    {u.provider && <span className="admin-tag">{u.provider}</span>}
                    {isVerified && <span className="admin-badge green">{t('adminVerifyUser')}</span>}
                    {blocked.includes(u.phone) && <span className="admin-badge red">{t('adminBlocked')}</span>}
                  </div>
                  <div className="admin-row-meta">{u.phone || '—'}</div>
                </div>
                <div className="admin-row-actions">
                  {u.phone && (
                    <>
                      <button
                        className={'btn sm ' + (isVerified ? 'btn-ghost' : 'btn-verify')}
                        onClick={() => setUserVerified(u.phone, !isVerified)}
                      >
                        {isVerified ? t('adminUnverifyUser') : t('adminVerifyUser')}
                      </button>
                      <button className="btn btn-ghost sm" onClick={() => (blocked.includes(u.phone) ? unblockUser(u.phone) : blockUser(u.phone))}>
                        {blocked.includes(u.phone) ? t('adminUnblock') : t('adminBlock')}
                      </button>
                    </>
                  )}
                </div>
              </div>
            )
          })}
          <Pager page={pagedUsers.page} pages={pagedUsers.pages} onPage={pagedUsers.setPage} />
        </div>
      )}
    </div>
  )
}
