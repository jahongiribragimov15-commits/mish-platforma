import ShopsView from '@/components/ShopsView'

export const metadata = {
  title: "MIŞ (Mish) Do'konlar — onlayn bozor",
  description: "Mish do'konlari: telefon, maishiy texnika, kiyim, qurilish mollari va boshqalar.",
  alternates: { canonical: '/shops' },
}

export default function Page() {
  return <ShopsView />
}
