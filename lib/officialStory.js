// Расмий «MIŞ» историяси: доим 1-ўринда. Админ қўшган расм/видеолар олдинда, кейин қўлланма слайдлари.
const GUIDE = [
  { id: 'mish-guide-1', mediaType: 'slide', icon: 'sparkle', title: 'guide1Title', text: 'guide1Text' },
  { id: 'mish-guide-2', mediaType: 'slide', icon: 'plus', title: 'guide2Title', text: 'guide2Text' },
  { id: 'mish-guide-3', mediaType: 'slide', icon: 'store', title: 'guide3Title', text: 'guide3Text' },
  { id: 'mish-guide-4', mediaType: 'slide', icon: 'headset', title: 'guide4Title', text: 'guide4Text' },
]

export function officialGroup(t, items = []) {
  return {
    official: true,
    shopId: 'mish-official',
    ownerKey: '__official__',
    slug: '',
    name: t('officialName'),
    logo: '/logo.svg',
    verified: true,
    socials: {},
    stories: [...items, ...GUIDE],
  }
}
