// Эълоннинг қўшимча хусусиятлари (listings.attrs). Форма, фильтр, карточка ва сервер шу таърифдан фойдаланади.
import { SERVICE_KINDS } from './services'

const L = (cyr, lat, ru, en) => ({ cyr, lat, ru, en })
const O = (v, cyr, lat, ru, en) => ({ v, label: L(cyr, lat, ru, en) })
const select = (key, label, options) => ({ key, kind: 'select', label, options })
const flag = (key, label) => ({ key, kind: 'bool', label })

const JOB = [
  select('schedule', L('Иш тартиби', 'Ish tartibi', 'График', 'Schedule'), [
    O('full', 'Тўлиқ кун', "To'liq kun", 'Полный день', 'Full time'),
    O('part', 'Ярим ставка', 'Yarim stavka', 'Частичная занятость', 'Part time'),
    O('remote', 'Масофавий', 'Masofaviy', 'Удалённо', 'Remote'),
    O('shift', 'Сменали', 'Smenali', 'Сменный', 'Shifts'),
  ]),
  select('experience', L('Тажриба', 'Tajriba', 'Опыт', 'Experience'), [
    O('none', 'Тажрибасиз', 'Tajribasiz', 'Без опыта', 'No experience'),
    O('1-3', '1–3 йил', '1–3 yil', '1–3 года', '1–3 years'),
    O('3-6', '3–6 йил', '3–6 yil', '3–6 лет', '3–6 years'),
    O('6+', '6 йилдан ортиқ', '6 yildan ortiq', 'Более 6 лет', '6+ years'),
  ]),
]

const DEAL = [
  flag('delivery', L('Етказиб бериш бор', 'Yetkazib berish bor', 'Есть доставка', 'Delivery')),
  flag('bargain', L('Келишилади (торг)', 'Kelishiladi (torg)', 'Торг', 'Negotiable')),
]

const GOODS = [
  select('condition', L('Ҳолати', 'Holati', 'Состояние', 'Condition'), [
    O('new', 'Янги', 'Yangi', 'Новое', 'New'),
    O('used', 'Ишлатилган', 'Ishlatilgan', 'Б/у', 'Used'),
  ]),
  ...DEAL,
]

const AUTO = [
  select('body', L('Кузов тури', 'Kuzov turi', 'Кузов', 'Body type'), [
    O('sedan', 'Седан', 'Sedan', 'Седан', 'Sedan'),
    O('crossover', 'Кроссовер', 'Krossover', 'Кроссовер', 'Crossover'),
    O('suv', 'Йўлтанламас', "Yo'ltanlamas", 'Внедорожник', 'SUV'),
    O('hatchback', 'Хэтчбек', 'Xetchbek', 'Хэтчбек', 'Hatchback'),
    O('minivan', 'Минивэн', 'Miniven', 'Минивэн', 'Minivan'),
    O('pickup', 'Пикап', 'Pikap', 'Пикап', 'Pickup'),
    O('coupe', 'Купе', 'Kupe', 'Купе', 'Coupe'),
    O('truck', 'Юк машинаси', 'Yuk mashinasi', 'Грузовик', 'Truck'),
  ]),
  select('color', L('Ранги', 'Rangi', 'Цвет', 'Color'), [
    O('white', 'Оқ', 'Oq', 'Белый', 'White'),
    O('black', 'Қора', 'Qora', 'Чёрный', 'Black'),
    O('gray', 'Кулранг', 'Kulrang', 'Серый', 'Gray'),
    O('silver', 'Кумуш', 'Kumush', 'Серебристый', 'Silver'),
    O('blue', 'Кўк', "Ko'k", 'Синий', 'Blue'),
    O('red', 'Қизил', 'Qizil', 'Красный', 'Red'),
    O('green', 'Яшил', 'Yashil', 'Зелёный', 'Green'),
    O('brown', 'Жигарранг', 'Jigarrang', 'Коричневый', 'Brown'),
    O('other', 'Бошқа', 'Boshqa', 'Другой', 'Other'),
  ]),
  { key: 'engine', kind: 'number', max: 20, step: '0.1', label: L('Двигатель ҳажми (л)', 'Dvigatel hajmi (l)', 'Объём двигателя (л)', 'Engine (L)') },
  select('condition', L('Ҳолати', 'Holati', 'Состояние', 'Condition'), [
    O('ideal', 'Идеал', 'Ideal', 'Идеальное', 'Excellent'),
    O('good', 'Яхши', 'Yaxshi', 'Хорошее', 'Good'),
    O('clean', 'Краска тоза', 'Kraska toza', 'Без покраски', 'Original paint'),
    O('painted', 'Краска бор', 'Kraska bor', 'Крашеная', 'Repainted'),
  ]),
  flag('installment', L('Бўлиб тўлаш', "Bo'lib to'lash", 'Рассрочка', 'Instalments')),
  flag('credit', L('Кредит', 'Kredit', 'Кредит', 'Credit')),
  flag('barter', L('Бартер', 'Barter', 'Бартер', 'Barter')),
  flag('bargain', DEAL[1].label),
]

