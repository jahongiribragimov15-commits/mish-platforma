// MIŞ (mish.uz) ҳуқуқий матнлари: Махфийлик сиёсати, Фойдаланиш шартлари, Аккаунтни ўчириш.
// uz — лотин (асосий), ru, en. Кирилл ёзуви uz матнидан автоматик ўгирилади (lib/translit).
// Матнни ўзгартирсангиз, UPDATED санасини ҳам янгиланг.

export const UPDATED = '2026-12-15'
export const LEGAL_LANGS = ['uz', 'cyr', 'ru', 'en']
export const LANG_LABEL = { uz: "O'zbekcha", cyr: 'Ўзбекча', ru: 'Русский', en: 'English' }

const BOT = process.env.NEXT_PUBLIC_TELEGRAM_BOT_NAME || ''
const EMAIL = process.env.NEXT_PUBLIC_CONTACT_EMAIL || ''
export const CONTACT = { bot: BOT, email: EMAIL }

const contactLine = {
  uz: `Savollar va so'rovlar uchun: ${BOT ? `Telegram — @${BOT}` : 'sayt orqali Telegram bot'}${EMAIL ? `, email — ${EMAIL}` : ''}. Murojaatlarga 30 kun ichida javob beramiz.`,
  ru: `Для вопросов и запросов: ${BOT ? `Telegram — @${BOT}` : 'Telegram-бот на сайте'}${EMAIL ? `, email — ${EMAIL}` : ''}. Мы отвечаем в течение 30 дней.`,
  en: `For questions and requests: ${BOT ? `Telegram — @${BOT}` : 'the Telegram bot linked on the website'}${EMAIL ? `, email — ${EMAIL}` : ''}. We respond within 30 days.`,
}

