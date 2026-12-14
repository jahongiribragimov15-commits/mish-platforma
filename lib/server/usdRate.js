// 1 доллар неча сўм — Марказий банкнинг очиқ маълумоти (12 соат кешда). Жавоб бўлмаса 0: унда фақат бир хил валюта солиштирилади.
export async function usdRate() {
  try {
    const res = await fetch('https://cbu.uz/uz/arkhiv-kursov-valyut/json/USD/', { next: { revalidate: 43200 }, signal: AbortSignal.timeout(2500) })
    const rate = Number((await res.json())?.[0]?.Rate)
    return rate > 1000 && rate < 1e6 ? rate : 0
  } catch {
    return 0
  }
}
