// Матндан бюджетни ўқиш: «3 mln so'mga», «3,5 млн», «uch yarim million», «500 минггача», «300$», «до 3 миллионов».
// Овозли қидирув сонни сўз билан ёзиши ҳам мумкин, шунинг учун сўз-сонлар ҳам тушунилади.
import { toLatin } from './translitLatin'

// Барча ёзув бир кўринишга келади: кичик ҳарф, лотин, апострофсиз (тўрт / to'rt / to‘rt → tort).
export const plain = (s) => toLatin(String(s || '').toLowerCase()).replace(/['‘’ʻʼ`´]/g, '')

const ONES = {
  bir: 1, ikki: 2, uch: 3, tort: 4, besh: 5, olti: 6, yetti: 7, sakkiz: 8, toqqiz: 9, on: 10, yigirma: 20, ottiz: 30,
  qirq: 40, ellik: 50, oltmish: 60, yetmish: 70, sakson: 80, toqson: 90,
  odin: 1, dva: 2, dve: 2, tri: 3, chetire: 4, pyat: 5, shest: 6, sem: 7, vosem: 8, devyat: 9, desyat: 10, dvadsat: 20,
  tridsat: 30, sorok: 40, pyatdesyat: 50, sto: 100, dvesti: 200, trista: 300, pyatsot: 500, poltora: 1.5,
}
const MILLION = /^(mln|million|milion|millon|lyam)/
const THOUSAND = /^(ming|tis|thousand)/
const DOLLAR = /^(\$|dollar|usd)/
const SOM = /^(som|sum|uzs)/
const AT_LEAST = /\b(kamida|ortiq|yuqori|qimmat|ne menee|at least)/

// «3 000 000» ва «3.000.000» битта сонга қўшилади.
const joinGroups = (s) => s.replace(/\d{1,3}(?:[ .,]\d{3}){2,}(?!\d)/g, (m) => m.replace(/[ .,]/g, ''))

function amounts(text) {
  const tokens = joinGroups(plain(text)).match(/\d+(?:[.,]\d+)?|\$|[\p{L}]+/gu) || []
  const found = []
  let cur = null // ўқилаётган сон
  let sum = null // «1 mln 500 ming» йиғиндиси
  let dollarBefore = false
  const close = (currency = '') => {
    if (sum) found.push({ amount: Math.round(sum.value), currency: currency || (sum.dollar ? '$' : "so'm") })
    sum = null
  }
  for (let i = 0; i < tokens.length; i++) {
    const w = tokens[i]
    if (/^\d/.test(w)) {
      cur = Number(w.replace(',', '.'))
      dollarBefore = tokens[i - 1] === '$'
      if (dollarBefore && !MILLION.test(tokens[i + 1] || '') && !THOUSAND.test(tokens[i + 1] || '')) { close(); sum = { value: cur, unit: 1, dollar: true }; cur = null; close() }
      continue
    }
    if (w in ONES) { cur = cur !== null && Number.isInteger(cur) && cur % 10 === 0 && cur < 100 && ONES[w] < 10 ? cur + ONES[w] : cur !== null && cur >= 100 ? cur + ONES[w] : ONES[w]; continue }
    if (w === 'yuz') { cur = (cur && cur < 10 ? cur : 1) * 100; continue }
    if (w === 'yarim' && (cur !== null || MILLION.test(tokens[i + 1] || ''))) { cur = (cur || 0) + 0.5; continue }
    const unit = MILLION.test(w) ? 1e6 : THOUSAND.test(w) || w === 'k' ? 1e3 : 0
    if (unit && cur !== null) {
      const value = cur * unit
      if (sum && sum.unit > unit) sum = { ...sum, value: sum.value + value, unit }
      else { close(); sum = { value, unit, dollar: dollarBefore } }
      cur = null
      continue
    }
    if (DOLLAR.test(w)) {
      if (cur !== null) { close(); sum = { value: cur, unit: 1 }; cur = null }
      close('$')
      continue
    }
    if (SOM.test(w) && cur !== null && cur >= 1000) { close(); sum = { value: cur, unit: 1 }; cur = null; close("so'm"); continue }
    if (SOM.test(w)) { close("so'm"); cur = null; continue }
    // Валютасиз катта сон ҳам нарх деб олинади; телефон рақами (9 ва 12 хона) — йўқ.
    if (cur !== null && cur >= 100000 && cur < 1e11 && String(cur).length !== 9) { close(); sum = { value: cur, unit: 1 } }
    cur = null
    close()
  }
  if (cur !== null && cur >= 100000 && cur < 1e11 && String(cur).length !== 9) { close(); sum = { value: cur, unit: 1 } }
  close()
  return found.filter((a) => a.amount > 0 && a.amount < 1e12)
}

// → { min, max, currency } ёки null. «2 mln dan 3 mln gacha» — оралиқ; «kamida 2 mln» — фақат пастки чегара.
export function parseBudget(text) {
  const list = amounts(text)
  if (!list.length) return null
  const currency = list[0].currency
  const same = list.filter((a) => a.currency === currency).map((a) => a.amount)
  if (same.length > 1) return { min: Math.min(...same), max: Math.max(...same), currency }
  return AT_LEAST.test(plain(text)) ? { min: same[0], max: 0, currency } : { min: 0, max: same[0], currency }
}
