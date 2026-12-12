// POST /api/staff — proprietarul adaugă / șterge personal sau schimbă rolul.
import { withConfig } from '../../lib/config.js'
import { db, json, handle, httpError, requireStaff } from '../../lib/supabase.js'

async function authAdmin(env, path, method, body) {
  const res = await fetch(`${env.SUPABASE_URL}/auth/v1/admin/${path}`, {
    method,
    headers: {
      apikey: env.SUPABASE_SECRET_KEY,
      ...(env.SUPABASE_SECRET_KEY.startsWith('sb_') ? {} : { Authorization: `Bearer ${env.SUPABASE_SECRET_KEY}` }),
      'Content-Type': 'application/json',
    },
    body: body ? JSON.stringify(body) : undefined,
  })
  const data = await res.json().catch(() => ({}))
  if (!res.ok) throw httpError(400, data.msg || data.message || data.error_description || 'Eroare la cont')
  return data
}

export const onRequestPost = handle(async ({ request, env: rawEnv }) => {
  const env = withConfig(rawEnv)
  const { user } = await requireStaff(env, request, { owner: true })
  const b = await request.json().catch(() => ({}))

  if (b.action === 'add') {
    const email = String(b.email || '').trim().toLowerCase()
    const name = String(b.name || '').trim().slice(0, 60)
    const role = b.role === 'owner' ? 'owner' : 'staff'
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw httpError(400, 'Email invalid')
    if (String(b.password || '').length < 8) throw httpError(400, 'Parola trebuie să aibă cel puțin 8 caractere')
    const u = await authAdmin(env, 'users', 'POST', { email, password: b.password, email_confirm: true, user_metadata: { name } })
    await db(env, 'staff', { method: 'POST', headers: { Prefer: 'return=minimal' }, body: { user_id: u.id, email, name, role } })
    return json({ ok: true })
  }
  if (b.action === 'role') {
    if (b.user_id === user.id) throw httpError(400, 'Nu îți poți schimba propriul rol')
    await db(env, `staff?user_id=eq.${b.user_id}`, { method: 'PATCH', body: { role: b.role === 'owner' ? 'owner' : 'staff' } })
    return json({ ok: true })
  }
  if (b.action === 'password') {
    if (String(b.password || '').length < 8) throw httpError(400, 'Parola trebuie să aibă cel puțin 8 caractere')
    const [s] = await db(env, `staff?user_id=eq.${b.user_id}&select=user_id`)
    if (!s) throw httpError(404, 'Nu există')
    await authAdmin(env, `users/${b.user_id}`, 'PUT', { password: b.password })
    return json({ ok: true })
  }
  if (b.action === 'remove') {
    if (b.user_id === user.id) throw httpError(400, 'Nu te poți șterge pe tine')
    const [s] = await db(env, `staff?user_id=eq.${b.user_id}&select=user_id`)
    if (!s) throw httpError(404, 'Nu există')
    await authAdmin(env, `users/${b.user_id}`, 'DELETE')
    return json({ ok: true })
  }
  throw httpError(400, 'Acțiune necunoscută')
})
