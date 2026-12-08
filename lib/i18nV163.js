// v16.3: «MIŞ Servis» (хизматлар).
// Кирилл матни лотин матнидан автоматик ўгирилади; бренд ва техник сўзлар ўзгармайди.
import { localize } from './translit'

const T = {
  catService: ['MIŞ Servis', 'MIŞ Сервис', 'MIŞ Services'],
  catServiceSub: ["Ustani uyga chaqiring: hamshira, evakuator, santexnik va boshqalar", 'Вызовите мастера: медсестра, эвакуатор, сантехник и другие', 'Call a pro to you: nurse, tow truck, plumber and more'],
  typeServiceHint: ["Chaqiruv bo'yicha xizmat ko'rsataman", 'Выезжаю на вызов', 'I offer on-call services'],
  serviceKindLabel: ['Xizmat turi', 'Вид услуги', 'Service type'],
  serviceTitleLabel: ['Xizmat nomi', 'Название услуги', 'Service name'],
  serviceTitlePh: ['Uyga hamshira: ukol, sistema', 'Медсестра на дом: уколы, капельницы', 'Home nurse: injections, IV drips'],
  servicePriceLabel: ["Narx (bo'sh qoldirsangiz — kelishiladi)", 'Цена (пусто — договорная)', 'Price (leave empty if negotiable)'],
  serviceDescLabel: ["Xizmat haqida: nimalar qilasiz, ish vaqti, qaysi hududlar", 'Об услуге: что делаете, время работы, районы', 'About the service: what you do, hours, areas'],
  errServiceKind: ['Xizmat turini tanlang', 'Выберите вид услуги', 'Choose the service type'],
  servicesNotReady: ["Servis bo'limi hali yoqilmagan: supabase_v16_3.sql faylini ishga tushiring.", 'Раздел услуг ещё не включён: запустите supabase_v16_3.sql.', 'Services are not enabled yet: run supabase_v16_3.sql.'],
  searchService: ['Masalan: ukol, evakuator, kran ta’miri', 'Например: уколы, эвакуатор, ремонт крана', 'e.g. injections, tow truck, tap repair'],
  serviceEmptyHint: ["Birinchi bo'lib o'z xizmatingizni joylang.", 'Разместите свою услугу первым.', 'Be the first to post your service.'],
  servicePost: ['Xizmat joylash', 'Разместить услугу', 'Post a service'],
  serviceCall: ["Qo'ng'iroq qilish / chaqirish", 'Позвонить / вызвать', 'Call / request'],
  serviceChat: ['Chat orqali buyurtma', 'Заказать в чате', 'Order via chat'],
  priceNegotiable: ['Kelishiladi', 'Договорная', 'Negotiable'],
}

// Бренд ва техник сўзлар кириллга ўгирилмайди.
const KEEP = /(supabase_v16_3\.sql|MIŞ'?)/g
const cyr = (s) => s.split(KEEP).map((part, i) => (i % 2 ? part : localize(part, 'cyr'))).join('')

const pick = (i, map) => Object.fromEntries(Object.entries(T).map(([k, v]) => [k, map ? map(v[i]) : v[i]]))

export const V163_STRINGS = {
  lat: pick(0),
  cyr: pick(0, cyr),
  ru: pick(1),
  en: pick(2),
}
