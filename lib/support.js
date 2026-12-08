// MIŞ Қўллаб-қувватлаш маркази: бевосита боғланиш учун расмий алоқа маълумотлари.
export const SUPPORT = {
  phone: '+998331007070',
  phoneLabel: '+998 33 100 70 70',
  instagram: 'm.i.sh___',
  telegram: 'Shuxratovich_M',
}

export const supportLinks = () => [
  { key: 'phone', href: 'tel:' + SUPPORT.phone, label: SUPPORT.phoneLabel },
  { key: 'telegram', href: 'https://t.me/' + SUPPORT.telegram, label: '@' + SUPPORT.telegram },
  { key: 'instagram', href: 'https://instagram.com/' + SUPPORT.instagram, label: '@' + SUPPORT.instagram },
]
