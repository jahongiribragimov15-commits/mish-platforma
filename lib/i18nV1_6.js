// v1.6: дарҳол юбориладиган хабарлар ва push билдиришномалар.
// Кирилл матни лотин матнидан автоматик ўгирилади (KEEP'даги сўзлар ўзгармайди).
import { localize } from './translit'

const T = {
  msgSending: ["Yuborilyapti", 'Отправляется', 'Sending'],
  msgFailed: ["Yuborilmadi", 'Не отправлено', 'Not sent'],
  msgRetry: ["Qayta yuborish", 'Отправить снова', 'Send again'],

  pushTitle: ["Bildirishnomalarni yoqing", 'Включите уведомления', 'Turn on notifications'],
  pushSub: ["Xabar va qo'ng'iroq ilova yopiq bo'lsa ham keladi", 'Сообщения и звонки придут и при закрытом приложении', 'Get messages and calls even when the app is closed'],
  pushOn: ["Yoqish", 'Включить', 'Turn on'],
  pushDone: ["Bildirishnomalar yoqildi", 'Уведомления включены', 'Notifications are on'],
  pushOffDone: ["Bu qurilmada bildirishnomalar o'chirildi", 'Уведомления на этом устройстве выключены', 'Notifications are off on this device'],
  pushDenied: ["Bildirishnomalar taqiqlangan. Telefon yoki brauzer sozlamalarida MIŞ uchun ruxsat bering.", 'Уведомления запрещены. Разрешите их для MIŞ в настройках телефона или браузера.', 'Notifications are blocked. Allow them for MIŞ in your phone or browser settings.'],
  pushNotReady: ["Bildirishnomalar hali ishga tushmagan. Keyinroq urinib ko'ring.", 'Уведомления ещё не запущены. Попробуйте позже.', 'Notifications are not available yet. Try again later.'],
  pushFailed: ["Yoqib bo'lmadi. Qayta urinib ko'ring.", 'Не удалось включить. Попробуйте ещё раз.', 'Could not turn them on. Please try again.'],
  pushNoSupport: ["Bu brauzer bildirishnomalarni qo'llamaydi", 'Этот браузер не поддерживает уведомления', 'This browser does not support notifications'],
  pushMenuOn: ["🔔 Bildirishnomalar yoqilgan", '🔔 Уведомления включены', '🔔 Notifications on'],
  pushMenuOff: ["🔕 Bildirishnomalarni yoqish", '🔕 Включить уведомления', '🔕 Turn on notifications'],
}

const KEEP = /(\bMIŞ)/g
const cyr = (s) => s.split(KEEP).map((part, i) => (i % 2 ? part : localize(part, 'cyr'))).join('')
const pick = (i, map) => Object.fromEntries(Object.entries(T).map(([k, v]) => [k, map ? map(v[i]) : v[i]]))

export const V1_6_STRINGS = {
  lat: pick(0),
  cyr: pick(0, cyr),
  ru: pick(1),
  en: pick(2),
}
