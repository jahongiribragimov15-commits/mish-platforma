// v11: таклиф ҳаволаси, бепул TOP ва сақланган қидирув матнлари.
const KEYS = [
  'refTitle', 'refText', 'refCopy', 'refShare', 'refShareText', 'refStats',
  'topBoost', 'topDone', 'topFailed',
  'alertSubscribe', 'alertSaved', 'alertLinkTg', 'alertLimit', 'alertLogin', 'alertFailed', 'alertMine', 'v11NotReady',
]

const TEXT = {
  lat: [
    "Do'stingni taklif qil", "Do'stingiz havolangiz orqali ro'yxatdan o'tsa, 1 ta e'loningizni 3 kunga bepul 🔥 TOP'ga chiqarasiz.", 'Nusxalash', 'Telegramda ulashish', "MIŞ'ga qo'shiling — bepul e'lonlar: ish, uy, avto, bozor", "Qo'shilgan do'stlar: {joined} · Bepul TOP: {credits}",
    "TOP'ga chiqarish ({n})", "E'lon 3 kunga TOP'ga chiqdi", "TOP'ga chiqarib bo'lmadi. Keyinroq urinib ko'ring.",
    "Shu qidiruvga obuna bo'lish", "Obuna saqlandi. Mos e'lon chiqsa, Telegram'ga yozamiz.", "Obuna saqlandi. Xabar kelishi uchun Telegram botni ulang.", "Ko'pi bilan 10 ta obuna. Profildan bittasini o'chiring.", 'Obuna bo’lish uchun avval kiring.', "Obunani saqlab bo'lmadi. Qayta urinib ko'ring.", 'Obunalarim', 'Bu funksiya hali yoqilmagan (supabase_v11.sql ishga tushirilishi kerak).',
  ],
  cyr: [
    'Дўстингни таклиф қил', 'Дўстингиз ҳаволангиз орқали рўйхатдан ўтса, 1 та эълонингизни 3 кунга бепул 🔥 TOP’га чиқарасиз.', 'Нусхалаш', 'Telegram’да улашиш', 'MIŞ’га қўшилинг — бепул эълонлар: иш, уй, авто, бозор', 'Қўшилган дўстлар: {joined} · Бепул TOP: {credits}',
    'TOP’га чиқариш ({n})', 'Эълон 3 кунга TOP’га чиқди', 'TOP’га чиқариб бўлмади. Кейинроқ уриниб кўринг.',
    'Шу қидирувга обуна бўлиш', 'Обуна сақланди. Мос эълон чиқса, Telegram’га ёзамиз.', 'Обуна сақланди. Хабар келиши учун Telegram ботни уланг.', 'Кўпи билан 10 та обуна. Профилдан биттасини ўчиринг.', 'Обуна бўлиш учун аввал киринг.', 'Обунани сақлаб бўлмади. Қайта уриниб кўринг.', 'Обуналарим', 'Бу функция ҳали ёқилмаган (supabase_v11.sql ишга туширилиши керак).',
  ],
  ru: [
    'Пригласи друга', 'Если друг зарегистрируется по вашей ссылке, вы бесплатно поднимете 1 объявление в 🔥 TOP на 3 дня.', 'Копировать', 'Поделиться в Telegram', 'Присоединяйтесь к MIŞ — бесплатные объявления: работа, жильё, авто, рынок', 'Друзей присоединилось: {joined} · Бесплатных TOP: {credits}',
    'Поднять в TOP ({n})', 'Объявление в TOP на 3 дня', 'Не удалось поднять в TOP. Попробуйте позже.',
    'Подписаться на этот поиск', 'Подписка сохранена. Напишем в Telegram, когда появится подходящее объявление.', 'Подписка сохранена. Подключите Telegram-бота, чтобы получать сообщения.', 'Не более 10 подписок. Удалите одну в профиле.', 'Сначала войдите, чтобы подписаться.', 'Не удалось сохранить подписку. Повторите.', 'Мои подписки', 'Функция ещё не включена (нужно выполнить supabase_v11.sql).',
  ],
  en: [
    'Invite a friend', 'When a friend signs up with your link, you can move 1 listing to 🔥 TOP for 3 days, free.', 'Copy', 'Share on Telegram', 'Join MIŞ — free listings: jobs, homes, cars, market', 'Friends joined: {joined} · Free TOP: {credits}',
    'Move to TOP ({n})', 'Your listing is in TOP for 3 days', 'Could not move to TOP. Try again later.',
    'Subscribe to this search', 'Subscription saved. We will message you on Telegram about new matches.', 'Subscription saved. Connect the Telegram bot to receive messages.', 'Up to 10 subscriptions. Delete one in your profile.', 'Sign in first to subscribe.', 'Could not save the subscription. Try again.', 'My subscriptions', 'This feature is not enabled yet (run supabase_v11.sql).',
  ],
}

export const V11_STRINGS = Object.fromEntries(
  Object.entries(TEXT).map(([lang, list]) => [lang, Object.fromEntries(KEYS.map((k, i) => [k, list[i]]))])
)
