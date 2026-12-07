import LegalPage, { pickLang } from '@/components/LegalPage'
import { DELETION } from '@/lib/legal'

export const metadata = {
  title: "Akkauntni o'chirish — MIŞ (Mish)",
  description: "MIŞ (Mish) akkauntingiz va barcha ma'lumotlaringizni qanday o'chirish mumkin.",
  alternates: { canonical: '/delete-account' },
}

export default async function Page({ searchParams }) {
  return <LegalPage doc={DELETION} lang={await pickLang(searchParams)} path="/delete-account" />
}
