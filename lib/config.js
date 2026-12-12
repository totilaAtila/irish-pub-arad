// Valori publice (sigure în browser). Secretele stau în Cloudflare Pages → Settings → Variables and Secrets.
export const SUPABASE_URL = 'https://wwrqeysvpmwkknqpycou.supabase.co'
export const SUPABASE_PUBLISHABLE_KEY = 'sb_publishable_OR-6Z-HHr_gEzZJYnLUr_Q_4LEL4bMv'
export const TIMEZONE = 'Europe/Bucharest'
export const PUB_NAME = 'Irish Pub Arad'
export const PUB_PHONE = '0728 247 474'
export const PUB_ADDRESS = 'Strada Blajului 2, Arad'

export function withConfig(env) {
  return { SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, ...env }
}
