// v19.1: хабарга тезкор реакциялар — клиент ва сервер учун умумий рўйхат (ҳар одам ҳар хабарга биттадан).
export const REACTIONS = ['❤️', '👍', '🔥', '😂', '😮', '🙏']

// v19.2: «+» тугмаси — кенгайтирилган эмодзилар тўплами (телефон клавиатурасидан ҳам киритиш мумкин).
export const EMOJI_SET = [
  '😀', '😃', '😄', '😁', '😆', '😅', '🤣', '😊', '😇', '🙂', '😉', '😍', '🥰', '😘', '😋', '😎',
  '🤩', '🥳', '😏', '😌', '😴', '🤔', '🤗', '🤭', '😬', '🙄', '😢', '😭', '😤', '😡', '🥺', '😱',
  '😳', '🤯', '😇', '🤝', '👍', '👎', '👏', '🙌', '🙏', '💪', '👌', '✌️', '🤞', '👋', '🫶', '🤌',
  '❤️', '🧡', '💛', '💚', '💙', '💜', '🖤', '🤍', '💔', '💕', '💯', '🔥', '✨', '⭐', '🎉', '🎁',
  '👀', '✅', '❌', '❓', '❗', '💰', '🏠', '🚗', '📞', '📍', '🕐', '🌹', '☀️', '🌙', '🍀', '🕌',
]

// Битта эмодзими (ZWJ-кетма-кетлик, тери тусли, байроқ, keycap ҳам битта ҳисобланади)?
const EMOJI_RE = /^(?:\p{Extended_Pictographic}|\p{Regional_Indicator}{2}|[0-9#*]\uFE0F?\u20E3)/u
export function isSingleEmoji(value) {
  const s = String(value || '')
  if (!s || s.length > 32 || !EMOJI_RE.test(s)) return false
  if (typeof Intl !== 'undefined' && Intl.Segmenter) return [...new Intl.Segmenter(undefined, { granularity: 'grapheme' }).segment(s)].length === 1
  return !/\s/.test(s) && [...s].length <= 16
}

// Киритилган матндаги биринчи эмодзи (телефон клавиатураси / ёпиштирилган матн учун) ёки ''.
export function firstEmoji(value) {
  const s = String(value || '')
  if (typeof Intl !== 'undefined' && Intl.Segmenter) {
    for (const { segment } of new Intl.Segmenter(undefined, { granularity: 'grapheme' }).segment(s)) if (isSingleEmoji(segment)) return segment
    return ''
  }
  return isSingleEmoji(s.trim()) ? s.trim() : ''
}
