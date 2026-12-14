import Link from 'next/link'
import Logo from './Logo'
import { localize } from '@/lib/translit'
import { LEGAL_LANGS, LANG_LABEL, UPDATED } from '@/lib/legal'

// Бренд ва техник номлар кириллга ўгирилмайди (Supabase, Telegram, mish.uz ...).
const KEEP = /(https?:\/\/\S+|[\w.-]+\.(?:uz|com|org)\b\S*|@\w+|mish_session|localStorage|Row Level Security|\b(?:MIŞ|Mish|Supabase|Vercel|Telegram|Gateway|Eskiz|VerifyWay|WhatsApp|Instagram|Apple|Google|Gmail|Groq|Gemini|OpenStreetMap|contributors|CARTO|Photon|Nominatim|komoot|Yandex|Maps|HTTPS|HttpOnly|Secure|JavaScript|scrypt|STIR|AI|SMS|GPS|ID|Android)\b)/g
const cyr = (s) => String(s).split(KEEP).map((part, i) => (i % 2 ? part : localize(part, 'cyr'))).join('')

const UI = {
  uz: { updated: 'Yangilangan sana', home: 'Bosh sahifa', privacy: 'Maxfiylik siyosati', terms: 'Foydalanish shartlari', del: "Akkauntni o'chirish" },
  ru: { updated: 'Дата обновления', home: 'Главная', privacy: 'Политика конфиденциальности', terms: 'Условия использования', del: 'Удаление аккаунта' },
  en: { updated: 'Last updated', home: 'Home', privacy: 'Privacy Policy', terms: 'Terms of Use', del: 'Delete account' },
}

export const pickLang = async (searchParams) => {
  const sp = (await searchParams) || {}
  return LEGAL_LANGS.includes(sp.lang) ? sp.lang : 'uz'
}

// Махфийлик / Шартлар / Аккаунтни ўчириш — сервер саҳифаси (JavaScript'сиз ҳам тўлиқ ўқилади).
export default function LegalPage({ doc, lang, path }) {
  const base = lang === 'cyr' ? 'uz' : lang
  const d = doc[base] || doc.uz
  const tr = (s) => (lang === 'cyr' ? cyr(s) : s)
  const ui = UI[base]
  return (
    <div className="legal">
      <header className="legal-head">
        <Link href="/" className="legal-logo" aria-label={tr(ui.home)}><Logo variant="wordmark" size={34} /></Link>
        <nav className="legal-langs" aria-label="Language">
          {LEGAL_LANGS.map((l) => (
            <Link key={l} href={`${path}?lang=${l}`} className={l === lang ? 'on' : ''} hrefLang={l === 'cyr' ? 'uz-Cyrl' : l} replace scroll={false}>
              {LANG_LABEL[l]}
            </Link>
          ))}
        </nav>
      </header>
      <main className="legal-body" lang={lang === 'cyr' ? 'uz-Cyrl' : base}>
        <h1>{tr(d.title)}</h1>
        <p className="legal-updated">{tr(ui.updated)}: {UPDATED}</p>
        <p className="legal-intro">{tr(d.intro)}</p>
        {d.sections.map((s) => (
          <section key={s.h}>
            <h2>{tr(s.h)}</h2>
            {s.p && <p>{tr(s.p)}</p>}
            {s.list && <ul>{s.list.map((x) => <li key={x}>{tr(x)}</li>)}</ul>}
          </section>
        ))}
      </main>
      <footer className="app-footer site-footer">
        <span className="footer-brand">MIŞ</span>
        <nav className="footer-links">
          <Link href="/">{tr(ui.home)}</Link>
          <Link href={'/privacy?lang=' + lang}>{tr(ui.privacy)}</Link>
          <Link href={'/terms?lang=' + lang}>{tr(ui.terms)}</Link>
          <Link href={'/delete-account?lang=' + lang}>{tr(ui.del)}</Link>
        </nav>
      </footer>
    </div>
  )
}
