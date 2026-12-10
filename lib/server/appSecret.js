// v1.3: илова имзолари учун махфий қиймат (сессия, «Shaxsiy seyf» PIN pepper'и, OTP, тезкор кодлар).
// Илгари бу вазифани SUPABASE_SERVICE_ROLE_KEY бажарарди. База Тошкент серверига кўчганда у калит
// алмашади: агар имзо ҳам алмашса, барча кирган фойдаланувчилар чиқиб кетади ва сейф PIN'лари
// мос келмай қолади. Шунинг учун MISH_APP_SECRET'га ЭСКИ калит қиймати қўйилади ва у бошқа ўзгармайди.
export function appSecret() {
  return process.env.MISH_APP_SECRET || process.env.SUPABASE_SERVICE_ROLE_KEY || ''
}
