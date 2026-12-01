// Ўзбек лотин алифбосидан кирилл алифбосига транслитерация.
// Маълумотлар лотинда сақланади, кўрсатишда кириллга ўгирилади.

const DIGRAPHS = [
  { lat: "yo'", lo: 'йў' },
  { lat: "o'", lo: 'ў' },
  { lat: "g'", lo: 'ғ' },
  { lat: 'sh', lo: 'ш' },
  { lat: 'ch', lo: 'ч' },
  { lat: 'yu', lo: 'ю' },
  { lat: 'ya', lo: 'я' },
  { lat: 'yo', lo: 'ё' },
  { lat: 'ye', lo: 'е' },
]

const SINGLES = {
  a: 'а', b: 'б', c: 'ц', d: 'д', f: 'ф', g: 'г', h: 'ҳ', i: 'и', j: 'ж',
  k: 'к', l: 'л', m: 'м', n: 'н', o: 'о', p: 'п', q: 'қ', r: 'р', s: 'с',
  t: 'т', u: 'у', v: 'в', x: 'х', y: 'й', z: 'з',
}

export function toCyrillic(text) {
  if (text === null || text === undefined) return text
  const s = String(text)
  let out = ''
  let i = 0
  const n = s.length
  const isUpper = (c) => c >= 'A' && c <= 'Z'
  const isWordStart = (idx) => idx === 0 || /[\s\-—/.,()"'!?]/.test(s[idx - 1])

  while (i < n) {
    const c = s[i]
    if (!/[a-z']/i.test(c)) {
      out += c
      i++
      continue
    }
    const cl = c.toLowerCase()
    const upper = isUpper(c)

    let matched = null
    for (const d of DIGRAPHS) {
      if (s.substr(i, d.lat.length).toLowerCase() === d.lat) {
        matched = d
        break
      }
    }
    if (matched) {
      out += upper ? matched.lo[0].toUpperCase() + matched.lo.slice(1) : matched.lo
      i += matched.lat.length
      continue
    }
    if (cl === 'e') {
      const ch = isWordStart(i) ? 'э' : 'е'
      out += upper ? ch.toUpperCase() : ch
      i++
      continue
    }
    if (cl === "'") {
      out += 'ъ'
      i++
      continue
    }
    if (SINGLES[cl]) {
      out += upper ? SINGLES[cl].toUpperCase() : SINGLES[cl]
      i++
      continue
    }
    out += c
    i++
  }
  return out
}

// Тилга қараб матнни қайтаради: lang === 'cyr' бўлса кириллга ўгиради.
export function localize(text, lang) {
  return lang === 'cyr' ? toCyrillic(text) : text
}
