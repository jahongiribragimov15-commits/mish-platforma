// v1.4: жонли харита, масофа, чатда локация ва нарх таклифи.
// Кирилл матни лотин матнидан автоматик ўгирилади (KEEP'даги сўзлар ўзгармайди).
// Эслатма: ўзбекча матнлар қўштирноқда — ичидаги апостроф (') сатрни бузмайди.
import { localize } from './translit'

const T = {
  lpSearchPh: ["Manzil qidirish", 'Поиск адреса', 'Search address'],
  lpNotFound: ["Manzil topilmadi", 'Адрес не найден', 'Address not found'],
  lpLandmark: ["Mo'ljal", 'Ориентир', 'Landmark'],
  lpLandmarkPh: ["Mo'ljal (masalan: Ulfatlar choyxonasi yonida)", 'Ориентир (например: рядом с чайханой)', 'Landmark (e.g. next to the teahouse)'],
  lpHint: ["Xaritani suring — nuqta markazdagi belgida bo'ladi", 'Передвиньте карту — точка под меткой в центре', 'Move the map — the point is under the centre pin'],
  lpDone: ["Tayyor", 'Готово', 'Done'],
  lpChoose: ["Xaritadan tanlash", 'Выбрать на карте', 'Choose on map'],
  lpChange: ["Nuqtani o'zgartirish", 'Изменить точку', 'Change point'],
  lpPublicNote: ["Belgilangan nuqta hammaga aniq ko'rinadi", 'Отмеченная точка видна всем точно', 'The pinned point is visible to everyone exactly'],
  lpListingLabel: ["Joylashuv (ixtiyoriy)", 'Расположение (необязательно)', 'Location (optional)'],

  distShow: ["Masofani ko'rsatish", 'Показать расстояние', 'Show distance'],
  distFromYou: ["Sizdan {km} (~{min} daq)", 'От вас {km} (~{min} мин)', '{km} from you (~{min} min)'],

  locLabel: ["Lokatsiya", 'Локация', 'Location'],
  locSendTitle: ["Lokatsiya yuborish", 'Отправить локацию', 'Send location'],

  offerTitle: ["Narx taklif qilish", 'Предложить цену', 'Make an offer'],
  offerCap: ["Narx taklifi", 'Предложение цены', 'Price offer'],
  offerCounterCap: ["Boshqa narx taklifi", 'Встречная цена', 'Counter offer'],
  offerAgreed: ["Kelishildi", 'Договорились', 'Agreed'],
  offerAccept: ["Roziman", 'Согласен', 'Accept'],
  offerOther: ["Boshqa narx", 'Другая цена', 'Other price'],
  offerWaiting: ["Javob kutilmoqda", 'Ждём ответа', 'Waiting for reply'],
  offerWasAccepted: ["Qabul qilindi", 'Принято', 'Accepted'],
  offerWasCountered: ["Boshqa narx taklif qilindi", 'Предложена другая цена', 'Countered'],
  offerSendAddress: ["Manzilni yuborish", 'Отправить адрес', 'Send address'],
  offerListPrice: ["E'londagi narx: {price}", 'Цена в объявлении: {price}', 'Listed price: {price}'],
  offerTheirs: ["Taklif qilingan: {price}", 'Предложено: {price}', 'Offered: {price}'],
  offerInputPh: ["O'z narxingiz", 'Ваша цена', 'Your price'],
  offerClosed: ["Bu taklifga allaqachon javob berilgan", 'На это предложение уже ответили', 'This offer was already answered'],
  offerUnavailable: ["Bu e'lon bo'yicha narx taklif qilib bo'lmaydi", 'По этому объявлению предложить цену нельзя', 'Offers are unavailable for this listing'],
}

const KEEP = /(\{[a-z]+\})/g
const cyr = (s) => s.split(KEEP).map((part, i) => (i % 2 ? part : localize(part, 'cyr'))).join('')
const pick = (i, map) => Object.fromEntries(Object.entries(T).map(([k, v]) => [k, map ? map(v[i]) : v[i]]))

export const V1_4_STRINGS = {
  lat: pick(0),
  cyr: pick(0, cyr),
  ru: pick(1),
  en: pick(2),
}
