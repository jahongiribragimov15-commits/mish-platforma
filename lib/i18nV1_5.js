// v1.5: архив, муддатсиз дўкон эълонлари, расмдан AI билан тўлдириш, овозли бюджет қидируви.
// Кирилл матни лотин матнидан автоматик ўгирилади (KEEP'даги сўзлар ўзгармайди).
// Эслатма: ўзбекча матнлар қўштирноқда — ичидаги апостроф (') сатрни бузмайди.
import { localize } from './translit'

const T = {
  myActive: ["Faol", 'Активные', 'Active'],
  myArchive: ["Arxiv", 'Архив', 'Archive'],
  archiveTitle: ["Arxivdagi e'lonlar", 'Объявления в архиве', 'Archived listings'],
  archiveNote: ["E'lon 90 kundan keyin arxivga o'tadi. U o'chmaydi, lekin boshqalarga ko'rinmaydi.", 'Через 90 дней объявление уходит в архив. Оно не удаляется, но другим не видно.', 'After 90 days a listing moves to the archive. It is not deleted, but others cannot see it.'],
  archiveEmpty: ["Arxivda e'lon yo'q", 'В архиве пусто', 'The archive is empty'],
  noActiveListings: ["Faol e'loningiz yo'q", 'Нет активных объявлений', 'No active listings'],
  reactivate: ["Qayta faollashtirish", 'Активировать снова', 'Reactivate'],
  reactivated: ["E'lon yana 90 kun faol", 'Объявление снова активно на 90 дней', 'The listing is active for another 90 days'],
  renewFailed: ["Bajarilmadi. Qayta urinib ko'ring", 'Не получилось. Попробуйте ещё раз', 'That did not work. Please try again'],
  noExpiry: ["Muddatsiz", 'Без срока', 'No time limit'],
  urgentShopInfo: ["Shoshilinch e'lon 1–3 kun eng yuqorida turadi, keyin oddiy e'longa aylanadi. Do'koningiz tasdiqlangani uchun o'chmaydi.", 'Срочное объявление 1–3 дня показывается выше всех, затем становится обычным. Ваш магазин проверен, поэтому оно не удаляется.', 'An urgent listing stays on top for 1–3 days and then becomes a regular one. Your shop is verified, so it is not deleted.'],

  aiFill: ["AI bilan to'ldirish", 'Заполнить с AI', 'Fill in with AI'],
  aiFillBusy: ["AI rasmni ko'ryapti…", 'AI смотрит фото…', 'AI is looking at the photo…'],
  aiFillHint: ["Rasmdan sarlavha, kategoriya va tavsif yoziladi. Birinchi rasm AI xizmatiga yuboriladi.", 'AI напишет заголовок, категорию и описание по фото. Первое фото отправляется в AI-сервис.', 'AI writes the title, category and description from the photo. The first photo is sent to the AI service.'],
  aiFillDone: ["Tayyor. Matnni tekshirib, narxni yozing.", 'Готово. Проверьте текст и укажите цену.', 'Done. Check the text and enter the price.'],
  aiFillUndo: ["Bekor qilish", 'Отменить', 'Undo'],
  aiFillOther: ["AI bu rasmni «{type}» bo'limiga mos deb topdi.", 'AI считает, что фото подходит для раздела «{type}».', 'AI thinks this photo belongs in “{type}”.'],
  aiFillSwitch: ["Almashtirish", 'Сменить раздел', 'Switch'],
  aiFillNothing: ["AI rasmda sotiladigan narsani topmadi. Boshqa rasm tanlang yoki qo'lda yozing.", 'AI не нашёл на фото товар. Выберите другое фото или заполните вручную.', 'AI found nothing to sell in the photo. Try another photo or fill it in yourself.'],
  aiFillFailed: ["AI hozir javob bermadi. Qayta urinib ko'ring yoki qo'lda yozing.", 'AI сейчас не ответил. Попробуйте ещё раз или заполните вручную.', 'AI did not respond. Try again or fill it in yourself.'],
  aiFillLimit: ["AI limiti tugadi. Keyinroq urinib ko'ring.", 'Лимит AI исчерпан. Попробуйте позже.', 'The AI limit is used up. Try again later.'],
  aiFillLogin: ["AI uchun avval akkauntga kiring.", 'Чтобы использовать AI, войдите в аккаунт.', 'Sign in to use AI.'],

  aiBudgetQuick: ["3 mln so'mga Andijondan yaxshi telefon", 'Хороший телефон в Андижане до 3 млн сум', 'A good phone in Andijan under 3 million som'],
  aiBudgetAsk: ["AI eng mosini topib bersin", 'Пусть AI подберёт лучшее', 'Let AI pick the best one'],
  aiBudgetPlain: ["AI hozir band, lekin byudjetingizga mos e'lonlar shular:", 'AI сейчас занят, но вот объявления в рамках вашего бюджета:', 'AI is busy, but these listings fit your budget:'],
  aiAlso: ["Yana bir variant:", 'Ещё вариант:', 'Another option:'],
  aiNone: ["Byudjetingizga mos bunday e'lon hozircha yo'q. Bosh sahifada qidirib, «🔔 Shu qidiruvga obuna bo'lish» tugmasini bosing: yangi e'lon chiqsa, xabar beramiz.", 'Подходящего объявления в рамках бюджета пока нет. Введите запрос в поиске на главной и нажмите «🔔 Подписаться»: мы сообщим о новых объявлениях.', 'There is no such listing within your budget yet. Search on the home page and tap “🔔 Subscribe”: we will let you know when one appears.'],
  aiFoundPrice: ["Byudjet ichida topilmadi. Biroz qimmatroqlari shular:", 'В рамках бюджета ничего нет. Чуть дороже:', 'Nothing within your budget. These cost slightly more:'],
  aiFoundRegion: ["Siz aytgan hududda topilmadi. Boshqa hududlarda byudjetingizga mos e'lonlar:", 'В вашем регионе ничего нет. Варианты по бюджету в других регионах:', 'Nothing in your region. These fit your budget elsewhere:'],
  aiBudgetRegion: ["AI hozir band. Siz aytgan hududda topilmadi, boshqa hududlarda byudjetingizga moslari shular:", 'AI сейчас занят. В вашем регионе ничего нет, вот варианты по бюджету в других регионах:', 'AI is busy. Nothing in your region, but these fit your budget elsewhere:'],
  aiBudgetPrice: ["AI hozir band. Byudjet ichida topilmadi, biroz qimmatroqlari shular:", 'AI сейчас занят. В рамках бюджета ничего нет, вот чуть дороже:', 'AI is busy. Nothing within your budget, but these cost slightly more:'],
  aiReportItem: ["AI javobi", 'Ответ AI', 'AI answer'],
  aiReportSub: ["AI xato qilishi mumkin. Sababni tanlang. Savolingiz va AI javobi moderatorga yuboriladi.", 'AI может ошибаться. Выберите причину. Ваш вопрос и ответ AI будут отправлены модератору.', 'AI can make mistakes. Choose a reason. Your question and the AI answer will be sent to a moderator.'],
  aiReportThanksSub: ["Moderator ko'rib chiqadi. Bu AI javoblarini yaxshilashga yordam beradi.", 'Модератор рассмотрит жалобу. Это помогает улучшать ответы AI.', 'A moderator will review it. This helps us improve AI answers.'],
  aiReasonWrong: ["Noto'g'ri yoki o'ylab topilgan ma'lumot", 'Неверная или выдуманная информация', 'Wrong or made-up information'],
  aiReasonHarm: ["Xavfli yoki taqiqlangan maslahat", 'Опасный или запрещённый совет', 'Dangerous or prohibited advice'],
  aiReported: ["Shikoyat yuborildi", 'Жалоба отправлена', 'Report sent'],
  aiVoice: ["Ovoz bilan qidirish", 'Голосовой поиск', 'Voice search'],
  aiVoiceStop: ["To'xtatish", 'Остановить', 'Stop'],
  aiVoiceWorking: ["Ovoz matnga aylanyapti…", 'Распознаём речь…', 'Turning speech into text…'],
  aiVoiceEmpty: ["Ovoz eshitilmadi. Qayta aytib ko'ring.", 'Речь не распознана. Попробуйте ещё раз.', 'We could not hear you. Please try again.'],
  aiVoiceAgain: ["Mikrofonni yana bir marta bosing va gapiring.", 'Нажмите на микрофон ещё раз и говорите.', 'Tap the microphone once more and speak.'],
}

const KEEP = /(\{[a-z]+\}|\bAI\b)/g
const cyr = (s) => s.split(KEEP).map((part, i) => (i % 2 ? part : localize(part, 'cyr'))).join('')
const pick = (i, map) => Object.fromEntries(Object.entries(T).map(([k, v]) => [k, map ? map(v[i]) : v[i]]))

export const V1_5_STRINGS = {
  lat: pick(0),
  cyr: pick(0, cyr),
  ru: pick(1),
  en: pick(2),
}
