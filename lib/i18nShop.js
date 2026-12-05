// Дўконлар, расм таҳлили ва саҳифалаш матнлари.
const KEYS = [
  'hubShops', 'hubShopsSub', 'shopsTitle', 'shopsSub', 'shopOpen', 'shopManage', 'shopEdit', 'shopView', 'shopSearch', 'shopsEmpty',
  'shopName', 'shopSlug', 'shopCategory', 'shopDesc', 'shopHours', 'shopAddress', 'shopLogo', 'shopBanner', 'shopUpload',
  'shopSlugTaken', 'shopSlugBad', 'shopsNotReady', 'shopSaveError', 'shopLoadError', 'shopNotFound', 'shopVerified', 'shopChat',
  'shopAddItem', 'shopGoods', 'shopNoGoods', 'shopOnMap', 'logoAI', 'logoMore', 'logoHint', 'logoNeedName',
  'shopCat_food', 'shopCat_clothes', 'shopCat_electronics', 'shopCat_home', 'shopCat_beauty', 'shopCat_build', 'shopCat_auto', 'shopCat_kids', 'shopCat_flowers', 'shopCat_other',
  'aiPhoto', 'aiImagePrompt', 'pagePrev', 'pageNext', 'adminShops', 'adminNoPass', 'adminActionFailed',
]

