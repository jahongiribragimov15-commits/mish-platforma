'use client'

// App Router да ишлаш вақтида юз берган хатони ушлаб, оппоқ экран ўрнига
// фойдаланувчига тушунарли саҳифа кўрсатади.
export default function GlobalError({ reset }) {
  return (
    <html lang="uz">
      <body>
        <div className="offline-wrap">
          <div className="offline-card">
            <img src="/logo.svg" alt="MIŞ" width="88" height="88" className="offline-logo" />
            <h1>MIŞ</h1>
            <p className="offline-title">Kutilmagan xatolik yuz berdi</p>
            <p className="offline-sub">Sahifani yangilab, qayta urinib ko&apos;ring.</p>
            <button
              className="btn btn-primary"
              onClick={() => { try { reset() } catch {} }}
            >
              🔄 Qayta urinish
            </button>
          </div>
        </div>
      </body>
    </html>
  )
}
