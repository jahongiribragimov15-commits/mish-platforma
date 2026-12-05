'use client'
import { useState } from 'react'
import { useStore } from '@/lib/store'
import { api } from '@/lib/api'

// База ичида қолган эски расмларни Storage'га кўчириш.
export default function AdminMigrate() {
  const { t, account, refreshData } = useStore()
  const [busy, setBusy] = useState(false)
  const [note, setNote] = useState('')

  const run = async () => {
    setBusy(true)
    let moved = 0
    for (let i = 0; i < 200; i++) {
      const r = await api('/api/admin/migrate-images', { account, method: 'POST' })
      if (!r.ok) { setNote(t(r.error === 'bucket_not_ready' ? 'v8NotReady' : 'adminActionFailed')); break }
      moved += r.moved
      setNote(t('migrateDone', { n: moved }))
      if (!r.moved) break
    }
    setBusy(false)
    refreshData()
  }

  return (
    <div className="migrate-box">
      <button type="button" className="btn btn-ghost sm" onClick={run} disabled={busy}>🗂️ {busy ? '…' : t('migrateImages')}</button>
      {note && <span>{note}</span>}
    </div>
  )
}
