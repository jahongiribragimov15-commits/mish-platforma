// v10: Telegram кириш, дўкон верификацияси ва иловани ўрнатиш матнлари.
const KEYS = [
  'tgBotWaiting', 'tgScanned', 'tgCodeLabel', 'tgBotBack', 'tgExpired', 'tgDoneTitle', 'tgDoneText', 'tgDoneStay',
  'verTitle', 'verApply', 'verPrivate', 'verType', 'verType_yatt', 'verType_mchj', 'verType_individual', 'verStir', 'verDoc', 'verPhoto', 'verOptional', 'verSend',
  'verPending', 'verRejected', 'verNeed', 'verBadStir', 'verNotReady', 'verLinkTg', 'verRequests', 'verApprove', 'verReject', 'verReason', 'verNotified', 'verNotNotified',
  'installApp', 'installIos1', 'installIos2', 'installIos3', 'installAnd1', 'installAnd2', 'installAnd3',
]

const TEXT = {
  cyr: [
    'Тасдиқлаш кутилмоқда… Ботда «Start», кейин «✅ Киришни тасдиқлаш» ни босинг', 'Энди ботда «✅ Киришни тасдиқлаш» ни босинг ёки кодни шу ерга ёзинг', 'Ботдан келган 6 хонали код', 'Тасдиқлагач шу браузерга қайтинг — ўзи киради', 'Кириш муддати ўтди, қайтадан уриниб кўринг', 'Тасдиқланди!', 'Энди Safari / Chrome браузерингизга қайтинг (ёки шу ерда давом этинг).', 'Шу ерда давом этиш',
    'Расмий тасдиқлаш (Верификация) олиш', 'Ариза юбориш', 'Ҳужжатларни фақат MIŞ администратори кўради.', 'Тадбиркорлик тури', 'ЯТТ', 'МЧЖ', 'Жисмоний шахс', 'СТИР (ихтиёрий)', 'Гувоҳнома расми', 'Дўкон биноси ёки пештахтаси расми', 'ихтиёрий', 'Аризани юбориш',
    'Аризангиз кўриб чиқилмоқда', 'Ариза рад этилди', 'Керакли расмларни юкланг', 'СТИР 9 ёки 14 та рақам бўлади', 'Верификация ҳали ёқилмаган (supabase_v10.sql ишга туширилиши керак)', 'Натижани Telegram’да олиш', 'Верификация аризалари', 'Тасдиқлаш', 'Рад этиш', 'Рад этиш сабабини ёзинг, кейин яна «Рад этиш» ни босинг', 'Дўкон эгасига Telegram’да хабар юборилди', 'Қарор сақланди, лекин эгасининг Telegram’и уланмаган — хабар бормади',
    'MIŞ иловасини телефонга ўрнатиш', 'Safari’да «Улашиш» (⬆️) тугмасини босинг (бошқа браузерда бўлсангиз, аввал Safari’да очинг).', '«Бош экранга қўшиш» (Add to Home Screen) ни танланг.', '«Қўшиш» ни босинг — MIŞ бош экранда пайдо бўлади.', 'Chrome менюсини (⋮) очинг.', '«Иловани ўрнатиш» ёки «Бош экранга қўшиш» ни танланг.', 'Тасдиқланг — MIŞ бош экранда пайдо бўлади.',
  ],
  lat: [
    'Tasdiqlash kutilmoqda… Botda «Start», keyin «✅ Киришни тасдиқлаш» ni bosing', "Endi botda «✅ Киришни тасдиқлаш» ni bosing yoki kodni shu yerga yozing", 'Botdan kelgan 6 xonali kod', "Tasdiqlagach shu brauzerga qayting — o'zi kiradi", "Kirish muddati o'tdi, qaytadan urinib ko'ring", 'Tasdiqlandi!', 'Endi Safari / Chrome brauzeringizga qayting (yoki shu yerda davom eting).', 'Shu yerda davom etish',
    'Rasmiy tasdiqlash (Verifikatsiya) olish', 'Ariza yuborish', "Hujjatlarni faqat MIŞ administratori ko'radi.", 'Tadbirkorlik turi', 'YaTT', 'MChJ', 'Jismoniy shaxs', 'STIR (ixtiyoriy)', 'Guvohnoma rasmi', "Do'kon binosi yoki peshtaxtasi rasmi", 'ixtiyoriy', 'Arizani yuborish',
    "Arizangiz ko'rib chiqilmoqda", 'Ariza rad etildi', 'Kerakli rasmlarni yuklang', "STIR 9 yoki 14 ta raqam bo'ladi", 'Verifikatsiya hali yoqilmagan (supabase_v10.sql ishga tushirilishi kerak)', 'Natijani Telegram’da olish', 'Verifikatsiya arizalari', 'Tasdiqlash', 'Rad etish', 'Rad etish sababini yozing, keyin yana «Rad etish» ni bosing', "Do'kon egasiga Telegram’da xabar yuborildi", 'Qaror saqlandi, lekin egasining Telegram’i ulanmagan — xabar bormadi',
    "MIŞ ilovasini telefonga o'rnatish", "Safari’da «Ulashish» (⬆️) tugmasini bosing (boshqa brauzerda bo'lsangiz, avval Safari’da oching).", "«Bosh ekranga qo'shish» (Add to Home Screen) ni tanlang.", "«Qo'shish» ni bosing — MIŞ bosh ekranda paydo bo'ladi.", 'Chrome menyusini (⋮) oching.', "«Ilovani o'rnatish» yoki «Bosh ekranga qo'shish» ni tanlang.", "Tasdiqlang — MIŞ bosh ekranda paydo bo'ladi.",
  ],
  ru: [
    'Ждём подтверждения… В боте нажмите «Start», затем «✅ Киришни тасдиқлаш»', 'Теперь нажмите «✅ Киришни тасдиқлаш» в боте или введите код здесь', '6-значный код из бота', 'После подтверждения вернитесь в этот браузер — вход выполнится сам', 'Время входа истекло, попробуйте снова', 'Подтверждено!', 'Вернитесь в Safari / Chrome (или продолжите здесь).', 'Продолжить здесь',
    'Официальная верификация', 'Подать заявку', 'Документы видит только администратор MIŞ.', 'Форма деятельности', 'ИП (ЯТТ)', 'ООО (МЧЖ)', 'Физическое лицо', 'ИНН (необязательно)', 'Фото свидетельства', 'Фото здания или прилавка', 'необязательно', 'Отправить заявку',
    'Заявка на рассмотрении', 'Заявка отклонена', 'Загрузите нужные фото', 'ИНН — это 9 или 14 цифр', 'Верификация ещё не включена (нужно выполнить supabase_v10.sql)', 'Получить результат в Telegram', 'Заявки на верификацию', 'Подтвердить', 'Отклонить', 'Напишите причину и нажмите «Отклонить» ещё раз', 'Владельцу отправлено сообщение в Telegram', 'Решение сохранено, но Telegram владельца не подключён — сообщение не ушло',
    'Установить приложение MIŞ на телефон', 'В Safari нажмите «Поделиться» (⬆️). Если открыт другой браузер, сначала откройте в Safari.', 'Выберите «На экран Домой» (Add to Home Screen).', 'Нажмите «Добавить» — MIŞ появится на главном экране.', 'Откройте меню Chrome (⋮).', 'Выберите «Установить приложение» или «Добавить на главный экран».', 'Подтвердите — MIŞ появится на главном экране.',
  ],
  en: [
    'Waiting for confirmation… In the bot press «Start», then «✅ Киришни тасдиқлаш»', 'Now press «✅ Киришни тасдиқлаш» in the bot, or type the code here', '6-digit code from the bot', 'After confirming, come back to this browser — you are signed in automatically', 'The login expired, please try again', 'Confirmed!', 'Go back to Safari / Chrome (or continue here).', 'Continue here',
    'Get official verification', 'Apply', 'Only the MIŞ administrator can see these documents.', 'Business type', 'Sole proprietor', 'LLC', 'Individual', 'Tax ID (optional)', 'Registration certificate photo', 'Photo of the shop front or counter', 'optional', 'Send application',
    'Your application is under review', 'Application rejected', 'Upload the required photos', 'A tax ID has 9 or 14 digits', 'Verification is not enabled yet (run supabase_v10.sql)', 'Get the result in Telegram', 'Verification requests', 'Approve', 'Reject', 'Type the reason, then press «Reject» again', 'The shop owner was notified in Telegram', 'Saved, but the owner has no Telegram linked — no message was sent',
    'Install the MIŞ app on your phone', 'In Safari tap Share (⬆️). In another browser, open this page in Safari first.', 'Choose «Add to Home Screen».', 'Tap «Add» — MIŞ appears on your home screen.', 'Open the Chrome menu (⋮).', 'Choose «Install app» or «Add to Home screen».', 'Confirm — MIŞ appears on your home screen.',
  ],
}

export const V10_STRINGS = Object.fromEntries(
  Object.entries(TEXT).map(([lang, list]) => [lang, Object.fromEntries(KEYS.map((k, i) => [k, list[i]]))])
)