export const PRIVACY = {
  uz: {
    title: 'Maxfiylik siyosati',
    intro: "Ushbu siyosat MIŞ (Mish) platformasi — mish.uz sayti va MIŞ Android ilovasi (keyingi o'rinlarda «Xizmat») qanday ma'lumotlarni yig'ishi, nima uchun ishlatishi, kim bilan ulashishi va siz ularni qanday o'chirishingiz mumkinligini tushuntiradi. Xizmat bepul, unda reklama va pullik to'lovlar yo'q.",
    sections: [
      { h: "1. Qanday ma'lumotlarni yig'amiz", list: [
        "Akkaunt: ism, telefon raqami yoki email, kirish usuli (Telegram, Google, Apple, telefon raqamiga Telegram, WhatsApp yoki SMS orqali kelgan kod, yoki parol). Telegram orqali kirsangiz — Telegram ID, foydalanuvchi nomi va profil rasmi; Google orqali — email, ism va rasm; Apple orqali — email (yashirilgan bo'lishi mumkin) va ism.",
        "Telefon tasdiqlash: kirish kodi 5 daqiqa amal qiladi va bazada faqat xeshlangan holda saqlanadi. Telefon raqamingizni Telegram bot orqali «Kontakt yuborish» bilan ham tasdiqlashingiz mumkin.",
        "Ijtimoiy havolalar: profil yoki do'konga qo'shgan Telegram, WhatsApp va Instagram manzillaringiz. Ular tasdiqlangandan so'ng boshqalarga ko'rinadi.",
        "Parol: faqat scrypt algoritmi bilan tuzlangan xesh ko'rinishida saqlanadi. Parolingizning o'zini hech kim, jumladan biz ham ko'ra olmaymiz.",
        "Profil: ism-familiya, telefon, Telegram foydalanuvchi nomi, viloyat va tuman, profil rasmi.",
        "E'lonlar va do'konlar: matn, rasmlar, narx, manzil (viloyat, tuman, ixtiyoriy xarita nuqtasi), ovozli izoh, aloqa telefoni. E'londagi telefon raqami va ism hammaga ko'rinadi — buni e'lon joylashda o'zingiz tanlaysiz.",
        "Do'kon verifikatsiyasi: STIR, hujjat surati va selfi. Ular yopiq omborda saqlanadi va faqat administrator 10 daqiqalik vaqtinchalik havola orqali ko'radi.",
        "Xabarlar va buyurtmalar: chatdagi matn, stikerlar va ovozli xabarlar; buyurtmada ko'rsatilgan ism, telefon va manzil (faqat do'kon egasiga yuboriladi).",
        "Guruhlar: guruh nomi, rasmi, a'zolar ro'yxati va guruhdagi xabarlar. Ular faqat shu guruh a'zolariga ko'rinadi.",
        "Kontaktlarim: chatdagi suhbatdoshni o'zingiz yozgan nom bilan saqlasangiz, bu nom faqat sizga ko'rinadi. Uni istalgan vaqtda o'zgartirish yoki o'chirish mumkin.",
        "Audio va video qo'ng'iroqlar: ovoz va tasvir qurilmalar o'rtasida to'g'ridan-to'g'ri (WebRTC, shifrlangan) uzatiladi, yozib olinmaydi va serverda saqlanmaydi. Biz faqat qo'ng'iroq ma'lumotini saqlaymiz: kim kimga (yoki qaysi guruhda), qachon qo'ng'iroq qilgani va holati (javob berildi, o'tkazib yuborildi, rad etildi). Ulanish o'rnatish uchun IP manzilingiz suhbatdoshingizga va ochiq STUN serverlariga ko'rinadi. Kamera va mikrofon faqat qo'ng'iroq paytida, sizning ruxsatingiz bilan ishlatiladi.",
        "Qo'llab-quvvatlash: ilova ichidagi «🆘 Qo'llab-quvvatlash» chatiga yozgan xabarlaringiz.",
        "Shikoyatlar va bloklar: kim, nima ustidan va qaysi sabab bilan shikoyat qilgani (AI javobidan shikoyat qilsangiz, savolingiz va AI javobi ham saqlanadi); siz bloklagan foydalanuvchilar ro'yxati.",
        "Saqlangan qidiruvlar va taklif (referal) kodlari.",
        "Texnik ma'lumot: IP manzil spam va ko'p urinishlardan himoya uchun vaqtincha, xeshlangan holda ishlatiladi. Joylashuv (GPS) faqat brauzerda ruxsat bersangiz olinadi: xaritada nuqta tanlash va e'longacha masofani ko'rsatish uchun. Masofa qurilmangizda hisoblanadi; joylashuvingiz serverimizga faqat o'zingiz e'longa, do'konga yoki chatga qo'shsangiz yuboriladi. Chatda yuborilgan lokatsiya suhbatdoshingizga ko'rinadi.",
        "Faollik vaqti: ilovani oxirgi marta qachon ochganingiz. Uni faqat siz o'zingiz xabar yozgan suhbatdoshlaringiz profilingizda ko'radi; bloklangan odamlar va do'kon chatlari bundan mustasno.",
      ] },
      { h: "2. Ma'lumotlardan qanday foydalanamiz", list: [
        "Akkauntga kirish va uni himoya qilish, e'lon va do'konlarni ko'rsatish, sotuvchi va xaridorni bog'lash.",
        "Telegram orqali bildirishnoma yuborish (yangi xabar, buyurtma, saqlangan qidiruv bo'yicha yangi e'lon) — faqat siz Telegram'ni ulasangiz.",
        "Push-bildirishnoma (yangi xabar, narx taklifi, qo'ng'iroq) — faqat siz ruxsat bersangiz. Buning uchun qurilmangizning bildirishnoma manzili saqlanadi; menyudan o'chirsangiz yoki akkauntdan chiqsangiz, u bekor bo'ladi. Ekranda xabar matni emas, faqat yuboruvchi ismi va xabar turi chiqadi.",
        "Firibgarlik, spam va qoidabuzarliklarga qarshi kurash, shikoyatlarni ko'rib chiqish.",
        "AI yordamchi: siz yozgan savol va yuborgan rasm javob tayyorlash uchun AI xizmatiga uzatiladi. E'lon berishda «AI bilan to'ldirish» tugmasini bossangiz, birinchi rasm va yozgan tavsifingiz yuboriladi. Ovozli qidiruvda gapingizni brauzeringiz yoki AI xizmati matnga aylantiradi. Biz bu so'rovdagi rasm va ovozni saqlamaymiz.",
        "Qo'llab-quvvatlash: murojaatingiz haqida administratorga Telegram orqali xabar boriladi. Operator javob berguncha AI avtomatik javob beradi — buning uchun so'nggi xabarlaringiz matni AI xizmatiga uzatiladi.",
        "Ma'lumotlaringiz reklama uchun ishlatilmaydi, sotilmaydi va profil tuzish uchun uchinchi tomonga berilmaydi.",
      ] },
      { h: "3. Uchinchi tomon xizmatlari", list: [
        "Supabase — ma'lumotlar bazasi, fayllar ombori va Google/email orqali kirish.",
        "Vercel — sayt xostingi.",
        "Telegram — bot orqali kirish, bildirishnomalar va Telegram Gateway orqali tasdiqlash kodlari.",
        "Google (FCM), Apple, Mozilla va Microsoft push xizmatlari — bildirishnomani qurilmangizga shifrlangan holda yetkazadi.",
        "VerifyWay — telefon raqamingizga tasdiqlash kodini Telegram yoki WhatsApp orqali yetkazadi (unga faqat telefon raqami va kod uzatiladi); Eskiz — zaxira SMS.",
        "Google — «Google orqali kirish»; Apple — «Apple orqali kirish».",
        "Groq va Google Gemini — AI yordamchi, rasmdan e'lon to'ldirish, ovozli qidiruv va qo'llab-quvvatlash chatidagi avtomatik javoblar (faqat siz ulardan foydalanganda).",
        "Google va Cloudflare STUN serverlari — audio/video qo'ng'iroqda ulanishni o'rnatish (ular faqat IP manzil va tarmoq portini ko'radi). Ba'zi tarmoqlarda qo'ng'iroq shifrlangan holda TURN server orqali uzatilishi mumkin — u ham ovoz va tasvirni o'qiy olmaydi.",
        "CARTO va OpenStreetMap — xarita tasvirlari, © OpenStreetMap contributors (openstreetmap.org/copyright), © CARTO (ular IP manzilingizni va ko'rilayotgan hududni ko'radi).",
        "Photon (komoot) va Nominatim — manzil qidirish: qidiruv matni va xaritaning markazi ularga yuboriladi. Yandex va Google Maps havolalari faqat siz bosganingizda ochiladi.",
        "Har bir xizmat ma'lumotni faqat o'z vazifasini bajarish uchun oladi va o'z maxfiylik siyosatiga amal qiladi.",
      ] },
      { h: "4. Cookie va qurilmada saqlash", list: [
        "mish_session — HttpOnly, Secure cookie. Ilova yopilib qayta ochilganda ham akkauntingizdan chiqib ketmasligingiz uchun 30 kun saqlanadi. JavaScript uni o'qiy olmaydi.",
        "Brauzer xotirasida (localStorage) til, tun/kun rejimi, sevimli e'lonlar va kirish sessiyasi saqlanadi.",
        "Ilova tez ochilishi va internetsiz ishlashi uchun qurilmangiz xotirasida (IndexedDB va kesh) oxirgi ko'rilgan e'lonlar, do'konlar, kontaktlar, chatlar ro'yxati, oxirgi yozishmalar va rasmlar nusxasi saqlanadi. «Shaxsiy seyf» va yashirin chatlar saqlanmaydi. Akkauntdan chiqsangiz, shaxsiy nusxalar o'chadi.",
        "Reklama yoki kuzatuv cookie'lari ishlatilmaydi.",
      ] },
      { h: "5. Saqlash muddati", list: [
        "Akkaunt va unga tegishli ma'lumotlar siz akkauntni o'chirguningizcha saqlanadi.",
        "E'lonlar 90 kun faol turadi, so'ng arxivga o'tadi: arxivdagi e'lon boshqalarga ko'rinmaydi, siz uni qayta faollashtirishingiz yoki o'chirishingiz mumkin. Shoshilinch e'lonlar 72 soatgacha turadi va o'chiriladi. Tasdiqlangan do'konlar e'lonlari muddatsiz.",
        "Tasdiqlash kodlari ishlatilgandan so'ng darhol, kirish sessiyalari 15 daqiqada o'chadi.",
        "Qo'ng'iroqni ulash signallari 2 soat ichida o'chadi; qo'ng'iroqlar tarixi akkaunt o'chirilguncha saqlanadi.",
        "Akkaunt o'chirilganda barcha ma'lumotlar darhol o'chiriladi; zaxira nusxalaridan 30 kun ichida butunlay yo'qoladi.",
      ] },
      { h: '6. Sizning huquqlaringiz', list: [
        "Profilingizdagi ma'lumotlarni istalgan vaqtda ko'rish va o'zgartirish.",
        "E'lon, do'kon va xabarlaringizni o'chirish.",
        "Akkaunt va barcha ma'lumotlarni o'chirish: Profil → «🗑️ Akkaunt va barcha ma'lumotlarni o'chirish». Batafsil: mish.uz/delete-account.",
        "Telegram bildirishnomalarini o'chirish va har qanday foydalanuvchini bloklash.",
      ] },
      { h: '7. Xavfsizlik', p: "Barcha ulanishlar HTTPS orqali shifrlangan. Parollar scrypt bilan xeshlanadi, sessiyalar imzolanadi, ma'lumotlar bazasiga faqat server kira oladi (Row Level Security), verifikatsiya hujjatlari yopiq omborda saqlanadi." },
      { h: '8. Bolalar', p: "Xizmat 18 yoshdan katta foydalanuvchilar uchun mo'ljallangan. 18 yoshga to'lmagan bolaning ma'lumotlari yig'ilganini bilsak, ularni o'chiramiz." },
      { h: "9. O'zgarishlar va aloqa", p: "Siyosat o'zgarsa, ushbu sahifadagi sana yangilanadi; muhim o'zgarishlar haqida ilovada xabar beramiz. " + contactLine.uz },
    ],
  },
  ru: {
    title: 'Политика конфиденциальности',
    intro: 'Эта политика объясняет, какие данные собирает платформа MIŞ (Mish) — сайт mish.uz и Android-приложение MIŞ (далее «Сервис»), зачем они используются, кому передаются и как их удалить. Сервис бесплатный, в нём нет рекламы и платных платежей.',
    sections: [
      { h: '1. Какие данные мы собираем', list: [
        'Аккаунт: имя, номер телефона или email, способ входа (Telegram, Google, Apple, код на номер телефона через Telegram, WhatsApp или SMS, либо пароль). При входе через Telegram — Telegram ID, имя пользователя и фото профиля; через Google — email, имя и фото; через Apple — email (может быть скрыт) и имя.',
        'Подтверждение телефона: код входа действует 5 минут и хранится в базе только в виде хеша. Номер также можно подтвердить через Telegram-бота кнопкой «Отправить контакт».',
        'Ссылки на соцсети: Telegram, WhatsApp и Instagram, которые вы добавили в профиль или магазин. После подтверждения они видны другим.',
        'Пароль хранится только в виде хеша scrypt с солью. Сам пароль не может увидеть никто, включая нас.',
        'Профиль: имя и фамилия, телефон, Telegram-ник, область и район, фото.',
        'Объявления и магазины: текст, фото, цена, адрес (область, район, необязательная точка на карте), голосовое описание, контактный телефон. Телефон и имя в объявлении видны всем — вы сами выбираете это при публикации.',
        'Верификация магазина: ИНН (STIR), фото документа и селфи. Хранятся в закрытом хранилище, их видит только администратор по временной ссылке на 10 минут.',
        'Сообщения и заказы: текст, стикеры и голосовые сообщения в чате; имя, телефон и адрес из заказа (передаются только владельцу магазина).',
        'Группы: название, фото, список участников и сообщения группы. Их видят только участники этой группы.',
        'Мои контакты: если вы сохраните собеседника под своим именем, это имя видите только вы. Его можно изменить или удалить в любой момент.',
        'Аудио- и видеозвонки: звук и изображение передаются напрямую между устройствами (WebRTC, с шифрованием), не записываются и не хранятся на сервере. Мы храним только данные о звонке: кто кому (или в какой группе) и когда звонил, и его статус (принят, пропущен, отклонён). Для установки соединения ваш IP-адрес виден собеседнику и публичным STUN-серверам. Камера и микрофон используются только во время звонка и с вашего разрешения.',
        'Поддержка: сообщения, которые вы пишете в чат «🆘 Поддержка» внутри приложения.',
        'Жалобы и блокировки: кто, на что и по какой причине пожаловался (при жалобе на ответ AI сохраняются ваш вопрос и ответ AI); список заблокированных вами пользователей.',
        'Сохранённые поиски и реферальные коды.',
        'Технические данные: IP-адрес используется временно и в хешированном виде для защиты от спама и перебора. Геолокация берётся только с вашего разрешения в браузере: для выбора точки на карте и показа расстояния до объявления. Расстояние считается на вашем устройстве; на наш сервер ваше местоположение попадает, только если вы сами добавите его в объявление, магазин или чат. Локацию из чата видит ваш собеседник.',
        "Время активности: когда вы последний раз открывали приложение. Его видят в вашем профиле только собеседники, которым вы сами писали; это не относится к заблокированным людям и чатам магазинов.",
      ] },
      { h: '2. Как мы используем данные', list: [
        'Вход в аккаунт и его защита, показ объявлений и магазинов, связь продавца и покупателя.',
        'Уведомления в Telegram (новое сообщение, заказ, новое объявление по сохранённому поиску) — только если вы подключили Telegram.',
        'Push-уведомления (новое сообщение, предложение цены, звонок) — только с вашего разрешения. Для этого хранится адрес уведомлений вашего устройства; он отключается, если выключить их в меню или выйти из аккаунта. На экране видно не текст сообщения, а только имя отправителя и тип.',
        'Борьба с мошенничеством, спамом и нарушениями, рассмотрение жалоб.',
        'AI-помощник: ваш вопрос и фото передаются AI-сервису для подготовки ответа. Если при подаче объявления нажать «Заполнить с AI», отправляются первое фото и ваше описание. При голосовом поиске речь в текст превращает ваш браузер или AI-сервис. Фото и звук из этих запросов мы не храним.',
        'Поддержка: администратор получает уведомление о вашем обращении в Telegram. Пока оператор не ответил, AI отвечает автоматически — для этого текст ваших последних сообщений передаётся AI-сервису.',
        'Данные не используются для рекламы, не продаются и не передаются третьим лицам для профилирования.',
      ] },
      { h: '3. Сторонние сервисы', list: [
        'Supabase — база данных, файловое хранилище и вход через Google/email.',
        'Vercel — хостинг сайта.',
        'Telegram — вход через бота, уведомления и коды подтверждения через Telegram Gateway.',
        'Push-сервисы Google (FCM), Apple, Mozilla и Microsoft — доставляют уведомления на ваше устройство в зашифрованном виде.',
        'VerifyWay — доставляет код подтверждения на ваш номер через Telegram или WhatsApp (передаются только номер телефона и код); Eskiz — резервные SMS.',
        'Apple — «Вход через Apple».',
        'Google — «Войти через Google».',
        'Groq и Google Gemini — ответы AI-помощника, заполнение объявления по фото, голосовой поиск и автоответы в чате поддержки (только при их использовании).',
        'STUN-серверы Google и Cloudflare — установка соединения для аудио- и видеозвонков (видят только IP-адрес и сетевой порт). В некоторых сетях звонок может идти в зашифрованном виде через TURN-сервер — он тоже не может прочитать звук и изображение.',
        'CARTO и OpenStreetMap — изображения карт, © OpenStreetMap contributors (openstreetmap.org/copyright), © CARTO (они видят ваш IP-адрес и просматриваемый участок).',
        'Photon (komoot) и Nominatim — поиск адреса: им передаются текст запроса и центр карты. Ссылки на Яндекс и Google Карты открываются только по вашему нажатию.',
        'Каждый сервис получает данные только для своей функции и следует своей политике конфиденциальности.',
      ] },
      { h: '4. Cookie и хранение на устройстве', list: [
        'mish_session — HttpOnly и Secure cookie на 30 дней, чтобы вы оставались в аккаунте после закрытия приложения. JavaScript не может её прочитать.',
        'В памяти браузера (localStorage) хранятся язык, тема, избранное и сессия входа.',
        "Чтобы приложение открывалось быстро и работало без интернета, в памяти устройства (IndexedDB и кэш) хранится копия последних объявлений, магазинов, контактов, списка чатов, последних переписок и фото. «Личный сейф» и скрытые чаты не сохраняются. При выходе из аккаунта личные копии удаляются.",
        'Рекламные и отслеживающие cookie не используются.',
      ] },
      { h: '5. Сроки хранения', list: [
        'Аккаунт и связанные данные хранятся, пока вы не удалите аккаунт.',
        'Объявления активны 90 дней, затем уходят в архив: другим они не видны, вы можете снова активировать или удалить их. Срочные объявления активны до 72 часов и удаляются. Объявления проверенных магазинов — без срока.',
        'Коды подтверждения удаляются сразу после использования, сессии входа — через 15 минут.',
        'Сигналы соединения звонков удаляются в течение 2 часов; история звонков хранится до удаления аккаунта.',
        'При удалении аккаунта все данные удаляются сразу; из резервных копий — в течение 30 дней.',
      ] },
      { h: '6. Ваши права', list: [
        'Просматривать и изменять данные профиля в любое время.',
        'Удалять свои объявления, магазин и сообщения.',
        'Удалить аккаунт и все данные: Профиль → «🗑️ Удалить аккаунт и все данные». Подробнее: mish.uz/delete-account.',
        'Отключить уведомления Telegram и заблокировать любого пользователя.',
      ] },
      { h: '7. Безопасность', p: 'Все соединения шифруются по HTTPS. Пароли хешируются scrypt, сессии подписываются, доступ к базе есть только у сервера (Row Level Security), документы верификации хранятся в закрытом хранилище.' },
      { h: '8. Дети', p: 'Сервис предназначен для пользователей старше 18 лет. Если мы узнаем, что собрали данные ребёнка младше 18 лет, мы их удалим.' },
      { h: '9. Изменения и контакты', p: 'При изменении политики обновляется дата на этой странице; о важных изменениях сообщим в приложении. ' + contactLine.ru },
    ],
  },
  en: {
    title: 'Privacy Policy',
    intro: 'This policy explains what data the MIŞ (Mish) platform — the mish.uz website and the MIŞ Android app (the “Service”) — collects, why, who it is shared with, and how you can delete it. The Service is free, with no ads and no in-app payments.',
    sections: [
      { h: '1. Data we collect', list: [
        'Account: name, phone number or email, and sign-in method (Telegram, Google, Apple, a code sent to your phone via Telegram, WhatsApp or SMS, or a password). With Telegram sign-in we receive your Telegram ID, username and profile photo; with Google — email, name and photo; with Apple — email (may be hidden) and name.',
        'Phone verification: sign-in codes are valid for 5 minutes and stored only as a hash. You can also verify your number by sharing your contact with our Telegram bot.',
        'Social links: the Telegram, WhatsApp and Instagram handles you add to your profile or shop. Once verified, they are visible to others.',
        'Password: stored only as a salted scrypt hash. Nobody, including us, can see your password.',
        'Profile: first and last name, phone, Telegram username, region and district, profile photo.',
        'Listings and shops: text, photos, price, location (region, district, optional map pin), voice note and contact phone. The phone number and name in a listing are public — you choose this when posting.',
        'Shop verification: tax ID (STIR), document photo and selfie. Stored in private storage and viewed only by the administrator through a 10-minute temporary link.',
        'Messages and orders: chat text, stickers and voice messages; name, phone and address entered in an order (sent only to the shop owner).',
        'Groups: group name, photo, member list and group messages. They are visible only to members of that group.',
        'My contacts: if you save a chat partner under a name you choose, only you can see that name. You can change or remove it at any time.',
        'Audio and video calls: sound and video travel directly between devices (WebRTC, encrypted) and are never recorded or stored on our servers. We keep only call metadata: who called whom (or in which group), when, and the outcome (answered, missed, declined). To set up the connection, your IP address is visible to the other party and to public STUN servers. The camera and microphone are used only during a call and only with your permission.',
        'Support: the messages you write in the in-app “🆘 Support” chat.',
        'Reports and blocks: who reported what and why (if you report an AI answer, your question and the AI answer are stored too); the list of users you have blocked.',
        'Saved searches and referral codes.',
        'Technical data: your IP address is used temporarily, in hashed form, for spam and brute-force protection. Location is read only with your browser permission: to pick a point on the map and to show the distance to a listing. The distance is calculated on your device; your location reaches our server only if you add it to a listing, shop or chat yourself. A location sent in chat is visible to the other person.',
        "Activity time: when you last opened the app. Only people you have written to yourself can see it in your profile; blocked people and shop chats are excluded.",
      ] },
      { h: '2. How we use data', list: [
        'To sign you in and protect your account, show listings and shops, and connect buyers and sellers.',
        'To send Telegram notifications (new message, order, new listing for a saved search) — only if you connect Telegram.',
        'To send push notifications (new message, price offer, call) — only with your permission. We store your device\'s notification address for this; it is cancelled when you turn notifications off in the menu or sign out. The screen shows the sender\'s name and the message type, never the text.',
        'To fight fraud, spam and abuse and to review reports.',
        'AI assistant: your question and any photo you send are passed to an AI provider to generate a reply. If you tap “Fill in with AI” when posting a listing, the first photo and your description are sent. In voice search your browser or the AI provider turns speech into text. We do not store the photo or audio from these requests.',
        'Support: the administrator is notified of your request on Telegram. Until an operator replies, AI answers automatically — for this the text of your latest messages is passed to an AI provider.',
        'Your data is never used for advertising, never sold and never shared for profiling.',
      ] },
      { h: '3. Third-party services', list: [
        'Supabase — database, file storage and Google/email sign-in.',
        'Vercel — website hosting.',
        'Telegram — bot sign-in, notifications and verification codes via Telegram Gateway.',
        'Google (FCM), Apple, Mozilla and Microsoft push services — deliver notifications to your device in encrypted form.',
        'VerifyWay — delivers verification codes to your phone via Telegram or WhatsApp (only the phone number and the code are shared); Eskiz — backup SMS.',
        'Apple — “Sign in with Apple”.',
        'Google — “Sign in with Google”.',
        'Groq and Google Gemini — AI assistant replies, filling in a listing from a photo, voice search and automatic replies in the support chat (only when you use them).',
        'Google and Cloudflare STUN servers — connection setup for audio and video calls (they see only your IP address and network port). On some networks a call may be relayed, still encrypted, through a TURN server, which cannot read the sound or video either.',
        'CARTO and OpenStreetMap — map tiles, © OpenStreetMap contributors (openstreetmap.org/copyright), © CARTO (they see your IP address and the area viewed).',
        'Photon (komoot) and Nominatim — address search: they receive the query text and the map centre. Yandex and Google Maps links open only when you tap them.',
        'Each provider receives data only to perform its function and follows its own privacy policy.',
      ] },
      { h: '4. Cookies and on-device storage', list: [
        'mish_session — an HttpOnly, Secure cookie kept for 30 days so you stay signed in after closing the app. JavaScript cannot read it.',
        'Browser storage (localStorage) keeps your language, theme, favourites and sign-in session.',
        "So that the app opens quickly and works offline, your device (IndexedDB and cache) keeps a copy of recently viewed listings, shops, contacts, the chat list, recent messages and photos. The personal vault and hidden chats are not stored. Personal copies are deleted when you sign out.",
        'No advertising or tracking cookies are used.',
      ] },
      { h: '5. Retention', list: [
        'Your account and related data are kept until you delete your account.',
        'Listings stay active for 90 days and then move to your archive: others cannot see them, and you can reactivate or delete them. Urgent listings last up to 72 hours and are deleted. Listings of verified shops have no time limit.',
        'Verification codes are deleted right after use; sign-in sessions after 15 minutes.',
        'Call connection signals are deleted within 2 hours; call history is kept until you delete your account.',
        'When you delete your account, all data is deleted immediately and disappears from backups within 30 days.',
      ] },
      { h: '6. Your rights', list: [
        'View and edit your profile data at any time.',
        'Delete your listings, shop and messages.',
        'Delete your account and all data: Profile → “🗑️ Delete account and all data”. Details: mish.uz/delete-account.',
        'Turn off Telegram notifications and block any user.',
      ] },
      { h: '7. Security', p: 'All connections are encrypted with HTTPS. Passwords are hashed with scrypt, sessions are signed, only the server can access the database (Row Level Security), and verification documents are kept in private storage.' },
      { h: '8. Children', p: 'The Service is intended for users aged 18 and over. If we learn that we have collected data from a child under 18, we will delete it.' },
      { h: '9. Changes and contact', p: 'If this policy changes, the date on this page is updated and we announce important changes in the app. ' + contactLine.en },
    ],
  },
}

