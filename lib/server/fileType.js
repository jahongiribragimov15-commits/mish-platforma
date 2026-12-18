// v1.8.3: файл турини НОМИ бўйича эмас, ИЧИ бўйича аниқлаш (биринчи байтлар — «сеҳрли рақамлар»).
// Номи .jpg қилинган exe, ичи HTML/SVG/PHP/JS бўлган файл — ҳеч бири мос келмайди ва рад этилади.

// Ҳар тур қайси «оила»га тегишли (масалан, mp4, mov ва m4a — битта ISO BMFF контейнери).
const FAMILY = {
  'image/jpeg': 'jpeg', 'image/png': 'png', 'image/gif': 'gif', 'image/webp': 'webp', 'image/heic': 'heic',
  'video/mp4': 'bmff', 'video/quicktime': 'bmff', 'audio/mp4': 'bmff',
  'video/webm': 'ebml', 'audio/webm': 'ebml',
  'audio/ogg': 'ogg', 'audio/mpeg': 'mp3', 'audio/aac': 'aac', 'audio/wav': 'wav',
  'application/pdf': 'pdf',
}

// Расм бўлган ISO BMFF брендлари (HEIC/HEIF).
const HEIC_BRANDS = new Set(['heic', 'heix', 'heim', 'heis', 'hevc', 'hevx', 'mif1', 'msf1'])
// Расм бўлиб, рухсат этилмаганлари (AVIF ва б.) — видео сифатида ўтиб кетмасин.
const OTHER_IMAGE_BRANDS = new Set(['avif', 'avis', 'jpgs', 'jpeg', 'crx '])
// ftyp'сиз эски QuickTime файллари шу атомлардан бошланади.
const QT_ATOMS = new Set(['moov', 'mdat', 'wide', 'free', 'skip', 'pnot'])

const ascii = (b, from, to) => String.fromCharCode(...b.subarray(from, to))
const starts = (b, bytes) => b.length >= bytes.length && bytes.every((x, i) => b[i] === x)

// Байтлар → оила номи ёки '' (номаълум — рад этилади).
export function sniff(input) {
  const b = input instanceof Uint8Array ? input : new Uint8Array(input || [])
  if (b.length < 4) return ''
  if (starts(b, [0xff, 0xd8, 0xff])) return 'jpeg'
  if (starts(b, [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) return 'png'
  if (ascii(b, 0, 6) === 'GIF87a' || ascii(b, 0, 6) === 'GIF89a') return 'gif'
  if (ascii(b, 0, 4) === 'RIFF' && b.length >= 12) {
    const kind = ascii(b, 8, 12)
    return kind === 'WEBP' ? 'webp' : kind === 'WAVE' ? 'wav' : ''
  }
  if (ascii(b, 0, 5) === '%PDF-') return 'pdf'
  if (ascii(b, 0, 4) === 'OggS') return 'ogg'
  if (starts(b, [0x1a, 0x45, 0xdf, 0xa3])) return ascii(b, 0, Math.min(b.length, 64)).includes('webm') ? 'ebml' : ''
  if (b.length >= 12 && ascii(b, 4, 8) === 'ftyp') {
    const brand = ascii(b, 8, 12)
    if (HEIC_BRANDS.has(brand)) return 'heic'
    return OTHER_IMAGE_BRANDS.has(brand) ? '' : 'bmff'
  }
  if (b.length >= 8 && QT_ATOMS.has(ascii(b, 4, 8))) return 'bmff'
  if (ascii(b, 0, 3) === 'ID3') return 'mp3'
  // MPEG аудио кадри: 11 бит бир; layer 00 — AAC (ADTS), қолгани — MP3.
  if (b[0] === 0xff && (b[1] & 0xe0) === 0xe0) return ((b[1] >> 1) & 3) === 0 ? 'aac' : 'mp3'
  return ''
}

// Файлнинг ичи айтилган турга мосми.
export const contentMatches = (bytes, type) => Boolean(FAMILY[type]) && sniff(bytes) === FAMILY[type]

// Текширув учун керак бўладиган байтлар сони.
export const HEAD_BYTES = 512
