'use client'

import { createClient } from '@supabase/supabase-js'

// .env.local даги калитлар. Уланмаган бўлса — supabase === null (кириш имконсиз).
const url = process.env.NEXT_PUBLIC_SUPABASE_URL || ''
const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || ''

export const isSupabaseEnabled = Boolean(url && anonKey)

export const supabase = isSupabaseEnabled
  ? createClient(url, anonKey, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: true,
      },
    })
  : null

export const TELEGRAM_BOT_NAME = process.env.NEXT_PUBLIC_TELEGRAM_BOT_NAME || ''

// SMS провайдер улангач 'true' қилинади — унга қадар телефон кириш тугмаси кўрсатилмайди.
export const SMS_ENABLED = process.env.NEXT_PUBLIC_SMS_ENABLED === 'true'
