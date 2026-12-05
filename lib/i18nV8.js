// v8 матнлари: дўкон соҳалари, QR, саватча, буюртма, глобал қидирув.
const KEYS = [
  'shopCat_electronics', 'shopCat_appliances', 'shopCat_clothes', 'shopCat_pharmacy', 'shopCat_food', 'shopCat_build', 'shopCat_auto', 'shopCat_home',
  'shopCat_beauty', 'shopCat_agro', 'shopCat_kids', 'shopCat_sport', 'shopCat_books', 'shopCat_wholesale', 'shopCat_flowers', 'shopCat_other',
  'fuel_gas', 'fuel_propane', 'salaryFrom', 'salaryTo', 'errSalaryRange', 'loading', 'loadError', 'v8NotReady', 'migrateImages', 'migrateDone',
  'qrButton', 'qrScan', 'qrDownload',
  'cartAdd', 'cartOrderTg', 'cartTitle', 'cartEmpty', 'cartTotal', 'orderName', 'orderAddress', 'orderNote', 'orderSend', 'orderSentTg', 'orderSaved', 'orderFailed', 'orderChanged',
  'ordersTitle', 'ordersEmpty', 'ordersTgOk', 'ordersTgOff', 'ordersTgConnect',
  'globalSearch', 'searchShopsTitle', 'searchListingsTitle', 'aiNoKey', 'aiReason', 'roomsMin', 'areaMin',
]