export const TERMS = {
  uz: {
    title: 'Foydalanish shartlari',
    intro: "MIŞ (Mish) — ish, uy, avto, bozor e'lonlari va onlayn do'konlar uchun bepul platforma. Ro'yxatdan o'tib yoki Xizmatdan foydalanib, siz ushbu shartlarga va Maxfiylik siyosatiga rozilik bildirasiz.",
    sections: [
      { h: '1. Xizmat', list: [
        "Xizmat bepul. MIŞ to'lovlarni qabul qilmaydi va bitimlarda vositachi emas: kelishuv, to'lov va yetkazib berish sotuvchi bilan xaridor o'rtasida bo'ladi.",
        "Oldindan pul o'tkazishni talab qiluvchi, juda arzon narx taklif qiluvchi yoki karta ma'lumotlarini so'rovchi shaxslardan ehtiyot bo'ling.",
      ] },
      { h: '2. Akkaunt', list: [
        "Siz 18 yoshdan katta bo'lishingiz va haqiqiy ma'lumot kiritishingiz kerak.",
        "Parolingiz va akkauntingiz xavfsizligi uchun o'zingiz javobgarsiz. Bitta odam — bitta asosiy akkaunt.",
      ] },
      { h: "3. Taqiqlangan kontent va xatti-harakatlar", list: [
        "Qonunga zid tovar va xizmatlar: qurol, giyohvand moddalar, retseptli dorilar, o'g'irlangan yoki qalbaki mahsulot, hujjatlar.",
        "Firibgarlik, aldov, soxta narx yoki soxta e'lon, birovning nomidan ish ko'rish.",
        "Kattalar uchun (18+) kontent, zo'ravonlik, haqorat, kamsitish va nafratni qo'zg'atuvchi materiallar.",
        "Spam, bir xil e'lonni qayta-qayta joylash, boshqalarning shaxsiy ma'lumotlarini ruxsatsiz e'lon qilish.",
        "Xizmatni buzishga, avtomatik yig'ishga yoki boshqalarning akkauntiga kirishga urinish.",
      ] },
      { h: '4. Moderatsiya, shikoyat va bloklash', list: [
        "Har bir e'lon, do'kon va chat xabarida «🚩 Shikoyat qilish» va «🚫 Bloklash» tugmalari bor. Bloklangan foydalanuvchining e'lonlari va xabarlari sizga darhol ko'rinmaydi. AI javoblari ostida ham «🚩 Shikoyat qilish» tugmasi bor.",
        "Shikoyatlar odatda 24 soat ichida ko'rib chiqiladi. Qoidabuzar kontent yashiriladi yoki o'chiriladi, qayta buzganlar akkaunti bloklanadi.",
      ] },
      { h: '5. Sizning kontentingiz', p: "E'lon, rasm va matnlar uchun siz javobgarsiz va ularni joylashga huquqingiz bo'lishi kerak. Ularni Xizmatda ko'rsatishimiz uchun bizga bepul, eksklyuziv bo'lmagan ruxsat berasiz; kontentni o'chirsangiz, ruxsat ham tugaydi." },
      { h: "6. Javobgarlik", p: "Xizmat «boricha» taqdim etiladi. Biz foydalanuvchilar joylagan e'lonlarning to'g'riligi, tovar sifati yoki bitimlar natijasi uchun javobgar emasmiz, ammo xavfsizlik uchun barcha oqilona choralarni ko'ramiz." },
      { h: "7. Akkauntni to'xtatish va o'chirish", p: "Siz akkauntingizni istalgan vaqtda Profil sozlamalaridan o'chirishingiz mumkin. Qoidalar jiddiy buzilsa, biz akkauntni ogohlantirishsiz bloklashimiz mumkin." },
      { h: "8. O'zgarishlar va qonun", p: "Shartlar o'zgarsa, sana yangilanadi. Shartlar O'zbekiston Respublikasi qonunchiligiga muvofiq tartibga solinadi. " + contactLine.uz },
    ],
  },
  ru: {
    title: 'Условия использования',
    intro: 'MIŞ (Mish) — бесплатная платформа объявлений о работе, жилье, авто, товарах и онлайн-магазинов. Регистрируясь или пользуясь Сервисом, вы соглашаетесь с этими условиями и Политикой конфиденциальности.',
    sections: [
      { h: '1. Сервис', list: [
        'Сервис бесплатный. MIŞ не принимает платежи и не является посредником в сделках: договорённость, оплата и доставка происходят между продавцом и покупателем.',
        'Будьте осторожны с теми, кто требует предоплату, предлагает слишком низкую цену или просит данные карты.',
      ] },
      { h: '2. Аккаунт', list: [
        'Вам должно быть больше 18 лет, указывайте достоверные данные.',
        'Вы отвечаете за безопасность пароля и аккаунта. Один человек — один основной аккаунт.',
      ] },
      { h: '3. Запрещённый контент и действия', list: [
        'Незаконные товары и услуги: оружие, наркотики, рецептурные лекарства, краденые или поддельные товары, документы.',
        'Мошенничество, обман, фиктивные цены или объявления, выдача себя за другого.',
        'Контент для взрослых (18+), насилие, оскорбления, дискриминация и разжигание ненависти.',
        'Спам, повторная публикация одного объявления, публикация чужих персональных данных без согласия.',
        'Попытки взлома, автоматического сбора данных или доступа к чужим аккаунтам.',
      ] },
      { h: '4. Модерация, жалобы и блокировка', list: [
        'На каждом объявлении, магазине и сообщении в чате есть кнопки «🚩 Пожаловаться» и «🚫 Заблокировать». Объявления и сообщения заблокированного пользователя сразу скрываются. Под ответами AI тоже есть кнопка «🚩 Пожаловаться».',
        'Жалобы обычно рассматриваются в течение 24 часов. Нарушающий контент скрывается или удаляется, аккаунты повторных нарушителей блокируются.',
      ] },
      { h: '5. Ваш контент', p: 'Вы отвечаете за объявления, фото и тексты и должны иметь право их публиковать. Вы даёте нам бесплатное неисключительное разрешение показывать их в Сервисе; при удалении контента разрешение прекращается.' },
      { h: '6. Ответственность', p: 'Сервис предоставляется «как есть». Мы не отвечаем за достоверность объявлений пользователей, качество товаров и результат сделок, но принимаем все разумные меры безопасности.' },
      { h: '7. Блокировка и удаление аккаунта', p: 'Вы можете удалить аккаунт в любое время в настройках профиля. При серьёзных нарушениях мы можем заблокировать аккаунт без предупреждения.' },
      { h: '8. Изменения и право', p: 'При изменении условий обновляется дата. Условия регулируются законодательством Республики Узбекистан. ' + contactLine.ru },
    ],
  },
  en: {
    title: 'Terms of Use',
    intro: 'MIŞ (Mish) is a free platform for jobs, housing, cars, marketplace listings and online shops. By registering or using the Service you agree to these terms and to the Privacy Policy.',
    sections: [
      { h: '1. The Service', list: [
        'The Service is free. MIŞ does not process payments and is not a party to any deal: agreement, payment and delivery happen between the seller and the buyer.',
        'Be careful with anyone who asks for prepayment, offers an unrealistically low price or asks for your card details.',
      ] },
      { h: '2. Your account', list: [
        'You must be 18 or older and provide accurate information.',
        'You are responsible for keeping your password and account secure. One person — one main account.',
      ] },
      { h: '3. Prohibited content and conduct', list: [
        'Illegal goods and services: weapons, drugs, prescription medicines, stolen or counterfeit goods, documents.',
        'Fraud, deception, fake prices or fake listings, impersonation.',
        'Adult (18+) content, violence, harassment, discrimination and hate speech.',
        'Spam, reposting the same listing, publishing other people’s personal data without consent.',
        'Attempts to hack, scrape or access other people’s accounts.',
      ] },
      { h: '4. Moderation, reporting and blocking', list: [
        'Every listing, shop and chat message has “🚩 Report” and “🚫 Block” buttons. Listings and messages from a blocked user are hidden from you immediately. AI answers have a “🚩 Report” button too.',
        'Reports are usually reviewed within 24 hours. Violating content is hidden or removed, and repeat offenders are banned.',
      ] },
      { h: '5. Your content', p: 'You are responsible for your listings, photos and texts and must have the right to post them. You grant us a free, non-exclusive permission to display them in the Service; it ends when you delete the content.' },
      { h: '6. Liability', p: 'The Service is provided “as is”. We are not responsible for the accuracy of user listings, the quality of goods or the outcome of deals, but we take all reasonable safety measures.' },
      { h: '7. Suspension and deletion', p: 'You can delete your account at any time in Profile settings. We may suspend an account without notice for serious violations.' },
      { h: '8. Changes and governing law', p: 'If these terms change, the date is updated. These terms are governed by the laws of the Republic of Uzbekistan. ' + contactLine.en },
    ],
  },
}

