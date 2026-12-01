import { createClient } from '@supabase/supabase-js'
import { emailConfirmed } from '../../shared/emailConfirmed.js'

const url = import.meta.env.VITE_SUPABASE_URL || ''
const key = import.meta.env.VITE_SUPABASE_ANON_KEY || ''

export const supabase = url && key ? createClient(url, key) : null

export { emailConfirmed }

export function requireSupabase() {
  if (!supabase) {
    const error = new Error('Пайвасти почта ҳанӯз танзим нашудааст')
    error.tajik = true
    throw error
  }
  return supabase
}
