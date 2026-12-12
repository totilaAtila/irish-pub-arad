// GET  /api/push → cheia publică VAPID (pentru abonare)
// POST /api/push → trimite o notificare de test pe dispozitivele utilizatorului logat
import { withConfig } from '../../lib/config.js'
import { json, handle, requireStaff } from '../../lib/supabase.js'
import { getVapidKeys, sendPush } from '../../lib/webpush.js'

export const onRequestGet = handle(async ({ env }) => {
  const { pub } = await getVapidKeys(withConfig(env))
  return json({ publicKey: pub })
})

export const onRequestPost = handle(async ({ request, env: rawEnv }) => {
  const env = withConfig(rawEnv)
  const { user } = await requireStaff(env, request)
  const r = await sendPush(env, { title: 'Test Irish Pub Admin ✓', body: 'Notificările funcționează pe acest dispozitiv.', tag: 'test', url: '/admin/' }, { userId: user.id })
  return json({ ok: true, ...r })
})