const TEXT = {
  cyr: [
    'MIŞ Дўконлар (Онлайн бозор)', 'Дўконларни кўринг ёки ўзингизникини очинг', 'MIŞ Дўконлар', 'Онлайн бозор: ҳар бир сотувчининг ўз витринаси', 'Ўз дўконимни очиш', 'Дўконимни бошқариш', 'Дўконни таҳрирлаш', 'Дўконимни кўриш', 'Дўкон номи бўйича қидириш', 'Ҳали дўкон йўқ',
    'Дўкон номи', 'Қисқа манзил (лотинча)', 'Йўналиши', 'Тавсиф', 'Иш вақти', 'Манзил', 'Логотип', 'Муқова (баннер)', 'Расм юклаш',
    'Бу манзил банд, бошқасини танланг', 'Манзил 3–32 та лотин ҳарфи, рақам ёки «-» бўлсин', 'Дўконлар ҳали ёқилмаган (supabase_shops.sql ишга туширилиши керак)', 'Дўконни сақлаб бўлмади', 'Юклаб бўлмади, қайта уриниб кўринг', 'Дўкон топилмади', 'Тасдиқланган дўкон', 'Дўкон билан чат',
    'Товар қўшиш', 'Товарлар', 'Ҳали товар йўқ', 'Харитада', 'AI билан логотип ясаш', 'Яна вариант', 'Ёққан вариантни босинг — у дўкон логотипи бўлади', 'Аввал дўкон номини ёзинг',
    'Озиқ-овқат', 'Кийим-кечак', 'Электроника', 'Уй-рўзғор', 'Гўзаллик', 'Қурилиш', 'Авто эҳтиёт қисмлар', 'Болалар учун', 'Гуллар ва совғалар', 'Бошқа',
    'Расм юклаш', 'Шу расмни таҳлил қилиб беринг', 'Олдинги', 'Кейинги', 'Дўконлар', 'Серверда ADMIN_PASSWORD созланмаган', 'Амал бажарилмади',
  ],
  lat: [
    "MIŞ Do'konlar (Onlayn bozor)", "Do'konlarni ko'ring yoki o'zingiznikini oching", "MIŞ Do'konlar", "Onlayn bozor: har bir sotuvchining o'z vitrinasi", "O'z do'konimni ochish", "Do'konimni boshqarish", "Do'konni tahrirlash", "Do'konimni ko'rish", "Do'kon nomi bo'yicha qidirish", "Hali do'kon yo'q",
    "Do'kon nomi", 'Qisqa manzil (lotincha)', "Yo'nalishi", 'Tavsif', 'Ish vaqti', 'Manzil', 'Logotip', 'Muqova (banner)', 'Rasm yuklash',
    'Bu manzil band, boshqasini tanlang', "Manzil 3–32 ta lotin harfi, raqam yoki «-» bo'lsin", "Do'konlar hali yoqilmagan (supabase_shops.sql ishga tushirilishi kerak)", "Do'konni saqlab bo'lmadi", "Yuklab bo'lmadi, qayta urinib ko'ring", "Do'kon topilmadi", "Tasdiqlangan do'kon", "Do'kon bilan chat",
    "Tovar qo'shish", 'Tovarlar', "Hali tovar yo'q", 'Xaritada', 'AI bilan logotip yasash', 'Yana variant', "Yoqqan variantni bosing — u do'kon logotipi bo'ladi", "Avval do'kon nomini yozing",
    'Oziq-ovqat', 'Kiyim-kechak', 'Elektronika', "Uy-ro'zg'or", "Go'zallik", 'Qurilish', 'Avto ehtiyot qismlar', 'Bolalar uchun', "Gullar va sovg'alar", 'Boshqa',
    'Rasm yuklash', 'Shu rasmni tahlil qilib bering', 'Oldingi', 'Keyingi', "Do'konlar", 'Serverda ADMIN_PASSWORD sozlanmagan', 'Amal bajarilmadi',
  ],
  ru: [
    'MIŞ Магазины (онлайн-рынок)', 'Смотрите магазины или откройте свой', 'MIŞ Магазины', 'Онлайн-рынок: у каждого продавца своя витрина', 'Открыть свой магазин', 'Управлять магазином', 'Редактировать магазин', 'Мой магазин', 'Поиск по названию', 'Магазинов пока нет',
    'Название магазина', 'Короткий адрес (латиницей)', 'Направление', 'Описание', 'Часы работы', 'Адрес', 'Логотип', 'Обложка (баннер)', 'Загрузить фото',
    'Этот адрес занят', 'Адрес: 3–32 латинские буквы, цифры или «-»', 'Магазины ещё не включены (нужно выполнить supabase_shops.sql)', 'Не удалось сохранить магазин', 'Не удалось загрузить, повторите', 'Магазин не найден', 'Проверенный магазин', 'Чат с магазином',
    'Добавить товар', 'Товары', 'Товаров пока нет', 'На карте', 'Создать логотип с AI', 'Ещё варианты', 'Нажмите на вариант — он станет логотипом', 'Сначала введите название',
    'Продукты', 'Одежда', 'Электроника', 'Для дома', 'Красота', 'Стройка', 'Автозапчасти', 'Детские товары', 'Цветы и подарки', 'Другое',
    'Загрузить фото', 'Проанализируйте это фото', 'Назад', 'Дальше', 'Магазины', 'На сервере не задан ADMIN_PASSWORD', 'Действие не выполнено',
  ],
  en: [
    'MIŞ Shops (online market)', 'Browse shops or open your own', 'MIŞ Shops', 'Online market: every seller has a storefront', 'Open my shop', 'Manage my shop', 'Edit shop', 'View my shop', 'Search by shop name', 'No shops yet',
    'Shop name', 'Short address (latin)', 'Category', 'Description', 'Opening hours', 'Address', 'Logo', 'Cover banner', 'Upload image',
    'This address is taken', 'Address must be 3–32 latin letters, digits or "-"', 'Shops are not enabled yet (run supabase_shops.sql)', 'Could not save the shop', 'Could not load, please retry', 'Shop not found', 'Verified shop', 'Chat with shop',
    'Add product', 'Products', 'No products yet', 'On the map', 'Make a logo with AI', 'More options', 'Tap the one you like to use it', 'Enter the shop name first',
    'Groceries', 'Clothing', 'Electronics', 'Home', 'Beauty', 'Construction', 'Auto parts', 'Kids', 'Flowers & gifts', 'Other',
    'Upload photo', 'Please analyse this photo', 'Previous', 'Next', 'Shops', 'ADMIN_PASSWORD is not set on the server', 'The action failed',
  ],
}

export const SHOP_STRINGS = Object.fromEntries(
  Object.entries(TEXT).map(([lang, list]) => [lang, Object.fromEntries(KEYS.map((k, i) => [k, list[i]]))])
)
