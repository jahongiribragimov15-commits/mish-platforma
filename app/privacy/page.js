import LegalPage, { pickLang } from '@/components/LegalPage'
import { PRIVACY } from '@/lib/legal'

export const metadata = {
  title: "Maxfiylik siyosati — MIŞ (Mish)",
  description: "MIŞ (Mish) qanday ma'lumot yig'adi, qanday ishlatadi va ularni qanday o'chirish mumkin.",
  alternates: { canonical: '/privacy' },
}

export default async function Page({ searchParams }) {
  return <LegalPage doc={PRIVACY} lang={await pickLang(searchParams)} path="/privacy" />
}
