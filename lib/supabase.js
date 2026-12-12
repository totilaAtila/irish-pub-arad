// Acces REST la Supabase din funcțiile Cloudflare, cu cheia secretă (ocolește RLS).

export async function db(env, path, { method = 'GET', body, headers = {} } = {}) {
  const res = await fetch(`${env.SUPABASE_URL}/rest/v1/${path}`, {
    method,
    headers: {
      apikey: env.SUPABASE_SECRET_KEY,
      ...(env.SUPABASE_SECRET_KEY.startsWith('sb_') ? {} : { Authorization: `Bearer ${env.SUPABASE_SECRET_KEY}` }),
      'Content-Type': 'application/json',
      ...headers,
    },
    body: body === undefined ? undefined : JSON.stringify(body),
  })
  const text = await res.text()
  if (!res.ok) throw new Error(`Supabase ${method} ${path.split('?')[0]}: ${res.status} ${text}`)
  return text ? JSON.parse(text) : null
}

/** Verifică tokenul utilizatorului din admin și întoarce rândul lui din staff (sau aruncă 401/403). */
export async function requireStaff(env, request, { owner = false } = {}) {
  const auth = request.headers.get('Authorization') || ''
  if (!auth.startsWith('Bearer ')) throw httpError(401, 'Neautentificat')
  const r = await fetch(`${env.SUPABASE_URL}/auth/v1/user`, {
    headers: { apikey: env.SUPABASE_PUBLISHABLE_KEY, Authorization: auth },
  })
  if (!r.ok) throw httpError(401, 'Sesiune expirată, autentifică-te din nou')
  const user = await r.json()
  const [staff] = await db(env, `staff?user_id=eq.${user.id}&select=*`)
  if (!staff) throw httpError(403, 'Contul nu are acces la admin')
  if (owner && staff.role !== 'owner') throw httpError(403, 'Doar proprietarul poate face asta')
  return { user, staff }
}

export function httpError(status, message) {
  const e = new Error(message); e.status = status; return e
}

export function json(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status, headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' },
  })
}

export function handle(fn) {
  return async (ctx) => {
    try {
      if (!ctx.env.SUPABASE_SECRET_KEY) return json({ error: 'Serverul nu e configurat încă (lipsește SUPABASE_SECRET_KEY).' }, 503)
      return await fn(ctx)
    } catch (e) {
      if (!e.status) console.error(e)
      return json({ error: e.status ? e.message : 'Eroare internă, încearcă din nou.' }, e.status || 500)
    }
  }
}