const HOUSE = [
  select('property', L('Уй тури', 'Uy turi', 'Тип недвижимости', 'Property type'), [
    O('apartment', 'Квартира', 'Kvartira', 'Квартира', 'Apartment'),
    O('yard', 'Ҳовли', 'Hovli', 'Дом с двором', 'House'),
    O('newbuild', 'Новостройка', 'Novostroyka', 'Новостройка', 'New build'),
    O('land', 'Ер участкаси', 'Yer uchastkasi', 'Участок', 'Land'),
    O('commercial', 'Тижорат биноси / дўкон', "Tijorat binosi / do'kon", 'Коммерческая', 'Commercial'),
  ]),
  { key: 'floorsTotal', kind: 'number', max: 100, label: L('Жами қаватлар', 'Jami qavatlar', 'Этажей в доме', 'Total floors'), noFilter: true },
  select('repair', L('Таъмир ҳолати', "Ta'mir holati", 'Ремонт', 'Renovation'), [
    O('euro', 'Евроремонт', 'Yevrotamir', 'Евроремонт', 'Euro'),
    O('medium', 'Ўрта', "O'rta", 'Средний', 'Average'),
    O('rough', 'Қора сувоқ', 'Qora suvoq', 'Черновая', 'Shell'),
  ]),
  flag('gas', L('Газ', 'Gaz', 'Газ', 'Gas')),
  flag('power', L('Свет', 'Svet', 'Свет', 'Power')),
  flag('water', L('Сув', 'Suv', 'Вода', 'Water')),
  flag('wifi', L('Wi-Fi', 'Wi-Fi', 'Wi-Fi', 'Wi-Fi')),
  flag('furniture', L('Мебель', 'Mebel', 'Мебель', 'Furnished')),
  flag('ac', L('Кондиционер', 'Konditsioner', 'Кондиционер', 'Air conditioning')),
  flag('bargain', DEAL[1].label),
]

const SERVICE = [
  // required — формада алоҳида танланади (AttrFields уни чиқармайди).
  { ...select('kind', L('Хизмат тури', 'Xizmat turi', 'Вид услуги', 'Service type'), SERVICE_KINDS.map((k) => ({ v: k.key, label: k.label }))), picker: true },
  flag('allday', L('24 соат ишлайман', '24 soat ishlayman', 'Круглосуточно', '24/7')),
]

export const ATTR_FIELDS = { work: JOB, employer: JOB, auto: AUTO, house: HOUSE, market: GOODS, build: GOODS, service: SERVICE }

export const attrFields = (type) => ATTR_FIELDS[type] || []

// Фақат таърифдаги хусусият ва қийматлар қабул қилинади.
export function cleanAttrs(type, input) {
  const out = {}
  for (const f of attrFields(type)) {
    const v = input?.[f.key]
    if (f.kind === 'bool') { if (v === true) out[f.key] = true }
    else if (f.kind === 'select') { if (f.options.some((o) => o.v === v)) out[f.key] = v }
    else {
      const n = Number(v)
      if (n > 0 && n <= f.max) out[f.key] = Math.round(n * 10) / 10
    }
  }
  return out
}

// Карточкадаги белгилар.
export function attrPills(type, attrs, lang) {
  const out = []
  for (const f of attrFields(type)) {
    const v = attrs?.[f.key]
    if (!v) continue
    if (f.kind === 'bool') out.push('✓ ' + f.label[lang])
    else if (f.kind === 'select') out.push(f.options.find((o) => o.v === v)?.label[lang])
    else out.push(f.key === 'engine' ? v + ' L' : `${f.label[lang]}: ${v}`)
  }
  return out.filter(Boolean)
}
