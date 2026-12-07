// v12: тун/кун режими матнлари.
const KEYS = ['themeDark', 'themeLight', 'themeTitle']

const TEXT = {
  lat: ['Tun rejimi', 'Kun rejimi', "Ko'rinish"],
  cyr: ['Тун режими', 'Кун режими', 'Кўриниш'],
  ru: ['Тёмная тема', 'Светлая тема', 'Оформление'],
  en: ['Dark mode', 'Light mode', 'Appearance'],
}

export const V12_STRINGS = Object.fromEntries(
  Object.entries(TEXT).map(([lang, list]) => [lang, Object.fromEntries(KEYS.map((k, i) => [k, list[i]]))])
)