const TEXT = {
  cyr: [
    'Электроника ва гаджетлар', 'Маиший техника', 'Кийим-кечак ва пойабзал', 'Фармацевтика ва дорихоналар', 'Озиқ-овқат ва супермаркетлар', 'Қурилиш моллари ва сантехника', 'Авто эҳтиёт қисмлар ва тюнинг', 'Мебель ва уй-рўзғор буюмлари',
    'Гўзаллик ва парфюмерия', 'Агро ва фермер хўжалиги', 'Болалар дунёси ва ўйинчоқлар', 'Спорт ва соғлом турмуш', 'Китоблар, канцелярия ва совғалар', 'Ишлаб чиқариш ва улгуржи (оптом)', 'Гуллар', 'Бошқа',
    'Метан', 'Пропан', 'Маош (дан)', 'Маош (гача)', '«Гача» маоши «дан»дан кичик бўлмасин', 'Юкланмоқда…', 'Юклаб бўлмади, қайта уриниб кўринг', 'Янги имкониятлар ҳали ёқилмаган (supabase_v8.sql ишга туширилиши керак)', 'Эски расмларни Storage\'га кўчириш', 'Кўчирилди: {n}',
    'Дўкон QR коди (Юклаб олиш)', 'Телефон камераси билан сканер қилинг', 'PNG юклаб олиш',
    'Саватга қўшиш', 'Telegram орқали буюртма бериш', 'Саватча', 'Саватча бўш', 'Жами', 'Исмингиз', 'Етказиб бериш манзили', 'Изоҳ (ихтиёрий)', 'Буюртмани юбориш', '✅ Буюртма дўкон эгасининг Telegram\'ига юборилди', '✅ Буюртма сақланди. Сотувчида Telegram хабарнома уланмаган — тезроқ бўлиши учун қўнғироқ ҳам қилинг', 'Буюртмани юбориб бўлмади. Сотувчига қўнғироқ қилинг', 'Баъзи товарлар энди мавжуд эмас — саватчани текширинг',
    'Буюртмалар', 'Ҳали буюртма йўқ', 'Telegram уланган: буюртмалар @mish_authbot орқали келади', 'Буюртмалар Telegram\'га келиши учун ботни уланг', 'Telegram\'ни улаш',
    'Бутун платформадан қидириш: товар, дўкон, иш, уй, машина…', 'Дўконлар', 'Эълонлар', 'AI калити созланмаган', 'Сабаб', 'Хоналар (камида)', 'Майдони, м² (камида)',
  ],
  lat: [
    'Elektronika va gadjetlar', 'Maishiy texnika', 'Kiyim-kechak va poyabzal', 'Farmatsevtika va dorixonalar', 'Oziq-ovqat va supermarketlar', 'Qurilish mollari va santexnika', 'Avto ehtiyot qismlar va tyuning', "Mebel va uy-ro'zg'or buyumlari",
    "Go'zallik va parfyumeriya", "Agro va fermer xo'jaligi", "Bolalar dunyosi va o'yinchoqlar", "Sport va sog'lom turmush", "Kitoblar, kanselyariya va sovg'alar", 'Ishlab chiqarish va ulgurji (optom)', 'Gullar', 'Boshqa',
    'Metan', 'Propan', 'Maosh (dan)', 'Maosh (gacha)', "«Gacha» maoshi «dan»dan kichik bo'lmasin", 'Yuklanmoqda…', "Yuklab bo'lmadi, qayta urinib ko'ring", 'Yangi imkoniyatlar hali yoqilmagan (supabase_v8.sql ishga tushirilishi kerak)', "Eski rasmlarni Storage'ga ko'chirish", "Ko'chirildi: {n}",
    "Do'kon QR kodi (Yuklab olish)", 'Telefon kamerasi bilan skaner qiling', 'PNG yuklab olish',
    "Savatga qo'shish", 'Telegram orqali buyurtma berish', 'Savatcha', "Savatcha bo'sh", 'Jami', 'Ismingiz', 'Yetkazib berish manzili', 'Izoh (ixtiyoriy)', 'Buyurtmani yuborish', "✅ Buyurtma do'kon egasining Telegram'iga yuborildi", "✅ Buyurtma saqlandi. Sotuvchida Telegram xabarnoma ulanmagan — tezroq bo'lishi uchun qo'ng'iroq ham qiling", "Buyurtmani yuborib bo'lmadi. Sotuvchiga qo'ng'iroq qiling", "Ba'zi tovarlar endi mavjud emas — savatchani tekshiring",
    'Buyurtmalar', "Hali buyurtma yo'q", 'Telegram ulangan: buyurtmalar @mish_authbot orqali keladi', "Buyurtmalar Telegram'ga kelishi uchun botni ulang", "Telegram'ni ulash",
    "Butun platformadan qidirish: tovar, do'kon, ish, uy, mashina…", "Do'konlar", "E'lonlar", 'AI kaliti sozlanmagan', 'Sabab', 'Xonalar (kamida)', 'Maydoni, m² (kamida)',
  ],
  ru: [
    'Электроника и гаджеты', 'Бытовая техника', 'Одежда и обувь', 'Фармацевтика и аптеки', 'Продукты и супермаркеты', 'Стройматериалы и сантехника', 'Автозапчасти и тюнинг', 'Мебель и товары для дома',
    'Красота и парфюмерия', 'Агро и фермерство', 'Детский мир и игрушки', 'Спорт и здоровый образ жизни', 'Книги, канцтовары и подарки', 'Производство и опт', 'Цветы', 'Другое',
    'Метан', 'Пропан', 'Зарплата (от)', 'Зарплата (до)', 'Зарплата «до» не может быть меньше «от»', 'Загрузка…', 'Не удалось загрузить, повторите', 'Новые функции ещё не включены (нужно выполнить supabase_v8.sql)', 'Перенести старые фото в Storage', 'Перенесено: {n}',
    'QR-код магазина (скачать)', 'Отсканируйте камерой телефона', 'Скачать PNG',
    'В корзину', 'Заказать через Telegram', 'Корзина', 'Корзина пуста', 'Итого', 'Ваше имя', 'Адрес доставки', 'Комментарий (необязательно)', 'Отправить заказ', '✅ Заказ отправлен в Telegram владельца магазина', '✅ Заказ сохранён. У продавца не подключён Telegram — для скорости позвоните', 'Не удалось отправить заказ. Позвоните продавцу', 'Некоторых товаров уже нет — проверьте корзину',
    'Заказы', 'Заказов пока нет', 'Telegram подключён: заказы приходят через @mish_authbot', 'Подключите бота, чтобы получать заказы в Telegram', 'Подключить Telegram',
    'Поиск по всей платформе: товар, магазин, работа, жильё, авто…', 'Магазины', 'Объявления', 'Ключ AI не настроен', 'Причина', 'Комнат (от)', 'Площадь, м² (от)',
  ],
  en: [
    'Electronics & gadgets', 'Home appliances', 'Clothing & footwear', 'Pharmacy & medical', 'Groceries & supermarkets', 'Building materials & plumbing', 'Auto parts & tuning', 'Furniture & household',
    'Beauty & perfume', 'Agriculture & farming', 'Kids & toys', 'Sport & healthy living', 'Books, stationery & gifts', 'Manufacturing & wholesale', 'Flowers', 'Other',
    'Methane', 'Propane', 'Salary (from)', 'Salary (to)', 'Salary "to" cannot be lower than "from"', 'Loading…', 'Could not load, please retry', 'New features are not enabled yet (run supabase_v8.sql)', 'Move old images to Storage', 'Moved: {n}',
    'Shop QR code (download)', 'Scan with your phone camera', 'Download PNG',
    'Add to cart', 'Order via Telegram', 'Cart', 'The cart is empty', 'Total', 'Your name', 'Delivery address', 'Note (optional)', 'Send order', '✅ The order was sent to the shop owner on Telegram', '✅ The order was saved. The seller has no Telegram alerts — call them too', 'Could not send the order. Please call the seller', 'Some products are no longer available — check your cart',
    'Orders', 'No orders yet', 'Telegram connected: orders arrive via @mish_authbot', 'Connect the bot to receive orders in Telegram', 'Connect Telegram',
    'Search everything: products, shops, jobs, homes, cars…', 'Shops', 'Listings', 'AI key is not configured', 'Reason', 'Rooms (min)', 'Area, m² (min)',
  ],
}

export const V8_STRINGS = Object.fromEntries(
  Object.entries(TEXT).map(([lang, list]) => [lang, Object.fromEntries(KEYS.map((k, i) => [k, list[i]]))])
)
