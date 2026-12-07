'use client'
import { useStore } from '@/lib/store'
import Icon from './Icon'

// Блокланганлар рўйхати — блокдан чиқариш мумкин.
export default function BlockedUsers() {
  const { t, blockedUids, unblockPerson } = useStore()
  const list = blockedUids || []
  return (
    <section className="profile-section">
      <h3 className="ios-h"><Icon name="block" size={18} /> {t('blockedTitle')}</h3>
      {list.length === 0 ? <p className="field-hint">{t('blockedEmpty')}</p> : (
        <ul className="login-list">
          {list.map((b) => (
            <li key={b.uid}>
              <span>{b.name || t('blockedUnknown')}</span>
              <button type="button" className="btn-link" onClick={() => unblockPerson(b.uid)}>{t('unblock')}</button>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}
