// Ўзбекистоннинг барча вилоятлари ва туманлари (лотин алифбосида).
export const REGIONS = [
  {
    name: 'Andijon',
    districts: ['Andijon', 'Asaka', 'Baliqchi', "Bo'z", 'Buloqboshi', 'Izboskan', 'Jalolquduq', "Xo'jaobod", "Qo'rg'ontepa", 'Marhamat', "Oltinko'l", 'Paxtaobod', "Ulug'nor", 'Shahrixon'],
  },
  {
    name: 'Buxoro',
    districts: ['Buxoro', "G'ijduvon", "Qorako'l", 'Qorovulbozor', 'Kogon', 'Vobkent', 'Romitan', 'Jondor', 'Peshku', 'Shofirkon', 'Olot'],
  },
  {
    name: "Farg'ona",
    districts: ["Farg'ona", "Marg'ilon", "Qo'qon", 'Quvasoy', 'Beshariq', "Bog'dod", 'Buvayda', "Dang'ara", 'Furqat', 'Oltiariq', "Qo'shtepa", 'Rishton', 'Toshloq', "Uchko'prik", 'Yozyovon', "O'zbekiston"],
  },
  {
    name: 'Jizzax',
    districts: ['Jizzax', 'Arnasoy', 'Baxmal', "Do'stlik", 'Forish', "G'allaorol", "Mirzacho'l", 'Paxtakor', 'Yablon', 'Zomin', 'Zarbdor', 'Zafarobod'],
  },
  {
    name: 'Xorazm',
    districts: ['Urganch', 'Xiva', "Bog'ot", 'Gurlan', "Qo'shko'pir", 'Shovot', 'Xonqa', 'Hazorasp', 'Yangiariq', 'Yangibozor', "Tuproqqal'a"],
  },
  {
    name: 'Namangan',
    districts: ['Namangan', 'Chust', 'Chortoq', 'Kosonsoy', 'Mingbuloq', 'Norin', 'Pop', "To'raqo'rg'on", 'Uychi', "Uchqo'rg'on", "Yangiqo'rg'on"],
  },
  {
    name: 'Navoiy',
    districts: ['Navoiy', 'Zarafshon', 'Konimex', 'Qiziltepa', 'Navbahor', 'Nurota', 'Tomdi', 'Uchquduq', 'Xatirchi', 'Karmana'],
  },
  {
    name: 'Qashqadaryo',
    districts: ['Qarshi', 'Shahrisabz', 'Chiroqchi', 'Dehqonobod', "G'uzor", 'Kasbi', 'Kitob', 'Koson', 'Mirishkor', 'Muborak', 'Nishon', "Yakkabog'", "Ko'kdala"],
  },
  {
    name: "Qoraqalpog'iston",
    districts: ['Nukus', 'Amudaryo', 'Beruniy', 'Chimboy', "Ellikqal'a", 'Kegeyli', "Mo'ynoq", "Qanliko'l", "Qo'ng'irot", "Qorao'zak", 'Shumanay', "Taxtako'pir", "To'rtko'l", "Xo'jayli", 'Taxiatosh'],
  },
  {
    name: 'Samarqand',
    districts: ['Samarqand', "Kattaqo'rg'on", "Bulung'ur", 'Ishtixon', 'Jomboy', 'Narpay', 'Nurobod', 'Oqdaryo', 'Paxtachi', 'Payariq', "Pastdarg'om", "Qo'shrabot", 'Toyloq', 'Urgut'],
  },
  {
    name: 'Sirdaryo',
    districts: ['Guliston', 'Yangiyer', 'Shirin', 'Sirdaryo', 'Boyovut', 'Sayxunobod', 'Sardoba', 'Mirzaobod', 'Oqoltin', 'Xovos'],
  },
  {
    name: 'Surxondaryo',
    districts: ['Termiz', 'Denov', 'Boysun', "Jarqo'rg'on", "Qumqo'rg'on", 'Sherobod', "Sho'rchi", 'Muzrabot', 'Oltinsoy', 'Sariosiyo', 'Uzun', 'Angor', 'Qiziriq', 'Bandixon'],
  },
  {
    name: 'Toshkent viloyati',
    districts: ['Nurafshon', 'Angren', 'Bekobod', 'Olmaliq', 'Chirchiq', 'Ohangaron', "Yangiyo'l", "Bo'ka", "Bo'stonliq", 'Chinoz', "Oqqo'rg'on", 'Parkent', 'Piskent', 'Qibray', 'Quyichirchiq', "O'rtachirchiq", 'Yuqorichirchiq', 'Zangiota', 'Toshkent'],
  },
  {
    name: 'Toshkent shahri',
    districts: ['Yunusobod', 'Chilonzor', 'Yakkasaroy', 'Shayxontohur', 'Olmazor', 'Mirzo Ulug\'bek', 'Sergeli', 'Uchtepa', 'Yashnobod', 'Mirobod', 'Bektemir'],
  },
]

// Тайёр касблар рўйхати (лотинда). Фойдаланувчи рўйхатда йўқ касбни ҳам ёзиши мумкин.
// Охиридаги «Boshqa» — AddListingModal'да алоҳида (қўлда ёзиш) тарзида кўрсатилади.
export const DEFAULT_PROFESSIONS = [
  'Quruvchi',
  'Usta',
  'Elektrik',
  'Santexnik',
  'Payvandchi',
  'Duradgor',
  "Bo'yoqchi",
  'Konditsioner ustasi',
  'Plitka ustasi',
  'Suvoqchi',
  'Mebel ustasi',
  'Haydovchi',
  'Yuk tashuvchi',
  'Sotuvchi',
  'Oshpaz',
  'Tikuvchi',
  "Bog'bon",
  'Tozalovchi',
]

// «Бошқа» танланганда қўлда ёзиш учун махсус белги.
export const OTHER_PROFESSION = '__other__'

// Уй эълонлари учун ижара тури.
export const RENT_TYPES = ['daily', 'monthly', 'sale']

// Иш берувчи эълони учун маош тури.
export const SALARY_UNITS = ['daily', 'monthly']

// Эълон турлари: work — уста/ишчи, employer — иш берувчи, house — уй.
export const LISTING_TYPES = ['work', 'employer', 'house']

// Эълонлар рўйхати мутлақо тоза ҳолатдан бошланади —
// ҳеч қандай намунавий/тест эълон (Сардор Алиев ва бошқалар) йўқ.
export const SEED_LISTINGS = []
export const SEED_REVIEWS = {}
