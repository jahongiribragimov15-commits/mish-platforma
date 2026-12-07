// Сервер берадиган аккаунт маълумоти (парол, cookie орқали тиклаш) — клиентдаги account шакли билан бир хил.
import { issueSession, safeImage } from './session'

export function accountPayload(data, profile) {
  const { exp, iat, ...clean } = data
  const session = issueSession(clean)
  const name = [profile?.first_name, profile?.last_name].filter(Boolean).join(' ') || profile?.name || clean.login || 'MIŞ'
  return {
    ok: true,
    uid: clean.uid,
    session,
    account: {
      provider: clean.provider || 'password',
      uid: clean.uid,
      session,
      name,
      login: clean.login || '',
      // Парол логинидаги рақам SMS билан тасдиқланмаган — админ белгиси учун ишлатилмайди.
      phone: clean.provider === 'phone' ? clean.phone || '' : '',
      telegram: profile?.telegram || '',
      photo: safeImage(profile?.photo_url),
    },
  }
}
