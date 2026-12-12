// POST /api/reserve — cererea de rezervare de pe site.
import { withConfig } from '../../lib/config.js'
import { db, json, handle, httpError } from '../../lib/supabase.js'
import { checkSlot, nowLocal, fmtDate } from '../../lib/time.js'
import { sendPush } from '../../lib/webpush.js'
import { sendMail, mailConfigured } from '../../lib/mail.js'
import { receivedEmail } from '../../lib/emails.js'
import { applyRetention } from '../../lib/retention.js'

const clean = (s, max) => String(s ?? '').replace(/[\u0000-\u001f\u007f]/g, ' ').trim().slice(0, max)

export const onRequestPost = handle(async ({ request, env: rawEnv, waitUntil }) => {
  const env = withConfig(rawEnv)
  let b
  try { b = await request.json() } catch { throw httpError(400, 'Cerere invalidă') }
  if (b.website) return json({ ok: true }) // capcană anti-roboți: câmpul ascuns trebuie să fie gol

  // acordul pentru prelucrarea datelor (bifa din formular) e obligatoriu și verificat aici, nu doar în browser
  if (b.agree !== true) throw httpError(400, 'Bifează acordul pentru folosirea datelor (vezi termenii și politica de confidențialitate).')

  const name = clean(b.name, 80)
  const phone = clean(b.phone, 30).replace(/[^\d+]/g, '')
  const email = clean(b.email, 120).toLowerCase() || null
  const note = clean(b.note, 500)
  const zone = ['Oriunde', 'Înăuntru', 'Terasă'].includes(b.zone) ? b.zone : 'Oriunde'
  const day = clean(b.date, 10)
  const time = clean(b.time, 5)
  const persons = parseInt(b.persons, 10)

  if (name.length < 2) throw httpError(400, 'Completează numele.')
  if (phone.replace(/\D/g, '').length < 9) throw httpError(400, 'Completează un număr de telefon valid.')
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) throw httpError(400, 'Adresa de email nu pare corectă.')
  if (!/^\d{4}-\d{2}-\d{2}$/.test(day) || !/^\d{2}:\d{2}$/.test(time)) throw httpError(400, 'Alege data și ora.')

  const [[settings], closed] = await Promise.all([
    db(env, 'settings?id=eq.1&select=*'),
    db(env, `closed_days?day=eq.${day}&select=day,reason`),
  ])
  if (!(persons >= 1)) throw httpError(400, 'Alege numărul de persoane.')
  if (persons > settings.max_persons) {
    throw httpError(400, `Pentru grupuri de peste ${settings.max_persons} persoane te rugăm să ne suni.`)
  }
  const slotErr = checkSlot(settings, closed, day, time)
  if (slotErr) throw httpError(400, slotErr)

  // anti-spam: max 3 cereri în așteptare pe același telefon, max 6 cereri / oră de pe același IP
  const ip = request.headers.get('CF-Connecting-IP') || ''
  const ipHash = ip ? [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(ip + 'irishpub')))]
    .slice(0, 12).map((x) => x.toString(16).padStart(2, '0')).join('') : null
  const digits = phone.replace(/\D/g, '').slice(-9)
  const since = new Date(Date.now() - 3600e3).toISOString()
  const [samePhone, sameIp] = await Promise.all([
    db(env, `reservations?status=eq.pending&phone=like.*${digits}&select=id`),
    ipHash ? db(env, `reservations?ip_hash=eq.${ipHash}&created_at=gte.${since}&select=id`) : [],
  ])
  if (samePhone.length >= 3 || sameIp.length >= 6) {
    throw httpError(429, 'Ai deja câteva cereri în așteptare. Te rugăm să ne suni pentru alte modificări.')
  }

  const [r] = await db(env, 'reservations?select=*', {
    method: 'POST',
    headers: { Prefer: 'return=representation' },
    body: { day, time, persons, zone, name, phone, email, note, ip_hash: ipHash },
  })

  const today = nowLocal().date
  const when = day === today ? 'AZI' : fmtDate(day)
  waitUntil(Promise.allSettled([
    sendPush(env, {
      title: `Rezervare nouă: ${persons} pers. · ${when} ${time}`,
      body: `${name} · ${phone}${note ? ' · ' + note : ''}`,
      tag: 'res-' + r.id,
      url: `/admin/#rezervari/${day}`,
    }),
    email && mailConfigured(env) ? sendMail(env, { to: email, ...receivedEmail(r) }) : null,
    applyRetention(env),
  ]).then((rs) => rs.forEach((x) => x.status === 'rejected' && console.error(x.reason))))

  return json({ ok: true, id: r.id, emailed: !!(email && mailConfigured(env)) })
})
