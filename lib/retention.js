// Păstrarea datelor (vezi pagina /termeni/ → „Cât timp le păstrăm”):
//  - la 3 luni după data rezervării: ștergem datele personale (rămân data, ora, persoanele, zona, statusul — pentru statistici);
//  - amprenta IP (anti-spam) se șterge după 2 zile.
// Rulează de la sine: după fiecare rezervare nouă și la fiecare ping /api/health (GitHub, luni și joi).
import { db } from './supabase.js'
import { nowLocal } from './time.js'

export const RETENTION_MONTHS = 3
export const ANON = 'Anonimizat'

export async function applyRetention(env) {
  if (!env.SUPABASE_SECRET_KEY) return null
  const cutoff = monthsBefore(nowLocal().date, RETENTION_MONTHS)
  const ipCutoff = new Date(Date.now() - 2 * 86400e3).toISOString()
  const [anon, ip] = await Promise.all([
    db(env, `reservations?day=lt.${cutoff}&name=neq.${encodeURIComponent(ANON)}&select=id`, {
      method: 'PATCH',
      headers: { Prefer: 'return=representation' },
      body: { name: ANON, phone: '-', email: null, note: '', reply: '', ip_hash: null },
    }),
    db(env, `reservations?ip_hash=not.is.null&created_at=lt.${ipCutoff}&select=id`, {
      method: 'PATCH',
      headers: { Prefer: 'return=representation' },
      body: { ip_hash: null },
    }),
  ])
  return { anonymized: anon?.length ?? 0, ipCleared: ip?.length ?? 0 }
}

/** Aceeași zi cu N luni calendaristice în urmă (31 mai → 28/29 feb. la 3 luni). */
export function monthsBefore(date, n) {
  const [y, m, d] = date.split('-').map(Number)
  const t = new Date(Date.UTC(y, m - 1 - n, 1))
  const last = new Date(Date.UTC(t.getUTCFullYear(), t.getUTCMonth() + 1, 0)).getUTCDate()
  t.setUTCDate(Math.min(d, last))
  return t.toISOString().slice(0, 10)
}
