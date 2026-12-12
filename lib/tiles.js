// Харита плиткалари — манзил фақат шу ерда (хизматни алмаштириш керак бўлса, битта жой).
// NEXT_PUBLIC_CARTO_KEY бор бўлса — CARTO Voyager (кундуз) ва Dark Matter (тун). CARTO калитсиз
// плитка бермайди («API KEY REQUIRED» ёзуви чиқади), шунинг учун калитсиз OSM ишлатилади ва
// тунги режимда CSS фильтр билан қорайтирилади (v1_4.css: .tiles-osm). Калит очиқ қиймат: у плитка манзилида кўринади.
const KEY = process.env.NEXT_PUBLIC_CARTO_KEY || ''

export const HAS_CARTO = !!KEY
export const OSM_TILES = 'https://tile.openstreetmap.org/{z}/{x}/{y}.png'
export const TILE_CLASS = HAS_CARTO ? '' : 'tiles-osm'
const OSM_CREDIT = '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
export const TILE_CREDIT = HAS_CARTO ? OSM_CREDIT + ' &copy; <a href="https://carto.com/attributions">CARTO</a>' : OSM_CREDIT

export const tileUrl = (dark) => (HAS_CARTO
  ? `https://{s}.basemaps.cartocdn.com/${dark ? 'dark_all' : 'rastertiles/voyager'}/{z}/{x}/{y}{r}.png?key=${encodeURIComponent(KEY)}`
  : OSM_TILES)

export const isDarkTheme = () => typeof document !== 'undefined' && document.documentElement.dataset.theme === 'dark'
