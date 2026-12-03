'use client'

export default function OfflinePage() {
  return (
    <div className="offline-wrap">
      <div className="offline-card">
        <img src="/logo.svg" alt="MIŞ" width="88" height="88" className="offline-logo" />
        <h1>MIŞ</h1>
        <p className="offline-title">İnternet aloqasi yo&apos;q</p>
        <p className="offline-sub">
          Siz hozir oflayn rejimdasiz. Aloqa tiklangach, sahifani yangilang.
        </p>
        <button className="btn btn-primary" onClick={() => window.location.reload()}>
          🔄 Qayta urinish
        </button>
      </div>
    </div>
  )
}
