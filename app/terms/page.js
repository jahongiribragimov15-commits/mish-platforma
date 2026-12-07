import LegalPage, { pickLang } from '@/components/LegalPage'
import { TERMS } from '@/lib/legal'

export const metadata = {
  title: "Foydalanish shartlari — MIŞ (Mish)",
  description: "MIŞ (Mish) bepul e'lonlar platformasidan foydalanish qoidalari, taqiqlangan kontent va moderatsiya.",
  alternates: { canonical: '/terms' },
}

export default async function Page({ searchParams }) {
  return <LegalPage doc={TERMS} lang={await pickLang(searchParams)} path="/terms" />
}
