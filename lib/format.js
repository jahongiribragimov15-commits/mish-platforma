export function formatPrice(price, currency) {
  if (price === null || price === undefined || price === '') return ''
  const n = Number(price)
  if (Number.isNaN(n)) return String(price)
  const s = n.toLocaleString('ru-RU').replace(/ /g, ' ')
  return currency === '$' ? `$${s}` : `${s} so'm`
}
