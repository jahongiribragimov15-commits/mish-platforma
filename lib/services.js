// «MIŞ Servis»: чақириладиган 12 хизмат тури (v16.6). Форма, фильтр, карточка ва сервер шу рўйхатдан фойдаланади.
const L = (cyr, lat, ru, en) => ({ cyr, lat, ru, en })

export const SERVICE_KINDS = [
  {
    key: 'medical',
    label: L('Ҳамшира, тиббиёт', 'Hamshira, tibbiyot', 'Медсестра на дом', 'Home nurse'),
    path: 'M3.5 11.5L12 4l8.5 7.5M6 9.8V20h12V9.8M12 11.5v5M9.5 14h5',
  },
  {
    key: 'auto',
    label: L('Эвакуатор, авто уста', 'Evakuator, avto usta', 'Эвакуатор, автопомощь', 'Tow & roadside'),
    path: 'M3 16V9h7v7M10 12h6l4 3.2V16M13.5 12L8.5 4.5M13.5 4.5V8M6.5 19a1.8 1.8 0 100-3.6 1.8 1.8 0 000 3.6zM16.5 19a1.8 1.8 0 100-3.6 1.8 1.8 0 000 3.6zM8.5 17h6',
  },
  {
    key: 'repair',
    label: L('Сантехник, электрик', 'Santexnik, elektrik', 'Сантехник, электрик', 'Plumber, electrician'),
    path: 'M14.7 6.3a1 1 0 000 1.4l1.6 1.6a1 1 0 001.4 0l3.77-3.77a6 6 0 01-7.94 7.94l-6.91 6.91a2.12 2.12 0 01-3-3l6.91-6.91a6 6 0 017.94-7.94z',
  },
  {
    key: 'cooling',
    label: L('Кондиционер, музлатгич устаси', 'Konditsioner, muzlatgich ustasi', 'Кондиционеры и холодильники', 'AC & fridge repair'),
    path: 'M3 4.5h18v7.5H3zM6.5 9h11M8 15.5v2M12 15.5v4.5M16 15.5v2',
  },
  {
    key: 'appliance',
    label: L('Маиший техника таъмири', "Maishiy texnika ta'miri", 'Ремонт бытовой техники', 'Appliance repair'),
    path: 'M5 3h14v18H5zM5 7.5h14M8 5.3h.01M11 5.3h.01M12 18a3.5 3.5 0 100-7 3.5 3.5 0 000 7z',
  },
  {
    key: 'cleaning',
    label: L('Уй тозалаш (клининг)', 'Uy tozalash (klining)', 'Уборка (клининг)', 'Home cleaning'),
    path: 'M8 11h7l1 10H7zM9.5 11V7.5h4V11M9.5 7.5H8L6.5 9M13.5 7.5V5h-4M17.5 4.5h.01M20 6.5h.01M17.5 8.5h.01',
  },
  {
    key: 'cargo',
    label: L('Юк ташиш (Лабо, Газел)', 'Yuk tashish (Labo, Gazel)', 'Грузоперевозки (Labo, Газель)', 'Moving & cargo'),
    path: 'M2.5 6h11v10.5h-11zM13.5 10h4l3.5 3.5v3h-7.5M6.5 19.5a1.8 1.8 0 100-3.6 1.8 1.8 0 000 3.6zM17 19.5a1.8 1.8 0 100-3.6 1.8 1.8 0 000 3.6z',
  },
  {
    key: 'tech',
    label: L('Компьютер, телефон, камера (CCTV)', 'Kompyuter, telefon, kamera (CCTV)', 'Компьютеры, телефоны, камеры (CCTV)', 'Computers, phones, CCTV'),
    path: 'M4 5h16v10H4zM2 19h20M9.5 10a2.5 2.5 0 105 0 2.5 2.5 0 00-5 0z',
  },
  {
    key: 'beauty',
    label: L('Гўзаллик ва сартарош (уйга)', "Go'zallik va sartarosh (uyga)", 'Красота и парикмахер (на дом)', 'Beauty & barber (at home)'),
    path: 'M6 9a3 3 0 100-6 3 3 0 000 6zM6 21a3 3 0 100-6 3 3 0 000 6zM20 4L8.12 15.88M14.47 14.48L20 20M8.12 8.12L12 12',
  },
  {
    key: 'tutor',
    label: L('Репетитор, ўқув хизматлари', "Repetitor, o'quv xizmatlari", 'Репетиторы и обучение', 'Tutors & lessons'),
    path: 'M22 10L12 5 2 10l10 5 10-5zM6 12v5c3 2 9 2 12 0v-5M22 10v5',
  },
  {
    key: 'event',
    label: L('Тўй ва маросим хизматлари', "To'y va marosim xizmatlari", 'Свадьбы и торжества', 'Weddings & events'),
    path: 'M9 20.5a5.5 5.5 0 100-11 5.5 5.5 0 000 11zM15 20.5a5.5 5.5 0 100-11 5.5 5.5 0 000 11zM10 5l2-2.5L14 5l-2 2z',
  },
  {
    key: 'other',
    label: L('Бошқа хизматлар', 'Boshqa xizmatlar', 'Другие услуги', 'Other services'),
    path: 'M12 3.5l1.9 5.1 5.1 1.9-5.1 1.9-1.9 5.1-1.9-5.1-5.1-1.9 5.1-1.9zM18.5 15.5l.8 2 2 .8-2 .8-.8 2-.8-2-2-.8 2-.8z',
  },
]

export const serviceKind = (key) => SERVICE_KINDS.find((k) => k.key === key) || SERVICE_KINDS[SERVICE_KINDS.length - 1]