export const DELETION = {
  uz: {
    title: "Akkaunt va ma'lumotlarni o'chirish",
    intro: "MIŞ (Mish) ilovasi va mish.uz saytidagi akkauntingizni va unga tegishli barcha ma'lumotlarni istalgan vaqtda bepul o'chirishingiz mumkin.",
    sections: [
      { h: "Ilova yoki sayt ichida o'chirish", list: [
        "MIŞ'ga kiring va yuqoridagi profil tugmasini bosing → «👤 Profil sozlamalari».",
        "Pastga tushing va «🗑️ Akkaunt va barcha ma'lumotlarni o'chirish» tugmasini bosing.",
        "Tasdiqlash oynasida «Tushundim» belgisini qo'yib, «O'chirish»ni bosing. Akkaunt shu zahoti o'chadi.",
      ] },
      { h: "Nimalar o'chiriladi", list: [
        "Profil, kirish ma'lumotlari (parol xeshi, Telegram va telefon bog'lanishi).",
        "Barcha e'lonlar, rasmlar, ovozli izohlar, do'kon, uning tovarlari, buyurtmalari va verifikatsiya hujjatlari.",
        "Chat xabarlari, saqlangan qidiruvlar, taklif kodlari, bloklar va siz yuborgan shikoyatlar.",
        "Gmail orqali kirgan bo'lsangiz — Supabase'dagi kirish akkauntingiz ham.",
      ] },
      { h: "Saqlanib qoladigan ma'lumot", p: "Hech narsa ataylab saqlanmaydi. Texnik zaxira nusxalardan ma'lumotlar 30 kun ichida butunlay yo'qoladi." },
      { h: 'Akkauntga kira olmasangiz', p: "Bizga Telegram yoki email orqali yozing va akkauntingizga bog'langan telefon raqami, email yoki Telegram foydalanuvchi nomini ko'rsating. Egalikni tasdiqlaganimizdan so'ng 30 kun ichida o'chiramiz. " + contactLine.uz },
    ],
  },
  ru: {
    title: 'Удаление аккаунта и данных',
    intro: 'Вы можете в любое время бесплатно удалить свой аккаунт MIŞ (Mish) в приложении или на сайте mish.uz вместе со всеми связанными данными.',
    sections: [
      { h: 'Удаление в приложении или на сайте', list: [
        'Войдите в MIŞ и нажмите кнопку профиля вверху → «👤 Настройки профиля».',
        'Прокрутите вниз и нажмите «🗑️ Удалить аккаунт и все данные».',
        'В окне подтверждения отметьте «Я понимаю» и нажмите «Удалить». Аккаунт удаляется сразу.',
      ] },
      { h: 'Что удаляется', list: [
        'Профиль и данные входа (хеш пароля, привязка Telegram и телефона).',
        'Все объявления, фото, голосовые описания, магазин, его товары, заказы и документы верификации.',
        'Сообщения чата, сохранённые поиски, реферальные коды, блокировки и ваши жалобы.',
        'Если вы входили через Gmail — также ваш аккаунт входа в Supabase.',
      ] },
      { h: 'Что сохраняется', p: 'Ничего не сохраняется намеренно. Из технических резервных копий данные полностью исчезают в течение 30 дней.' },
      { h: 'Если вы не можете войти', p: 'Напишите нам в Telegram или на email и укажите телефон, email или Telegram-ник, привязанный к аккаунту. После подтверждения владения мы удалим аккаунт в течение 30 дней. ' + contactLine.ru },
    ],
  },
  en: {
    title: 'Delete your account and data',
    intro: 'You can delete your MIŞ (Mish) account — in the app or on mish.uz — together with all related data at any time, free of charge.',
    sections: [
      { h: 'Delete in the app or on the website', list: [
        'Sign in to MIŞ and tap the profile button at the top → “👤 Profile settings”.',
        'Scroll down and tap “🗑️ Delete account and all data”.',
        'In the confirmation dialog tick “I understand” and tap “Delete”. Your account is deleted immediately.',
      ] },
      { h: 'What is deleted', list: [
        'Your profile and sign-in data (password hash, Telegram and phone links).',
        'All listings, photos, voice notes, your shop, its products, orders and verification documents.',
        'Chat messages, saved searches, referral codes, blocks and reports you sent.',
        'If you signed in with Gmail — your Supabase sign-in account as well.',
      ] },
      { h: 'What is kept', p: 'Nothing is kept on purpose. Data disappears from technical backups within 30 days.' },
      { h: 'If you cannot sign in', p: 'Message us on Telegram or by email with the phone number, email or Telegram username linked to your account. After we confirm ownership, we delete the account within 30 days. ' + contactLine.en },
    ],
  },
}
