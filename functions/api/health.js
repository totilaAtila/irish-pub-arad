// GET /api/health — ce e configurat pe server (fără a arăta secretele). Folosit și ca keep-alive.
import { withConfig } from '../../lib/config.js'
import { mailConfigured } from '../../lib/mail.js'

export async function onRequestGet({ env: rawEnv }) {
  const env = withConfig(rawEnv)
  let db = false
  try {
    const r = await fetch(`${env.SUPABASE_URL}/rest/v1/rpc/keepalive_ping`, {
      method: 'POST',
      headers: { apikey: env.SUPABASE_PUBLISHABLE_KEY, 'Content-Type': 'application/json' },
      body: JSON.stringify({ p_source: 'cloudflare' }),
    })
    db = r.ok
  } catch {}
  return new Response(JSON.stringify({ db, secretKey: !!env.SUPABASE_SECRET_KEY, mail: mailConfigured(env) }), {
    headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' },
  })
}
