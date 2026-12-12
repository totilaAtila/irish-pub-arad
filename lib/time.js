// Ora locală a pub-ului (Europe/Bucharest) și validarea programului.
import { TIMEZONE } from './config.js'

export function nowLocal() {
  const p = Object.fromEntries(new Intl.DateTimeFormat('en-CA', {
    timeZone: TIMEZONE, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hour12: false,
  }).formatToParts(new Date()).map((x) => [x.type, x.value]))
  return { date: `${p.year}-${p.month}-${p.day}`, minutes: (Number(p.hour) % 24) * 60 + Number(p.minute) }
}
export const toMin = (t) => { const [h, m] = String(t).split(':').map(Number); return h * 60 + (m || 0) }
export const weekday = (date) => new Date(date + 'T12:00:00Z').getUTCDay()
export const addDays = (date, n) => { const d = new Date(date + 'T12:00:00Z'); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10) }
export const daysBetween = (a, b) => Math.round((new Date(b + 'T12:00:00Z') - new Date(a + 'T12:00:00Z')) / 86400000)

/** Întoarce un mesaj de eroare (string) dacă ora nu e rezervabilă, altfel null. */
export function checkSlot(settings, closedDays, date, time) {
  if (!settings.reservations_enabled) return 'Rezervările online sunt oprite momentan. Te rugăm să ne suni.'
  if (closedDays.some((c) => c.day === date)) {
    const c = closedDays.find((x) => x.day === date)
    return `În ${fmtDate(date)} suntem închiși${c.reason ? ` (${c.reason})` : ''}.`
  }
  const h = settings.hours?.[String(weekday(date))]
  if (!h) return `În ${fmtDate(date)} suntem închiși.`
  const open = toMin(h.open)
  let close = toMin(h.close); if (close <= open) close += 1440
  const t = toMin(time)
  if (t % (settings.slot_minutes || 30) !== 0) return 'Alege o oră din listă.'
  if (t < open || t > close - settings.last_booking_minutes) {
    return `În ziua aleasă primim rezervări între ${h.open} și ${minToHHMM(close - settings.last_booking_minutes)}.`
  }
  const now = nowLocal()
  const ahead = daysBetween(now.date, date)
  if (ahead < 0 || (ahead === 0 && t < now.minutes + settings.min_notice_minutes)) {
    return ahead < 0 ? 'Data aleasă a trecut.' : 'Pentru azi, la ora asta, te rugăm să ne suni direct.'
  }
  if (ahead > settings.max_days_ahead) return `Primim rezervări cu cel mult ${settings.max_days_ahead} de zile înainte.`
  return null
}
export const minToHHMM = (m) => `${String(Math.floor(m / 60) % 24).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`
const LUNI = ['ianuarie', 'februarie', 'martie', 'aprilie', 'mai', 'iunie', 'iulie', 'august', 'septembrie', 'octombrie', 'noiembrie', 'decembrie']
const ZILE = ['duminică', 'luni', 'marți', 'miercuri', 'joi', 'vineri', 'sâmbătă']
export function fmtDate(date) {
  const d = new Date(date + 'T12:00:00Z')
  return `${ZILE[d.getUTCDay()]}, ${d.getUTCDate()} ${LUNI[d.getUTCMonth()]}`
}
