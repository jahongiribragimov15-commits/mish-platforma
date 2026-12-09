// Расмий «MIŞ» историяси: доим 1-ўринда. Админ қўшган расм/видеолар олдинда, кейин қўлланма слайдлари.
// v18: янги махфийлик имкониятлари — биринчи (жонли схемали «guide» слайдлар, 10 сониядан).
const GUIDE_V18 = [
  { id: 'mish-guide-v18-vault', mediaType: 'guide', demo: 'vault', ms: 10000, title: 'guideVaultTitle', steps: ['guideVault1', 'guideVault2', 'guideVault3'] },
  { id: 'mish-guide-v18-hidden', mediaType: 'guide', demo: 'hidden', ms: 10000, title: 'guideHiddenTitle', steps: ['guideHidden1', 'guideHidden2', 'guideHidden3'] },
  { id: 'mish-guide-v18-protect', mediaType: 'guide', demo: 'protect', ms: 10000, title: 'guideProtectTitle', steps: ['guideProtect1', 'guideProtect2', 'guideProtect3'] },
]

// v18.2: телефон / Telegram / Instagram'ни тасдиқлаш ва сохта нусхалардан ҳимоя — энг олдинда.
const GUIDE_V182 = [
  { id: 'mish-guide-v182-verify', mediaType: 'guide', demo: 'verify', ms: 11000, title: 'guideVerifyTitle', steps: ['guideVerify1', 'guideVerify2', 'guideVerify3'] },
  { id: 'mish-guide-v182-spoof', mediaType: 'guide', demo: 'spoof', ms: 10000, title: 'guideSpoofTitle', steps: ['guideSpoof1', 'guideSpoof2', 'guideSpoof3'] },
]

const GUIDE = [
  ...GUIDE_V182,
  ...GUIDE_V18,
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
