'use client'
import { useEffect, useState } from 'react'
import { useStore } from '@/lib/store'
import { api } from '@/lib/api'

const ERRORS = { alert_limit: 'alertLimit', v11_not_ready: 'v11NotReady', not_configured: 'errConfig', network: 'errNetwork', auth: 'errRelogin' }

// «🔔 Шу қидирувга обуна бўлиш».
export default function SaveSearchButton({ params, onLogin }) {
  const { t, lang, account } = useStore()
  const [state, setState] = useState({ busy: false, msg: '', ok: false, link: '' })
  const key = JSON.stringify(params)

  // Филтр ўзгарса, олдинги натижа ёзуви олиб ташланади.
  useEffect(() => setState({ busy: false, msg: '', ok: false, link: '' }), [key])

  const subscribe = async () => {
    if (!account) {
      if (onLogin) onLogin()
      else setState((s) => ({ ...s, msg: 'alertLogin', ok: false }))
      return
    }
    setState({ busy: true, msg: '', ok: false, link: '' })
    const r = await api('/api/alerts', { account, method: 'POST', body: { params, lang } })
    if (!r.ok) {
      setState({ busy: false, msg: ERRORS[r.error] || 'alertFailed', ok: false, link: '' })
      return
    }
    let link = ''
    if (!r.telegramLinked) {
      const l = await api('/api/telegram/link', { account, method: 'POST' })
      link = l.ok ? l.deepLink : ''
    }
    setState({ busy: false, msg: r.telegramLinked ? 'alertSaved' : 'alertLinkTg', ok: true, link })
  }

  return (
    <div className="save-search">
      <button type="button" className="btn btn-ghost save-search-btn" onClick={subscribe} disabled={state.busy}>🔔 {t('alertSubscribe')}</button>
      {state.msg && <p className={state.ok ? 'form-ok' : 'form-error'}>{t(state.msg)}</p>}
      {state.link && <a className="btn btn-tg" href={state.link} target="_blank" rel="noopener noreferrer">✈️ {t('tgNotifyOpen')}</a>}
    </div>
  )
}
