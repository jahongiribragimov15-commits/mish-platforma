// v18: «Shaxsiy seyf» (PIN-парол), хабарни таҳрирлаш, чатни мустаҳкамлаш, яширин чатлар,
// обуна дўконлар историяси, хавфсиз чиқиш ва расмий MIŞ қўлланмаси.
// Кирилл матни лотин матнидан автоматик ўгирилади (KEEP'даги сўзлар ўзгармайди).
import { localize } from './translit'

const T = {
  // «Saqlangan xabarlar» → «Shaxsiy seyf» (MIŞ'нинг ўз номи)
  savedMessages: ['Shaxsiy seyf', 'Личный сейф', 'Personal vault'],
  savedSub: ['Muhim qaydlar, fayllar va xabarlar — faqat siz uchun', 'Важные заметки, файлы и сообщения — только для вас', 'Important notes, files and messages — just for you'],
  savedEmpty: [
    "Bu yerga matn, rasm, video, fayl va ovozli xabarlarni saqlang. Istalgan chatdagi xabarni bosib, «Shaxsiy seyf'ga saqlash»ni tanlang. Xohlasangiz, ⋮ menyudan 4 xonali PIN-parol qo'ying.",
    'Сохраняйте сюда текст, фото, видео, файлы и голосовые. Нажмите на сообщение в любом чате и выберите «Сохранить в Личный сейф». При желании поставьте 4-значный PIN-код в меню ⋮.',
    'Keep text, photos, videos, files and voice messages here. Tap a message in any chat and choose “Save to Personal vault”. You can also set a 4-digit PIN from the ⋮ menu.',
  ],
  savedForward: ["Shaxsiy seyf'ga saqlash (Uzatish)", 'Сохранить в Личный сейф (переслать)', 'Save to Personal vault (forward)'],
  savedDone: ["Shaxsiy seyf'ga saqlandi", 'Сохранено в Личный сейф', 'Saved to your Personal vault'],
  savedNotReady: [
    'Shaxsiy seyf uchun bazani yangilash kerak (supabase_v17.sql)',
    'Для Личного сейфа нужно обновить базу (supabase_v17.sql)',
    'The database needs an update for the Personal vault (supabase_v17.sql)',
  ],
  chatsTitle: ['Chatlar', 'Чаты', 'Chats'],

  // PIN-парол
  vaultLocked: ['Shaxsiy seyf qulflangan — PIN-kodni kiriting', 'Личный сейф заблокирован — введите PIN-код', 'Your vault is locked — enter your PIN'],
  vaultNotReady: ['PIN-parol uchun bazani yangilash kerak (supabase_v18.sql)', 'Для PIN-кода нужно обновить базу (supabase_v18.sql)', 'The database needs an update for the PIN (supabase_v18.sql)'],
  vaultLockedLine: ['PIN bilan himoyalangan', 'Защищено PIN-кодом', 'Protected with a PIN'],
  vaultOpenLine: ['Seyf ochiq', 'Сейф открыт', 'Vault is open'],
  vaultProtected: ["PIN bilan himoyalangan · faqat siz ko'rasiz", 'Защищено PIN-кодом · видите только вы', 'PIN-protected · only you can see it'],
  vaultLockNow: ['Seyfni hozir qulflash', 'Заблокировать сейф', 'Lock the vault now'],
  pinSet: ["PIN-parol o'rnatish", 'Установить PIN-код', 'Set a PIN'],
  pinChange: ["PIN-parolni o'zgartirish", 'Изменить PIN-код', 'Change PIN'],
  pinRemove: ["PIN-parolni o'chirish", 'Удалить PIN-код', 'Remove PIN'],
  pinSetDone: ["PIN-parol o'rnatildi — Shaxsiy seyf va yashirin chatlar himoyalandi", 'PIN-код установлен — Личный сейф и скрытые чаты защищены', 'PIN set — your vault and hidden chats are protected'],
  pinChangedDone: ["PIN-parol o'zgartirildi", 'PIN-код изменён', 'PIN changed'],
  pinRemovedDone: ["PIN-parol o'chirildi", 'PIN-код удалён', 'PIN removed'],
  pinResetDone: ["PIN-parol o'chirildi. Xohlasangiz, yangisini o'rnating.", 'PIN-код удалён. При желании установите новый.', 'PIN removed. You can set a new one.'],
  pinWrong: ["Noto'g'ri PIN-kod", 'Неверный PIN-код', 'Wrong PIN'],
  pinLocked: ["Juda ko'p urinish. 5 daqiqadan so'ng qayta urinib ko'ring", 'Слишком много попыток. Попробуйте через 5 минут', 'Too many attempts. Try again in 5 minutes'],
  pinFormat: ['PIN 4 ta raqamdan iborat', 'PIN состоит из 4 цифр', 'The PIN must be 4 digits'],
  pinMismatch: ['PIN-kodlar mos kelmadi. Qaytadan kiriting', 'PIN-коды не совпали. Введите заново', "The PINs don't match. Try again"],
  pinReloginHint: [
    "Xavfsizlik uchun: akkauntdan chiqib, qayta kiring — so'ng {n} daqiqa ichida «PIN'ni unutdingizmi?» orqali uni o'chira olasiz.",
    'Для безопасности: выйдите из аккаунта и войдите снова — затем в течение {n} минут PIN можно удалить через «Забыли PIN?».',
    'For your safety: sign out and sign in again — then within {n} minutes you can remove the PIN via “Forgot your PIN?”.',
  ],
  pinTitleUnlock: ['Shaxsiy seyf', 'Личный сейф', 'Personal vault'],
  pinTitleHidden: ['Yashirin chatlar', 'Скрытые чаты', 'Hidden chats'],
  pinTitleCurrent: ['Joriy PIN-kod', 'Текущий PIN-код', 'Current PIN'],
  pinTitleNew: ['Yangi PIN-kod', 'Новый PIN-код', 'New PIN'],
  pinTitleConfirm: ['PIN-kodni takrorlang', 'Повторите PIN-код', 'Repeat the PIN'],
  pinSubUnlock: ['4 xonali PIN-kodni kiriting', 'Введите 4-значный PIN-код', 'Enter your 4-digit PIN'],
  pinSubHidden: ['Ochish uchun PIN-kodni kiriting', 'Введите PIN-код, чтобы открыть', 'Enter your PIN to open'],
  pinSubNew: ["4 ta raqam o'ylab toping — uni hech kimga aytmang", 'Придумайте 4 цифры — никому их не сообщайте', 'Choose 4 digits — never share them'],
  pinSubConfirm: ['Xuddi shu 4 raqamni yana bir bor kiriting', 'Введите те же 4 цифры ещё раз', 'Enter the same 4 digits again'],
  pinDigits: ['{n} / 4', '{n} / 4', '{n} / 4'],
  pinStep: ['{a}-qadam / {b}', 'Шаг {a} из {b}', 'Step {a} of {b}'],
  pinDelete: ["O'chirish", 'Стереть', 'Delete'],
  pinForgot: ["PIN'ni unutdingizmi?", 'Забыли PIN?', 'Forgot your PIN?'],

  // Мустаҳкамлаш ва яшириш
  chatPin: ['Yuqoriga mahkamlash (Pin)', 'Закрепить наверху', 'Pin to top'],
  chatUnpin: ["Pin'dan olish", 'Открепить', 'Unpin'],
  chatHide: ['Chatni yashirish', 'Скрыть чат', 'Hide chat'],
  chatUnhide: ['Yashirin chatlardan chiqarish', 'Вернуть из скрытых', 'Unhide chat'],
  chatHideHint: ['Ochish: «Chatlar» sarlavhasini 4 soniya bosib turing', 'Открыть: удерживайте заголовок «Чаты» 4 секунды', 'To open: hold the “Chats” title for 4 seconds'],
  chatPinnedDone: ['Chat yuqoriga mahkamlandi', 'Чат закреплён', 'Chat pinned'],
  chatUnpinnedDone: ["Chat pin'dan olindi", 'Чат откреплён', 'Chat unpinned'],
  chatHiddenDone: [
    "Chat yashirildi. Ko'rish uchun «Chatlar» sarlavhasini 4 soniya bosib turing",
    'Чат скрыт. Чтобы увидеть, удерживайте заголовок «Чаты» 4 секунды',
    'Chat hidden. Hold the “Chats” title for 4 seconds to see it',
  ],
  chatUnhiddenDone: ["Chat yana asosiy ro'yxatda", 'Чат снова в основном списке', 'The chat is back in the main list'],
  chatPinLimit: ["Ko'pi bilan {n} ta chatni mahkamlash mumkin", 'Можно закрепить не более {n} чатов', 'You can pin up to {n} chats'],
  flagsNotReady: [
    'Chatlarni mahkamlash va yashirish uchun bazani yangilash kerak (supabase_v18.sql)',
    'Для закрепления и скрытия чатов нужно обновить базу (supabase_v18.sql)',
    'The database needs an update to pin and hide chats (supabase_v18.sql)',
  ],
  hiddenChats: ['Yashirin chatlar', 'Скрытые чаты', 'Hidden chats'],
  hiddenChatsSub: ["Faqat siz ko'rasiz", 'Видите только вы', 'Only you can see these'],
  hiddenNote: [
    "Bu chatlar asosiy ro'yxatda ko'rinmaydi. Qo'shimcha himoya uchun Shaxsiy seyf'ga PIN-parol qo'ying — u yashirin chatlarni ham qulflaydi.",
    'Эти чаты не видны в основном списке. Для защиты поставьте PIN-код на Личный сейф — он закроет и скрытые чаты.',
    "These chats don't appear in the main list. Set a PIN on your Personal vault — it locks hidden chats too.",
  ],
  hiddenNotePin: ['Yashirin chatlar Shaxsiy seyf PIN-kodi bilan himoyalangan.', 'Скрытые чаты защищены PIN-кодом Личного сейфа.', 'Hidden chats are protected by your vault PIN.'],
  hiddenEmpty: [
    "Yashirin chat yo'q. Istalgan chatni bosib turing va «Chatni yashirish»ni tanlang.",
    'Скрытых чатов нет. Удерживайте любой чат и выберите «Скрыть чат».',
    'No hidden chats. Press and hold any chat and choose “Hide chat”.',
  ],

  // Таҳрирлаш
  editMsg: ['Tahrirlash', 'Изменить', 'Edit'],
  editSave: ['Saqlash', 'Сохранить', 'Save'],
  editedTag: ['tahrirlangan', 'изменено', 'edited'],
  editExpired: ['Xabarni faqat 48 soat ichida tahrirlash mumkin', 'Сообщение можно изменить только в течение 48 часов', 'Messages can only be edited within 48 hours'],
  editNotReady: ['Xabarni tahrirlash uchun bazani yangilash kerak (supabase_v18.sql)', 'Для редактирования сообщений нужно обновить базу (supabase_v18.sql)', 'The database needs an update to edit messages (supabase_v18.sql)'],

  // Обуна дўконлар историяси (чатда)
  chatStoriesTitle: ["Obuna bo'lgan do'konlar istoriyasi", 'Истории магазинов, на которые вы подписаны', 'Stories from shops you follow'],

  // Чиқиш ва ўчириш — «Ha / Yo'q»
  confirmYes: ['Ha', 'Да', 'Yes'],
  confirmNo: ["Yo'q", 'Нет', 'No'],
  accountZone: ['Akkaunt', 'Аккаунт', 'Account'],
  logoutAccount: ['Akkauntdan chiqish', 'Выйти из аккаунта', 'Sign out'],
  logoutAsk: ['Haqiqatan ham akkauntdan chiqmoqchimisiz?', 'Вы действительно хотите выйти из аккаунта?', 'Do you really want to sign out?'],
  logoutAskText: [
    "E'lonlaringiz, chatlaringiz va do'koningiz saqlanib qoladi. Qayta kirish uchun Telegram, Google yoki parol kerak bo'ladi.",
    'Ваши объявления, чаты и магазин сохранятся. Чтобы войти снова, понадобится Telegram, Google или пароль.',
    'Your listings, chats and shop stay saved. To sign back in you will need Telegram, Google or your password.',
  ],
  confirmYesLogout: ['Ha, chiqish', 'Да, выйти', 'Yes, sign out'],
  logoutDone: ['Akkauntdan chiqdingiz', 'Вы вышли из аккаунта', 'You have signed out'],
  delAsk: ["Haqiqatan ham akkauntni o'chirmoqchimisiz?", 'Вы действительно хотите удалить аккаунт?', 'Do you really want to delete your account?'],
  confirmYesDelete: ["Ha, o'chirish", 'Да, удалить', 'Yes, delete'],
  logoutWhere: ['Akkauntdan chiqish: Profil sozlamalari → eng pastda', 'Выход из аккаунта: Настройки профиля → в самом низу', 'Sign out: Profile settings → at the very bottom'],

  // Расмий MIŞ историяси — янги имкониятлар қўлланмаси
  guideNewBadge: ['Yangi', 'Новое', 'New'],
  guideVaultTitle: ['Shaxsiy seyf — muhim narsalar uchun', 'Личный сейф — для самого важного', 'Personal vault — for what matters'],
  guideVault1: [
    "Chatlar ro'yxatining eng tepasidagi «Shaxsiy seyf»ga qaydlar, rasm, video, fayl va ovozli xabarlarni saqlang",
    'Сохраняйте заметки, фото, видео, файлы и голосовые в «Личный сейф» — он всегда первый в списке чатов',
    'Keep notes, photos, videos, files and voice messages in the “Personal vault” at the top of your chats',
  ],
  guideVault2: [
    "Istalgan chatdagi xabarni bosing → «Shaxsiy seyf'ga saqlash» — kimdan olingani bilan tushadi",
    'Нажмите на сообщение в любом чате → «Сохранить в Личный сейф» — с пометкой, от кого оно',
    'Tap a message in any chat → “Save to Personal vault” — it keeps who it came from',
  ],
  guideVault3: [
    "Seyf ichida ⋮ menyu → «PIN-parol o'rnatish»: 4 xonali kod bilan qulflang",
    'Внутри сейфа: меню ⋮ → «Установить PIN-код» — закройте его 4 цифрами',
    'Inside the vault: ⋮ menu → “Set a PIN” — lock it with 4 digits',
  ],
  guideHiddenTitle: ['Yashirin chatlar', 'Скрытые чаты', 'Hidden chats'],
  guideHidden1: [
    "Chatni bosib turing → «Chatni yashirish» — u ro'yxatdan butunlay yo'qoladi",
    'Удерживайте чат → «Скрыть чат» — он полностью исчезнет из списка',
    'Press and hold a chat → “Hide chat” — it disappears from the list',
  ],
  guideHidden2: [
    "Ko'rish uchun tepadagi «Chatlar» sarlavhasini 4 soniya bosib turing",
    'Чтобы увидеть их, удерживайте заголовок «Чаты» 4 секунды',
    'To see them, hold the “Chats” title at the top for 4 seconds',
  ],
  guideHidden3: [
    "Qaytarish: yashirin chatni bosib turing → «Yashirin chatlardan chiqarish»",
    'Вернуть: удерживайте скрытый чат → «Вернуть из скрытых»',
    'To bring one back: hold the hidden chat → “Unhide chat”',
  ],
  guideProtectTitle: ['Maxfiy chatlar himoyasi', 'Защита личных чатов', 'Private chat protection'],
  guideProtect1: [
    "Seyf PIN-kodi yashirin chatlarni ham qulflaydi — begona odam sarlavhani bosib tursa ham, PIN'siz ocholmaydi",
    'PIN-код сейфа закрывает и скрытые чаты — даже зная жест, без PIN их не открыть',
    'Your vault PIN locks hidden chats too — without it, nobody can open them',
  ],
  guideProtect2: [
    "Muhim suhbatlarni «Yuqoriga mahkamlash (Pin)» bilan doim tepada saqlang",
    'Закрепляйте важные чаты, чтобы они всегда были наверху',
    'Pin important chats so they always stay on top',
  ],
  guideProtect3: [
    "Yuborgan xabaringizni bosib «Tahrirlash» mumkin — suhbatdosh «tahrirlangan» belgisini ko'radi",
    'Своё сообщение можно «Изменить» — собеседник увидит пометку «изменено»',
    'You can “Edit” your own messages — the other person sees an “edited” tag',
  ],

  // v18.1: ихчам кириш ойнаси
  authTgTitle: ['Telegram orqali kirish', 'Войти через Telegram', 'Continue with Telegram'],
  authTgSub: ['@{bot} · 1 tugmada, SMS va parolsiz', '@{bot} · в один клик, без SMS и пароля', '@{bot} · one tap, no SMS or password'],
  authGoogle: ['Google bilan kirish', 'Войти через Google', 'Continue with Google'],

  // v18.2: телефон / WhatsApp / Telegram / Instagram тасдиқлаш — сохта эгаллашдан ҳимоя
  verifiedTag: ['Tasdiqlangan', 'Подтверждён', 'Verified'],
  verifyBtn: ['Tasdiqlash', 'Подтвердить', 'Verify'],
  verifyTgTitle: ["Raqam va Telegram'ni tasdiqlash", 'Подтверждение номера и Telegram', 'Verify your number & Telegram'],
  verifyTgSub: ["0 so'm · @{bot} orqali, SMS'siz", '0 сум · через @{bot}, без SMS', 'Free · via @{bot}, no SMS'],
  verifyTg1: ['«Botni ochish» tugmasini bosing', 'Нажмите «Открыть бота»', 'Tap “Open the bot”'],
  verifyTg2: [
    "Botda «📱 Raqamni yuborish» ni bosing — Telegram faqat o'zingizning raqamingizni yuboradi",
    'В боте нажмите «📱 Отправить номер» — Telegram отправит только ваш собственный номер',
    'In the bot, tap “📱 Share number” — Telegram only sends your own number',
  ],
  verifyTg3: ['Shu yerga qayting — ✓ belgisi avtomatik chiqadi', 'Вернитесь сюда — галочка ✓ появится сама', 'Come back here — the ✓ appears automatically'],
  verifyOpenBot: ['Botni ochish', 'Открыть бота', 'Open the bot'],
  verifyWaiting: ['Botdan tasdiq kutilmoqda…', 'Ждём подтверждения из бота…', 'Waiting for the bot…'],
  verifyPhoneDone: ['Raqamingiz tasdiqlandi ✓', 'Номер подтверждён ✓', 'Your number is verified ✓'],
  verifyTgNote: [
    "Tasdiqlangan raqam va Telegram nik faqat sizniki bo'ladi: boshqa profillarga soxta yozilganlari avtomatik o'chiriladi. WhatsApp shu raqamda bo'lsa, u ham ✓ oladi.",
    'Подтверждённые номер и Telegram-ник будут только вашими: поддельные копии в других профилях удаляются автоматически. WhatsApp на этом номере тоже получит ✓.',
    'A verified number and Telegram handle belong only to you: fake copies on other profiles are removed automatically. WhatsApp on the same number gets a ✓ too.',
  ],
  verifyIgTitle: ["Instagram'ni tasdiqlash", 'Подтверждение Instagram', 'Verify Instagram'],
  verifyIg1: ['Quyidagi kodni nusxalang', 'Скопируйте код ниже', 'Copy the code below'],
  verifyIg2: [
    "Instagram → «Profilni tahrirlash» → Bio'ga kodni qo'shib saqlang",
    'Instagram → «Редактировать профиль» → добавьте код в описание и сохраните',
    'Instagram → “Edit profile” → add the code to your bio and save',
  ],
  verifyIg3: [
    "«Tekshirish» ni bosing. Tasdiqlangach, kodni bio'dan o'chirsangiz bo'ladi",
    'Нажмите «Проверить». После подтверждения код можно удалить',
    'Tap “Check”. Once verified, you can remove the code',
  ],
  verifyIgOpen: ["Instagram'ni ochish", 'Открыть Instagram', 'Open Instagram'],
  verifyCheck: ['Tekshirish', 'Проверить', 'Check'],
  verifyCopy: ['Nusxalash', 'Копировать', 'Copy'],
  verifyCopied: ['Nusxalandi', 'Скопировано', 'Copied'],
  verifyIgDone: ['Instagram tasdiqlandi ✓', 'Instagram подтверждён ✓', 'Instagram verified ✓'],
  verifyIgPending: [
    "Instagram hozir javob bermadi — so'rov moderatorga yuborildi. Kodni bio'da qoldiring: 24 soat ichida tasdiqlanadi.",
    'Instagram сейчас не ответил — запрос отправлен модератору. Оставьте код в описании: подтвердим в течение 24 часов.',
    'Instagram didn’t respond — your request went to a moderator. Keep the code in your bio: we’ll verify it within 24 hours.',
  ],
  verifyIgMissing: ["Kod bio'da topilmadi. Saqlanganini tekshirib, qayta bosing.", 'Код не найден в описании. Проверьте, что он сохранён, и нажмите ещё раз.', 'The code isn’t in your bio yet. Make sure it’s saved and try again.'],
  verifyIgNotFound: ['Bunday Instagram akkaunt topilmadi', 'Такой аккаунт Instagram не найден', 'No such Instagram account'],
  verifyIgBad: ["Avval Instagram nikingizni to'g'ri yozing", 'Сначала правильно укажите ник Instagram', 'Enter your Instagram handle first'],
  verifyNotReady: [
    'Tasdiqlash hali yoqilmagan: supabase_v18_2.sql ishga tushirilishi kerak',
    'Подтверждение ещё не включено: нужно выполнить supabase_v18_2.sql',
    'Verification isn’t enabled yet: supabase_v18_2.sql must be run',
  ],
  verifyHint: [
    "✓ — tasdiqlangan: telefon va Telegram @{bot} orqali, Instagram — bio'dagi kod orqali. Tasdiqlanmagan raqam va niklar hech kimni bloklamaydi.",
    '✓ — подтверждено: телефон и Telegram через @{bot}, Instagram — кодом в описании. Неподтверждённые номера и ники никого не блокируют.',
    '✓ means verified: phone and Telegram via @{bot}, Instagram via a code in your bio. Unverified numbers and handles never block anyone.',
  ],
  ownedPhone: [
    "Bu raqam boshqa foydalanuvchida ✓ tasdiqlangan. Sizniki bo'lsa — «Tasdiqlash» orqali Telegram'da tasdiqlang, u sizga o'tadi.",
    'Этот номер подтверждён ✓ другим пользователем. Если он ваш — подтвердите через Telegram («Подтвердить»), и он перейдёт к вам.',
    'This number is verified ✓ by another user. If it’s yours, verify it via Telegram (“Verify”) and it moves to you.',
  ],
  ownedWhatsapp: [
    "Bu WhatsApp raqami boshqa foydalanuvchida ✓ tasdiqlangan. Sizniki bo'lsa — telefoningizni Telegram orqali tasdiqlang.",
    'Этот номер WhatsApp подтверждён ✓ другим пользователем. Если он ваш — подтвердите телефон через Telegram.',
    'This WhatsApp number is verified ✓ by another user. If it’s yours, verify your phone via Telegram.',
  ],
  ownedTelegram: [
    "Bu Telegram nik boshqa foydalanuvchida ✓ tasdiqlangan. Sizniki bo'lsa — «Tasdiqlash» orqali botda tasdiqlang.",
    'Этот Telegram-ник подтверждён ✓ другим пользователем. Если он ваш — подтвердите в боте («Подтвердить»).',
    'This Telegram handle is verified ✓ by another user. If it’s yours, verify it in the bot (“Verify”).',
  ],
  ownedInstagram: [
    "Bu Instagram nik boshqa foydalanuvchida ✓ tasdiqlangan. Sizniki bo'lsa — bio kodi orqali tasdiqlang.",
    'Этот Instagram-ник подтверждён ✓ другим пользователем. Если он ваш — подтвердите кодом в описании.',
    'This Instagram handle is verified ✓ by another user. If it’s yours, verify it with the bio code.',
  ],
  phoneOwnedErr: [
    "Bu raqam boshqa akkauntda ✓ tasdiqlangan. Agar raqam sizniki bo'lsa — Telegram orqali kiring.",
    'Этот номер подтверждён ✓ в другом аккаунте. Если номер ваш — войдите через Telegram.',
    'This number is verified ✓ on another account. If it’s yours, sign in with Telegram.',
  ],
  adminIgTitle: ["Instagram tasdiqlash so'rovlari", 'Заявки на подтверждение Instagram', 'Instagram verification requests'],
  adminIgHint: [
    "Instagram profilini oching va bio'da ko'rsatilgan kod borligini tekshiring.",
    'Откройте профиль Instagram и проверьте, что в описании есть указанный код.',
    'Open the Instagram profile and check that the bio contains the code shown.',
  ],
  adminApprove: ['Tasdiqlash', 'Подтвердить', 'Approve'],
  adminReject: ['Rad etish', 'Отклонить', 'Reject'],

  // Расмий MIŞ историяси — тасдиқлаш қўлланмаси
  guideVerifyTitle: ['✓ Tasdiqlangan profil', '✓ Подтверждённый профиль', '✓ Verified profile'],
  guideVerify1: [
    "Profil → telefon yonidagi «Tasdiqlash» → @mish_authbot'da «📱 Raqamni yuborish». 0 so'm, SMS'siz",
    'Профиль → «Подтвердить» у телефона → в @mish_authbot «📱 Отправить номер». 0 сум, без SMS',
    'Profile → “Verify” next to your phone → “📱 Share number” in @mish_authbot. Free, no SMS',
  ],
  guideVerify2: [
    "Telegram @nikingiz bot orqali avtomatik ✓ oladi; WhatsApp shu raqamda bo'lsa — u ham",
    'Ваш Telegram-ник получает ✓ автоматически через бота; WhatsApp на том же номере — тоже',
    'Your Telegram handle gets a ✓ automatically via the bot; WhatsApp on the same number too',
  ],
  guideVerify3: [
    "Instagram: Bio'ga MIS-XXXX kodini qo'ying → «Tekshirish» → ✓",
    'Instagram: добавьте код MIS-XXXX в описание → «Проверить» → ✓',
    'Instagram: put the MIS-XXXX code in your bio → “Check” → ✓',
  ],
  guideFakeName: ['Soxta profil', 'Фейк-профиль', 'Fake profile'],
  guideSpoofTitle: ['Soxta nusxalardan himoya', 'Защита от подделок', 'Protection from fakes'],
  guideSpoof1: [
    "Raqamingizni tasdiqlasangiz, uni soxta yozib olgan boshqa profildan avtomatik o'chiriladi",
    'Подтвердив номер, вы автоматически убираете его из чужих профилей, где его записали обманом',
    'Verify your number and it’s automatically removed from any profile that faked it',
  ],
  guideSpoof2: [
    "Faqat ✓ belgili raqam va nik haqiqiy egasiniki — xarid va kelishuvdan oldin tekshiring",
    'Только номер и ник с ✓ принадлежат настоящему владельцу — проверяйте перед сделкой',
    'Only numbers and handles with a ✓ belong to the real owner — check before any deal',
  ],
  guideSpoof3: [
    "Shubhali profilni ko'rsangiz — chatda «Shikoyat qilish» ni bosing",
    'Увидели подозрительный профиль — нажмите «Пожаловаться» в чате',
    'Spotted a suspicious profile? Tap “Report” in the chat',
  ],
  // v19.2: жавоб бериш ва исталган эмодзи
  replyBtn: ['Javob berish', 'Ответить', 'Reply'],
  replyYou: ['Siz', 'Вы', 'You'],
  replyingTo: ['{name}ga javob', 'Ответ для {name}', 'Replying to {name}'],
  replyNotReady: ['Javob berish hali yoqilmagan: supabase_v19_2.sql ishga tushirilishi kerak', 'Ответы ещё не включены: нужно выполнить supabase_v19_2.sql', 'Replies aren’t enabled yet: supabase_v19_2.sql must be run'],
  emojiMore: ['Boshqa emojilar', 'Другие эмодзи', 'More emoji'],
  emojiTitle: ['Reaksiya tanlang', 'Выберите реакцию', 'Pick a reaction'],
  emojiInputPh: ['Klaviaturadan emoji kiriting…', 'Введите эмодзи с клавиатуры…', 'Type an emoji from your keyboard…'],
  emojiGo: ["Reaksiya qo'yish", 'Поставить реакцию', 'React'],
  // v19.1: реакциялар ва исталган чатга узатиш
  reactLabel: ['Reaksiyalar', 'Реакции', 'Reactions'],
  reactNotReady: ['Reaksiyalar hali yoqilmagan: supabase_v19_1.sql ishga tushirilishi kerak', 'Реакции ещё не включены: нужно выполнить supabase_v19_1.sql', 'Reactions aren’t enabled yet: supabase_v19_1.sql must be run'],
  forwardNotReady: ["Uzatish hali yoqilmagan: supabase_v19_1.sql ishga tushirilishi kerak", 'Пересылка ещё не включена: нужно выполнить supabase_v19_1.sql', 'Forwarding isn’t enabled yet: supabase_v19_1.sql must be run'],
  fwdBtn: ['Uzatish', 'Переслать', 'Forward'],
  fwdTitle: ['Qaysi chatga uzatish?', 'Куда переслать?', 'Forward to…'],
  fwdDone: ['Uzatildi: {name}', 'Переслано: {name}', 'Forwarded to {name}'],
  fwdNoChats: ["Hozircha boshqa chat yo'q. Shaxsiy seyf'ga saqlashingiz mumkin.", 'Других чатов пока нет. Можно сохранить в Личный сейф.', 'No other chats yet. You can save it to your Personal vault.'],
  savedForwardSub: ["Faqat o'zingiz ko'rasiz", 'Видите только вы', 'Only you can see it'],
  // v19: телефонга Telegram/WhatsApp орқали код (VerifyWay), бот эслатмаси, админ баланси
  otpToggle: ['Telefon raqami + kod', 'Номер телефона + код', 'Phone number + code'],
  otpHint: [
    "Kod avval Telegram'ga yuboriladi, Telegram'ingiz bo'lmasa — WhatsApp'ga. Raqam tasdiqlanadi ✓",
    'Код придёт в Telegram, а если его нет — в WhatsApp. Номер подтвердится ✓',
    'The code goes to Telegram first, or WhatsApp if you have no Telegram. Your number gets verified ✓',
  ],
  otpGet: ['Kod olish', 'Получить код', 'Get code'],
  otpSentTo: ['{phone} raqamiga 5 xonali kod yuborildi', 'Код из 5 цифр отправлен на {phone}', 'A 5-digit code was sent to {phone}'],
  otpResendIn: ['Qayta yuborish: {s} s', 'Отправить снова через {s} с', 'Resend in {s}s'],
  otpChangePhone: ["Raqamni o'zgartirish", 'Изменить номер', 'Change number'],
  otpWait: ['Kod yaqinda yuborilgan. {s} soniyadan keyin qayta urining', 'Код уже отправлен. Повторите через {s} с', 'A code was just sent. Try again in {s}s'],
  otpTooManyAttempts: ["Juda ko'p xato urinish. Yangi kod oling", 'Слишком много неверных попыток. Запросите новый код', 'Too many wrong attempts. Request a new code'],
  otpExpired: ['Kod muddati tugadi (5 daqiqa). Yangisini oling', 'Срок кода истёк (5 минут). Запросите новый', 'The code expired (5 minutes). Request a new one'],
  otpNotFound: ['Avval kod oling', 'Сначала получите код', 'Request a code first'],
  otpNoBalance: [
    "Kod yuborish vaqtincha ishlamayapti. @{bot} orqali kiring — bepul",
    'Отправка кода временно недоступна. Войдите через @{bot} — бесплатно',
    'Code delivery is temporarily unavailable. Sign in via @{bot} — it is free',
  ],
  otpNotReady: ['Kod yuborish hali yoqilmagan: supabase_v19.sql ishga tushirilishi kerak', 'Отправка кода ещё не включена: нужно выполнить supabase_v19.sql', 'Code delivery isn’t enabled yet: supabase_v19.sql must be run'],
  otpSendFailed: ["Kodni yuborib bo'lmadi. Raqamni tekshirib, qayta urining", 'Не удалось отправить код. Проверьте номер и попробуйте снова', 'Could not send the code. Check the number and try again'],
  botRemind: [
    "🔔 Yangi xabarlar va buyurtmalarni o'tkazib yubormaslik uchun @{bot} ni ulang (bepul xabarnomalar)",
    '🔔 Чтобы не пропустить новые сообщения и заказы, подключите @{bot} (бесплатные уведомления)',
    '🔔 Don’t miss new messages and orders — connect @{bot} (free notifications)',
  ],
  botRemindBtn: ['Ulash', 'Подключить', 'Connect'],
  vwTitle: ['VerifyWay balansi (telefon kodlari)', 'Баланс VerifyWay (коды на телефон)', 'VerifyWay balance (phone codes)'],
  vwNotConfigured: ['VERIFYWAY_API_KEY sozlanmagan', 'VERIFYWAY_API_KEY не задан', 'VERIFYWAY_API_KEY is not set'],
  vwError: ["Balansni o'qib bo'lmadi", 'Не удалось получить баланс', 'Could not read the balance'],
  vwLow: ["Balans kam — to'ldiring, aks holda kodlar ketmaydi", 'Баланс низкий — пополните, иначе коды не уйдут', 'Low balance — top up or codes will stop going out'],
  vwRefresh: ['Yangilash', 'Обновить', 'Refresh'],
}

const KEEP = /(supabase_v(?:1[78]|19(?:_[12])?)\.sql|VERIFYWAY_API_KEY|\{[a-z]+\}|\b(?:PIN|SMS|MIS-XXXX|Bio)\b|@mish_authbot|\b(?:Telegram|Google|Instagram|WhatsApp|VerifyWay)\b|MIŞ'?)/g
const cyr = (s) => s.split(KEEP).map((part, i) => (i % 2 ? part : localize(part, 'cyr'))).join('')
const pick = (i, map) => Object.fromEntries(Object.entries(T).map(([k, v]) => [k, map ? map(v[i]) : v[i]]))

export const V18_STRINGS = {
  lat: pick(0),
  cyr: pick(0, cyr),
  ru: pick(1),
  en: pick(2),
}
