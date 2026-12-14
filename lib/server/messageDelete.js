// v1.7: хабар ўчирилгач, унинг файллари (расм, видео, овоз) ҳам ўчади.
// Узатилган хабар ва «Shaxsiy seyf» файлни нусхаламайди, ўша манзилни ёзади: файл бошқа жойда ишлатилаётган бўлса, қолади.
import { supaFetch } from '@/lib/telegramServer'
import { BUCKETS, publicPrefix, removeFiles } from './storage'

const TABLES = ['messages', 'saved_messages', 'group_messages']

// Текшириб бўлмаса — «ишлатилаяпти» деб ҳисобланади (бегона файлни ўчириб юбормаслик учун).
async function inUse(column, url) {
  const found = await Promise.all(TABLES.map(async (table) => {
    const r = await supaFetch(`/${table}?${column}=eq.${encodeURIComponent(url)}&select=id&limit=1`).catch(() => null)
    return !r?.ok || (await r.json().catch(() => [1])).length > 0
  }))
  return found.some(Boolean)
}

async function reported(id) {
  const r = await supaFetch(`/reports?target_type=eq.message&target_id=eq.${id}&select=id&limit=1`).catch(() => null)
  return !r?.ok || (await r.json().catch(() => [1])).length > 0
}

// Файл эгаси — манзилдаги папка: узатилган хабарда юборувчи бошқа одам бўлади.
async function remove(bucket, url) {
  const prefix = publicPrefix(bucket)
  if (!String(url || '').startsWith(prefix)) return
  const owner = url.slice(prefix.length).split('/')[0]
  if (await removeFiles(bucket, [url], owner)) return
  if (!(await removeFiles(bucket, [url], owner))) console.error('message file not removed', bucket)
}

export async function dropMessageFiles(m) {
  if (!m.media_url && !m.voice_url) return
  // Шикоят тушган хабарнинг файли далил сифатида қолади.
  if (await reported(m.id)) return
  if (m.media_url && !(await inUse('media_url', m.media_url))) {
    await remove(BUCKETS.chat, m.media_url)
    if (m.media_meta?.overlay) await remove(BUCKETS.chat, m.media_meta.overlay)
  }
  if (m.voice_url && !(await inUse('voice_url', m.voice_url))) await remove('voices', m.voice_url)
}
