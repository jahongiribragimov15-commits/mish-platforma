// «MIŞ Servis»: чақириладиган хизмат турлари. Форма, фильтр, карточка ва сервер шу рўйхатдан фойдаланади.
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
    key: 'cleaning',
    label: L('Уй тозалаш', 'Uy tozalash', 'Уборка', 'Cleaning'),
    path: 'M8 11h7l1 10H7zM9.5 11V7.5h4V11M9.5 7.5H8L6.5 9M13.5 7.5V5h-4M17.5 4.5h.01M20 6.5h.01M17.5 8.5h.01',
  },
  {
    key: 'cargo',
    label: L('Юк ташиш', 'Yuk tashish', 'Грузоперевозки', 'Moving & cargo'),
    path: 'M2.5 6h11v10.5h-11zM13.5 10h4l3.5 3.5v3h-7.5M6.5 19.5a1.8 1.8 0 100-3.6 1.8 1.8 0 000 3.6zM17 19.5a1.8 1.8 0 100-3.6 1.8 1.8 0 000 3.6z',
  },
  {
    key: 'other',
    label: L('Бошқа хизматлар', 'Boshqa xizmatlar', 'Другие услуги', 'Other services'),
    path: 'M12 3.5l1.9 5.1 5.1 1.9-5.1 1.9-1.9 5.1-1.9-5.1-5.1-1.9 5.1-1.9zM18.5 15.5l.8 2 2 .8-2 .8-.8 2-.8-2-2-.8 2-.8z',
  },
]

export const serviceKind = (key) => SERVICE_KINDS.find((k) => k.key === key) || SERVICE_KINDS[SERVICE_KINDS.length - 1]
