// POST /api/decide — confirmă / refuză / anulează o rezervare (din admin) și anunță clientul pe email.
import { withConfig } from '../../lib/config.js'
import { db, json, handle, httpError, requireStaff } from '../../lib/supabase.js'
import { sendMail, mailConfigured } from '../../lib/mail.js'
import { decisionEmail } from '../../lib/emails.js'

export const onRequestPost = handle(async ({ request, env: rawEnv }) => {
  const env = withConfig(rawEnv)
  const { user } = await requireStaff(env, request)
  const b = await request.json().catch(() => ({}))
  if (!/^[0-9a-f-]{36}$/.test(b.id || '')) throw httpError(400, 'Rezervare invalidă')
  if (!['confirmed', 'refused', 'cancelled', 'pending'].includes(b.status)) throw httpError(400, 'Stare invalidă')
  const reply = String(b.reply ?? '').trim().slice(0, 500)

  const [r] = await db(env, `reservations?id=eq.${b.id}&select=*`, {
    method: 'PATCH',
    headers: { Prefer: 'return=representation' },
    body: { status: b.status, reply, decided_by: user.id, decided_at: new Date().toISOString() },
  })
  if (!r) throw httpError(404, 'Rezervarea nu mai există')

  let emailed = false, emailError = null
  if (b.notify !== false && r.email && b.status !== 'pending') {
    if (!mailConfigured(env)) emailError = 'Emailul nu e configurat încă pe server.'
    else {
      try {
        await sendMail(env, { to: r.email, ...decisionEmail(r) })
        emailed = true
        await db(env, `reservations?id=eq.${r.id}`, { method: 'PATCH', body: { email_sent: true } })
      } catch (e) { console.error(e); emailError = 'Emailul nu a putut fi trimis.' }
    }
  }
  return json({ ok: true, reservation: { ...r, email_sent: emailed || r.email_sent }, emailed, emailError })
})
