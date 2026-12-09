'use client'
import { useEffect, useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useStore } from '@/lib/store'
import { localize } from '@/lib/translit'
import { supabase } from '@/lib/supabase'
import AdminShops from '@/components/AdminShops'
import AdminOfficialStory from '@/components/AdminOfficialStory'
import AdminReports from '@/components/AdminReports'
import { Pager } from '@/components/Pagination'
import AdminUsers from '@/components/AdminUsers'
import AdminInstagram from '@/components/AdminInstagram'
import AdminVerifyWay from '@/components/AdminVerifyWay'
import AdminSupport from '@/components/AdminSupport'
import AdminMigrate from '@/components/AdminMigrate'
import { SupportCard } from '@/components/SupportCenter'
import Icon from '@/components/Icon'
import { useListings } from '@/lib/useListings'
import { ADMIN_KEY, adminToken } from '@/lib/api'

// Фақат эга аккаунти кира олади; шахс ва парол (ADMIN_PASSWORD) серверда текширилади,
// сервер берган имзо (adminToken) ҳар бир админ сўровида x-mish-admin сарлавҳасида юборилади.

export default function AdminPage() {
  const {
    t, lang, account, isOwner, hydrated, reports, blocked,
    deleteListing, setVerified, setHidden, blockUser, unblockUser,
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
    setAuthed(!!adminToken())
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
      if (res.ok && j.ok && j.adminToken) {
        try { sessionStorage.setItem(ADMIN_KEY, j.adminToken) } catch {}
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

  const all = useListings(authed && isOwner ? { admin: true } : null)
  const reportedIds = Object.keys(reports || {}).join(',')
  const flagged = useListings(authed && isOwner ? { admin: true, ids: reportedIds || '-' } : null)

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
    { key: 'listings', label: t('adminListings'), count: all.total },
    { key: 'reports', label: t('adminReports'), count: flagged.total },
    { key: 'users', label: t('adminUsers') },
    { key: 'shops', label: '🏪 ' + t('adminShops') },
    { key: 'official', label: t('adminOfficial') },
    { key: 'support', label: '🆘 ' + t('supportMenu') },
  ]

  return (
    <div className="admin">
      <header className="admin-head">
        <div>
          <h1>🛡️ {t('adminTitle')}</h1>
          <p>{t('adminSub')}</p>
        </div>
        <div className="admin-head-actions">
          <button type="button" className="btn btn-ghost admin-support-btn" onClick={() => setTab('support')}>
            <Icon name="headset" size={17} strokeWidth={2} /> {t('supportMenu')}
          </button>
          <Link className="btn btn-ghost" href="/">{t('adminBack')}</Link>
          <button className="btn btn-ghost danger" onClick={logout}>{t('logout')}</button>
        </div>
      </header>

      <AdminVerifyWay />

      <div className="admin-tabs">
        {TABS.map((tb) => (
          <button key={tb.key} className={'admin-tab' + (tab === tb.key ? ' on' : '')} onClick={() => setTab(tb.key)}>
            {tb.label} {tb.count !== undefined && <span className="admin-tab-count">{tb.count}</span>}
          </button>
        ))}
      </div>

      {tab === 'listings' && (
        <div className="admin-list">
          {!all.loading && all.items.length === 0 && <p className="admin-empty">{t('adminEmpty')}</p>}
          {all.items.map((l) => (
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
          <Pager page={all.page} pages={all.pages} onPage={all.setPage} />
          <AdminMigrate />
        </div>
      )}

      {tab === 'official' && <AdminOfficialStory />}

      {tab === 'reports' && (
        <div className="admin-list">
          <AdminReports />
          {!flagged.loading && flagged.items.length === 0 && <p className="admin-empty">{t('adminEmpty')}</p>}
          {flagged.items.map((l) => (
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
          <Pager page={flagged.page} pages={flagged.pages} onPage={flagged.setPage} />
        </div>
      )}

      {tab === 'shops' && <AdminShops />}

      {tab === 'users' && <><AdminInstagram /><AdminUsers /></>}

      {tab === 'support' && (
        <div className="admin-support">
          <AdminSupport />
          <SupportCard noWrite />
        </div>
      )}
    </div>
  )
}
