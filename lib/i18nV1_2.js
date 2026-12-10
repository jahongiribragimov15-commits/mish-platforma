// v1.2: янги кириш ойнаси, гуруҳлар, ommaviy ovozli suhbat, WebRTC қўнғироқлар ва илова ичидаги қўллаб-қувватлаш.
// Кирилл матни лотин матнидан автоматик ўгирилади (KEEP'даги сўзлар ўзгармайди).
// Эслатма: ўзбекча матнлар қўштирноқда — ичидаги апостроф (') сатрни бузмайди.
import { localize } from './translit'

const T = {
  // Кириш ойнаси
  authTgCaption: [
    "Buyurtmalar, jonli xabarnomalar va raqam tasdig'ini bepul olish uchun",
    'Чтобы бесплатно получать заказы, живые уведомления и подтверждение номера',
    'Get orders, live notifications and number verification for free',
  ],
  authOr: ["yoki", 'или', 'or'],
  authOrSocial: ["yoki shular orqali", 'или через', 'or continue with'],
  authPhoneSub: ["Raqamga 5 xonali kod yuboriladi", 'На номер придёт 5-значный код', 'We send a 5-digit code to your number'],
  igNoAccount: ["Akkauntingiz yo'qmi?", 'Нет аккаунта?', 'Don’t have an account?'],
  igHaveAccount: ["Akkauntingiz bormi?", 'Уже есть аккаунт?', 'Have an account?'],

  // Композер
  attachGallery: ["Mediateka", 'Медиатека', 'Gallery'],
  attachCamera: ["Kamera", 'Камера', 'Camera'],
  attachFile: ["Fayl", 'Файл', 'File'],

  // Гуруҳлар
  groupNew: ["Guruh ochish", 'Создать группу', 'New group'],
  groupNewSub: ["Nom, rasm va @username orqali do'stlarni qo'shing", 'Название, фото и друзья по @username', 'Name, photo and friends by @username'],
  groupLabel: ["Guruh", 'Группа', 'Group'],
  groupName: ["Guruh nomi", 'Название группы', 'Group name'],
  groupNamePh: ["Masalan: Oila, Do'stlar, Ish", 'Например: Семья, Друзья, Работа', 'e.g. Family, Friends, Work'],
  groupPhoto: ["Rasm qo'shish", 'Добавить фото', 'Add photo'],
  groupPhotoChange: ["Rasmni almashtirish", 'Сменить фото', 'Change photo'],
  groupMembers: ["A'zolar", 'Участники', 'Members'],
  groupMembersN: ["{n} a'zo", 'Участников: {n}', '{n} members'],
  groupMembersHint: [
    "Do'stingizning @username'ini yozing va «Qo'shish»ni bosing. Username profil sozlamalarida o'rnatiladi.",
    'Введите @username друга и нажмите «Добавить». Username задаётся в настройках профиля.',
    'Type a friend’s @username and tap “Add”. Usernames are set in profile settings.',
  ],
  groupAddPh: ["username", 'username', 'username'],
  groupAdd: ["Qo'shish", 'Добавить', 'Add'],
  groupAddMembers: ["A'zo qo'shish", 'Добавить участников', 'Add members'],
  groupCreateBtn: ["Guruhni ochish", 'Создать группу', 'Create group'],
  groupCreated: ["Guruh ochildi 🎉", 'Группа создана 🎉', 'Group created 🎉'],
  groupSomeSkipped: ["Guruh ochildi. {n} kishini qo'shib bo'lmadi (username topilmadi yoki bloklangan)", 'Группа создана. Не удалось добавить: {n} (username не найден или заблокирован)', 'Group created. {n} could not be added (username not found or blocked)'],
  groupInfo: ["Guruh haqida", 'О группе', 'Group info'],
  groupOwner: ["egasi", 'владелец', 'owner'],
  groupSave: ["Saqlash", 'Сохранить', 'Save'],
  groupSaved: ["Saqlandi", 'Сохранено', 'Saved'],
  groupAddedN: ["{n} kishi qo'shildi", 'Добавлено: {n}', '{n} added'],
  groupLeave: ["Guruhdan chiqish", 'Выйти из группы', 'Leave group'],
  groupLeaveAsk: ["Guruhdan chiqasizmi?", 'Выйти из группы?', 'Leave this group?'],
  groupLeftDone: ["Guruhdan chiqdingiz", 'Вы вышли из группы', 'You left the group'],
  groupRemoveAsk: ["{name} guruhdan chiqarilsinmi?", 'Удалить {name} из группы?', 'Remove {name} from the group?'],
  groupStart: ["Guruhga birinchi xabarni yozing 👋", 'Напишите первое сообщение в группу 👋', 'Write the first message to the group 👋'],
  groupBadInput: ["Guruh nomini yozing", 'Введите название группы', 'Enter a group name'],
  groupFull: ["Guruhda ko'pi bilan {n} kishi bo'lishi mumkin", 'В группе может быть не больше {n} участников', 'A group can have at most {n} members'],
  groupNobody: ["Hech kim qo'shilmadi: username topilmadi, bloklangan yoki allaqachon a'zo", 'Никто не добавлен: username не найден, заблокирован или уже в группе', 'Nobody was added: username not found, blocked or already a member'],
  groupsNotReady: ["Guruhlar hali yoqilmagan: supabase_v1_2.sql ishga tushirilishi kerak", 'Группы ещё не включены: нужно выполнить supabase_v1_2.sql', 'Groups aren’t enabled yet: supabase_v1_2.sql must be run'],
  grpSysCreated: ["{name} guruhni ochdi", '{name} создал(а) группу', '{name} created the group'],
  grpSysAdded: ["{name} qo'shdi: {who}", '{name} добавил(а): {who}', '{name} added {who}'],
  grpSysLeft: ["{name} guruhdan chiqdi", '{name} покинул(а) группу', '{name} left the group'],
  grpSysVoice: ["🎙️ {name} ommaviy ovozli suhbatni boshladi", '🎙️ {name} начал(а) голосовой чат', '🎙️ {name} started a voice chat'],
  grpSysVideo: ["📹 {name} guruh video qo'ng'irog'ini boshladi", '📹 {name} начал(а) групповой видеозвонок', '📹 {name} started a group video call'],

  // Ommaviy ovozli suhbat
  voiceChatBtn: ["Ommaviy ovozli suhbat (Voice Chat)", 'Голосовой чат (Voice Chat)', 'Voice Chat'],
  voiceChatTitle: ["Ommaviy ovozli suhbat", 'Голосовой чат', 'Voice chat'],
  voiceChatSub: ["Guruh a'zolari bilan jonli ovozli suhbat", 'Живой голосовой разговор с участниками группы', 'Talk live with group members'],
  voiceChatStart: ["Boshlash", 'Начать', 'Start'],
  voiceChatLive: ["Davom etmoqda · {n} kishi", 'Идёт · {n} чел.', 'Live · {n} people'],
  voiceChatCount: ["{n} kishi", '{n} чел.', '{n} people'],
  voiceChatWaiting: ["Boshqalar qo'shilishini kutyapmiz… A'zolarga taklif yuborildi", 'Ждём остальных… Участникам отправлено приглашение', 'Waiting for others… Members have been invited'],
  voiceChatLeave: ["Chiqish", 'Выйти', 'Leave'],

  // Қўнғироқлар
  callAudio: ["Audio qo'ng'iroq", 'Аудиозвонок', 'Voice call'],
  callVideo: ["Video qo'ng'iroq", 'Видеозвонок', 'Video call'],
  callIncomingAudio: ["Kiruvchi audio qo'ng'iroq…", 'Входящий аудиозвонок…', 'Incoming voice call…'],
  callIncomingVideo: ["Kiruvchi video qo'ng'iroq…", 'Входящий видеозвонок…', 'Incoming video call…'],
  callCalling: ["Qo'ng'iroq qilinmoqda…", 'Вызов…', 'Calling…'],
  callConnecting: ["Ulanmoqda…", 'Соединение…', 'Connecting…'],
  callAccept: ["Javob berish", 'Ответить', 'Answer'],
  callDecline: ["Rad etish", 'Отклонить', 'Decline'],
  callHangup: ["Tugatish", 'Завершить', 'End'],
  callMute: ["Mikrofon", 'Микрофон', 'Mute'],
  callUnmute: ["Yoqish", 'Включить', 'Unmute'],
  callCam: ["Kamera", 'Камера', 'Camera'],
  callCamOn: ["Kamerani yoqish", 'Вкл. камеру', 'Camera on'],
  callFlip: ["Almashtirish", 'Сменить', 'Flip'],
  callMinimize: ["Kichraytirish", 'Свернуть', 'Minimize'],
  callJoin: ["Qo'shilish", 'Присоединиться', 'Join'],
  callInvite: ["{name} ommaviy ovozli suhbatni boshladi", '{name} начал(а) голосовой чат', '{name} started a voice chat'],
  callP2P: ["To'g'ridan-to'g'ri (P2P) ulanish: ovoz va video serverimiz orqali o'tmaydi", 'Прямое (P2P) соединение: голос и видео не проходят через наш сервер', 'Direct (P2P) connection: audio and video don’t pass through our server'],
  callEnded: ["Qo'ng'iroq tugadi", 'Звонок завершён', 'Call ended'],
  callMissed: ["Javobsiz qo'ng'iroq", 'Пропущенный звонок', 'Missed call'],
  callNoAnswer: ["Javob bermadi", 'Нет ответа', 'No answer'],
  callBusy: ["Band — keyinroq qo'ng'iroq qiling", 'Занято — позвоните позже', 'Busy — try again later'],
  callDeclined: ["Qo'ng'iroq rad etildi", 'Звонок отклонён', 'Call declined'],
  callFailed: ["Ulanib bo'lmadi. Internetni tekshiring (ba'zi tarmoqlarda TURN server kerak)", 'Не удалось соединиться. Проверьте интернет (в некоторых сетях нужен TURN-сервер)', 'Could not connect. Check your internet (some networks need a TURN server)'],
  callLost: ["Aloqa uzildi", 'Связь прервалась', 'Connection lost'],
  callNoMic: ["Mikrofonga ruxsat bering (brauzer sozlamalari)", 'Разрешите доступ к микрофону (настройки браузера)', 'Allow microphone access (browser settings)'],
  callNoCam: ["Kamera va mikrofonga ruxsat bering (brauzer sozlamalari)", 'Разрешите доступ к камере и микрофону (настройки браузера)', 'Allow camera and microphone access (browser settings)'],
  callUnsupported: ["Bu brauzer qo'ng'iroqlarni qo'llamaydi", 'Этот браузер не поддерживает звонки', 'This browser doesn’t support calls'],
  callsNotReady: ["Qo'ng'iroqlar hali yoqilmagan: supabase_v1_2.sql ishga tushirilishi kerak", 'Звонки ещё не включены: нужно выполнить supabase_v1_2.sql', 'Calls aren’t enabled yet: supabase_v1_2.sql must be run'],
  callForbidden: ["Bu odamga qo'ng'iroq qilib bo'lmaydi", 'Этому человеку нельзя позвонить', 'You can’t call this person'],

  // Қўллаб-қувватлаш
  supportWrite: ["💬 Qo'llab-quvvatlashga yozish (Ilova ichida)", '💬 Написать в поддержку (в приложении)', '💬 Message support (in the app)'],
  supportWriteSub: ["Operator javob berguncha MIŞ AI darhol yordam beradi", 'Пока оператор не ответил, сразу поможет MIŞ AI', 'MIŞ AI helps right away until an operator replies'],
  supportThread: ["🆘 Qo'llab-quvvatlash", '🆘 Поддержка', '🆘 Support'],
  supportPeerSub: ["Operator va AI yordamchi", 'Оператор и AI-помощник', 'Operator and AI assistant'],
  supportStart: [
    "Savolingizni yozing — operator (admin) javob beradi. Oddiy savollarga MIŞ AI darhol tushuntirib beradi.",
    'Напишите вопрос — ответит оператор (админ). На простые вопросы MIŞ AI ответит сразу.',
    'Write your question — an operator (admin) will reply. MIŞ AI answers simple questions right away.',
  ],
  supportAiTag: ["MIŞ AI yordamchi", 'MIŞ AI-помощник', 'MIŞ AI assistant'],
  supportOperatorTag: ["Operator", 'Оператор', 'Operator'],
  supportInbox: ["Qo'llab-quvvatlash xabarlari", 'Сообщения в поддержку', 'Support messages'],
  supportInboxSub: ["Foydalanuvchilar ilova ichidan yozgan murojaatlar. «MIŞ Support» nomidan javob bering.", 'Обращения из приложения. Отвечайте от имени «MIŞ Support».', 'Requests sent from the app. Reply as “MIŞ Support”.'],
  supportInboxEmpty: ["Hozircha murojaat yo'q", 'Обращений пока нет', 'No requests yet'],

  // v1.2.1: ✎ «Yangi suhbat» ва «Kontaktlarim»
  composeTitle: ["Yangi suhbat", 'Новый чат', 'New chat'],
  contactsTitle: ["Kontaktlarim", 'Мои контакты', 'My contacts'],
  contactsEmpty: [
    "Hali kontakt yo'q. Istalgan chat ichida ⋮ → «Kontaktga saqlash» ni bosing.",
    'Контактов пока нет. В любом чате нажмите ⋮ → «Сохранить в контакты».',
    'No contacts yet. In any chat tap ⋮ → “Save to contacts”.',
  ],
  contactsNone: ["Kontaktlar orasida topilmadi", 'Среди контактов не найдено', 'Not found in your contacts'],
  contactSave: ["Kontaktga saqlash", 'Сохранить в контакты', 'Save to contacts'],
  contactEdit: ["Kontaktni tahrirlash", 'Изменить контакт', 'Edit contact'],
  contactUpdate: ["Saqlash", 'Сохранить', 'Save'],
  contactName: ["Kontakt nomi", 'Имя контакта', 'Contact name'],
  contactNamePh: ["Masalan: Akam, Usta Ali", 'Например: Брат, Мастер Али', 'e.g. Brother, Ali the plumber'],
  contactSaved: ["Kontaktga saqlandi", 'Сохранено в контакты', 'Saved to contacts'],
  contactUpdated: ["Kontakt yangilandi", 'Контакт обновлён', 'Contact updated'],
  contactRemoved: ["Kontaktdan o'chirildi", 'Удалено из контактов', 'Removed from contacts'],
  contactDelete: ["Kontaktdan o'chirish", 'Удалить из контактов', 'Remove from contacts'],
  contactBadName: ["Kontakt nomini yozing", 'Введите имя контакта', 'Enter a contact name'],
  contactsFull: ["Kontaktlar soni chegarasiga yetdingiz (500)", 'Достигнут лимит контактов (500)', 'Contact limit reached (500)'],
  contactsNotReady: [
    "Kontaktlar hali yoqilmagan: supabase_v1_2_1.sql ishga tushirilishi kerak",
    'Контакты ещё не включены: нужно выполнить supabase_v1_2_1.sql',
    'Contacts aren’t enabled yet: supabase_v1_2_1.sql must be run',
  ],
}

const KEEP = /(supabase_v1_2(?:_1)?\.sql|\{[a-z]+\}|@username|\busername\b|\b(?:MIŞ|AI|TURN|P2P|Voice Chat|Telegram|Google|Apple)\b)/g
const cyr = (s) => s.split(KEEP).map((part, i) => (i % 2 ? part : localize(part, 'cyr'))).join('')
const pick = (i, map) => Object.fromEntries(Object.entries(T).map(([k, v]) => [k, map ? map(v[i]) : v[i]]))

export const V1_2_STRINGS = {
  lat: pick(0),
  cyr: pick(0, cyr),
  ru: pick(1),
  en: pick(2),
}
