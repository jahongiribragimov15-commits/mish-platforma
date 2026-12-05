// Касблар — соҳалар бўйича, талаб юқорилигидан пастга. Қийматлар лотинда сақланади.
export const PROFESSION_GROUPS = [
  {
    key: 'it', icon: '💻',
    label: { cyr: 'IT ва дастурлаш', lat: 'IT va dasturlash', ru: 'IT и программирование', en: 'IT & software' },
    items: ['Frontend dasturchi', 'Backend dasturchi', 'Fullstack dasturchi', 'Mobil dasturchi', "AI / Sun'iy intellekt mutaxassisi", "Data analitik", 'SMM mutaxassisi', 'Grafik dizayner', 'UI/UX dizayner', 'Kiberxavfsizlik mutaxassisi', 'DevOps muhandisi', 'QA tester', 'Tizim administratori', 'Project menejer', 'Videomontajchi', 'Kontent menejer', 'Kompyuter ustasi'],
  },
  {
    key: 'sales', icon: '📈',
    label: { cyr: 'Савдо ва маркетинг', lat: 'Savdo va marketing', ru: 'Продажи и маркетинг', en: 'Sales & marketing' },
    items: ['Sotuv menejeri', 'Sotuvchi', 'Kassir', 'Sotuvchi-konsultant', 'Call-center operatori', 'Marketolog', 'Targetolog', 'Merchendayzer', 'Savdo agenti', 'Savdo vakili', "Do'kon mudiri", 'Promouter', 'Rieltor', 'Mobilograf'],
  },
  {
    key: 'health', icon: '⚕️',
    label: { cyr: 'Тиббиёт ва фармацевтика', lat: 'Tibbiyot va farmatsevtika', ru: 'Медицина и фармацевтика', en: 'Healthcare & pharmacy' },
    items: ['Shifokor', 'Hamshira', 'Farmatsevt', 'Dorixona mudiri', 'Stomatolog', 'Pediatr', 'Terapevt', 'Laborant', 'Massajchi', 'Sanitarka', 'Tibbiy vakil', 'Psixolog', 'Optometrist'],
  },
  {
    key: 'build', icon: '🏗️',
    label: { cyr: 'Қурилиш ва устачилик', lat: 'Qurilish va ustachilik', ru: 'Стройка и ремонт', en: 'Construction & trades' },
    items: ['Usta', 'Quruvchi', 'Elektrik', 'Santexnik', 'Payvandchi', "Bo'yoqchi", 'Arxitektor', 'Prorab', 'Plitka ustasi', 'Suvoqchi', 'Duradgor', 'Mebel ustasi', 'Konditsioner ustasi', "Gipsokartonchi", 'Tom ustasi', "G'isht teruvchi", 'Beton ustasi', 'Interyer dizayneri', 'Smetachi', 'Kran operatori'],
  },
  {
    key: 'transport', icon: '🚚',
    label: { cyr: 'Транспорт ва логистика', lat: 'Transport va logistika', ru: 'Транспорт и логистика', en: 'Transport & logistics' },
    items: ['Haydovchi', 'Haydovchi (B toifa)', 'Haydovchi (C toifa)', 'Haydovchi (D toifa)', 'Haydovchi (E toifa)', 'Taksi haydovchisi', 'Kuryer', 'Ekspeditor', 'Logist', 'Avtomexanik', 'Avtoelektrik', 'Vulkanizatsiyachi', 'Yuk tashuvchi', 'Avtomoyka xodimi', 'Dispetcher', 'Maxsus texnika haydovchisi'],
  },
  {
    key: 'factory', icon: '🏭',
    label: { cyr: 'Ишлаб чиқариш ва саноат', lat: 'Ishlab chiqarish va sanoat', ru: 'Производство и промышленность', en: 'Manufacturing & industry' },
    items: ['Tikuvchi', 'Bichuvchi', 'Texnolog', 'Operator', 'Stanok operatori', 'Muhandis', 'Mexanik', 'Omborchi', 'Qadoqlovchi', 'Sifat nazoratchisi', 'Tokar', 'Slesar', 'Energetik', 'Ishchi'],
  },
  {
    key: 'agro', icon: '🌾',
    label: { cyr: 'Қишлоқ хўжалиги ва агро', lat: "Qishloq xo'jaligi va agro", ru: 'Сельское хозяйство', en: 'Agriculture' },
    items: ['Agronom', 'Veterinar', 'Fermer', "Bog'bon", 'Issiqxona mutaxassisi', 'Chorvador', 'Traktorchi', 'Parrandachi', 'Asalarichi', "Dala ishchisi"],
  },
  {
    key: 'food', icon: '🍽️',
    label: { cyr: 'Овқатланиш ва сервис', lat: 'Ovqatlanish va servis', ru: 'Общепит и сервис', en: 'Hospitality & food' },
    items: ['Oshpaz', 'Ofitsiant', 'Barista', 'Novvoy', 'Qandolatchi', 'Oshpaz yordamchisi', 'Barmen', 'Restoran administratori', 'Mehmonxona administratori', 'Idish yuvuvchi', 'Somsapaz', 'Sartarosh', "Go'zallik ustasi", 'Manikyur ustasi'],
  },
  {
    key: 'edu', icon: '🎓',
    label: { cyr: 'Таълим ва фан', lat: "Ta'lim va fan", ru: 'Образование и наука', en: 'Education & science' },
    items: ["O'qituvchi", 'Repetitor', 'Tarbiyachi', "Til kurslari o'qituvchisi", 'Ingliz tili ustozi', 'Rus tili ustozi', 'Matematika ustozi', 'IT mentor', 'Murabbiy', 'Logoped', "O'quv markazi administratori", 'Tarjimon'],
  },
  {
    key: 'finance', icon: '💰',
    label: { cyr: 'Молия ва бухгалтерия', lat: 'Moliya va buxgalteriya', ru: 'Финансы и бухгалтерия', en: 'Finance & accounting' },
    items: ['Buxgalter', 'Bosh buxgalter', 'Bank xodimi', 'Kassir-operator', 'Iqtisodchi', 'Moliyachi', 'Auditor', "Sug'urta agenti", 'Kredit mutaxassisi', 'Yurist', 'HR menejer', 'Ofis menejeri', 'Kotiba'],
  },
  {
    key: 'other', icon: '🛡️',
    label: { cyr: 'Хавфсизлик, тозалик ва бошқалар', lat: 'Xavfsizlik, tozalik va boshqalar', ru: 'Охрана, уборка и другое', en: 'Security, cleaning & more' },
    items: ["Qo'riqchi", 'Farrosh', 'Enaga', 'Uy xizmatchisi', 'Kir yuvuvchi', 'Qorovul', 'Fotograf', "To'y boshlovchisi", 'Musiqachi'],
  },
]

export const ALL_PROFESSIONS = [...new Set(PROFESSION_GROUPS.flatMap((g) => g.items))]
export const groupItems = (key) => PROFESSION_GROUPS.find((g) => g.key === key)?.items || []
