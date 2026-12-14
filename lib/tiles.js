// Харита плиткалари — манзил фақат шу ерда (хизматни алмаштириш керак бўлса, битта жой).
// NEXT_PUBLIC_CARTO_KEY бор бўлса — CARTO Voyager (кундуз) ва Dark Matter (тун). CARTO калитсиз
// плитка бермайди («API KEY REQUIRED» ёзуви чиқади), шунинг учун калитсиз OSM ишлатилади ва
// CSS фильтр билан Dark Matter / Voyager рангларига яқинлаштирилади (v1_4.css: .tiles-osm).
// Харита устида муаллиф ёзуви йўқ: у харита остида (components/MapCredit.js), лицензия шуни талаб қилади.
// Калит очиқ қиймат: у плитка манзилида кўринади.
const KEY = process.env.NEXT_PUBLIC_CARTO_KEY || ''

export const HAS_CARTO = !!KEY
export const OSM_TILES = 'https://tile.openstreetmap.org/{z}/{x}/{y}.png'
export const TILE_CLASS = HAS_CARTO ? '' : 'tiles-osm'

export const tileUrl = (dark) => (HAS_CARTO
  ? `https://{s}.basemaps.cartocdn.com/${dark ? 'dark_all' : 'rastertiles/voyager'}/{z}/{x}/{y}{r}.png?key=${encodeURIComponent(KEY)}`
  : OSM_TILES)

export const isDarkTheme = () => typeof document !== 'undefined' && document.documentElement.dataset.theme === 'dark'
