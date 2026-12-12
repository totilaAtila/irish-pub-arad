// Web Push (RFC 8291 aes128gcm + VAPID ES256), WebCrypto only — portat din Scanner (send-push).
// Cheile VAPID se generează automat la prima folosire și se păstrează în public.app_secrets.
import { db } from './supabase.js'

const enc = new TextEncoder()
export function b64uToBytes(s) {
  s = s.replace(/-/g, '+').replace(/_/g, '/').replace(/=+$/, '')
  s += '='.repeat((4 - (s.length % 4)) % 4)
  return Uint8Array.from(atob(s), (c) => c.charCodeAt(0))
}
export function bytesToB64u(b) {
  let s = ''
  for (const x of b) s += String.fromCharCode(x)
  return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=/g, '')
}

export async function getVapidKeys(env) {
  const rows = await db(env, 'app_secrets?key=in.(vapid_public,vapid_private)&select=key,value')
  const m = Object.fromEntries(rows.map((r) => [r.key, r.value]))
  if (m.vapid_public && m.vapid_private) return { pub: m.vapid_public, priv: m.vapid_private }
  const kp = await crypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, ['sign', 'verify'])
  const jwk = await crypto.subtle.exportKey('jwk', kp.privateKey)
  const pub = bytesToB64u(new Uint8Array([4, ...b64uToBytes(jwk.x), ...b64uToBytes(jwk.y)]))
  // ignore-duplicates: dacă două cereri generează simultan, prima câștigă; recitim.
  await db(env, 'app_secrets', {
    method: 'POST',
    headers: { Prefer: 'resolution=ignore-duplicates,return=minimal' },
    body: [{ key: 'vapid_public', value: pub }, { key: 'vapid_private', value: jwk.d }],
  })
  const again = await db(env, 'app_secrets?key=in.(vapid_public,vapid_private)&select=key,value')
  const m2 = Object.fromEntries(again.map((r) => [r.key, r.value]))
  return { pub: m2.vapid_public, priv: m2.vapid_private }
}

async function vapidJwt(endpoint, pub, priv, subject) {
  const p = b64uToBytes(pub)
  const key = await crypto.subtle.importKey('jwk',
    { kty: 'EC', crv: 'P-256', d: priv, x: bytesToB64u(p.slice(1, 33)), y: bytesToB64u(p.slice(33, 65)) },
    { name: 'ECDSA', namedCurve: 'P-256' }, false, ['sign'])
  const h = bytesToB64u(enc.encode(JSON.stringify({ typ: 'JWT', alg: 'ES256' })))
  const b = bytesToB64u(enc.encode(JSON.stringify({
    aud: new URL(endpoint).origin, exp: Math.floor(Date.now() / 1000) + 43200, sub: subject,
  })))
  const sig = new Uint8Array(await crypto.subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, key, enc.encode(`${h}.${b}`)))
  return `${h}.${b}.${bytesToB64u(sig)}`
}

async function hkdf(salt, ikm, info, bits) {
  const k = await crypto.subtle.importKey('raw', ikm, 'HKDF', false, ['deriveBits'])
  return new Uint8Array(await crypto.subtle.deriveBits({ name: 'HKDF', hash: 'SHA-256', salt, info }, k, bits))
}

async function encrypt(plaintext, p256dh, auth) {
  const clientPub = b64uToBytes(p256dh)
  const authSecret = b64uToBytes(auth)
  const eph = await crypto.subtle.generateKey({ name: 'ECDH', namedCurve: 'P-256' }, true, ['deriveBits'])
  const ephPub = new Uint8Array(await crypto.subtle.exportKey('raw', eph.publicKey))
  const peer = await crypto.subtle.importKey('raw', clientPub, { name: 'ECDH', namedCurve: 'P-256' }, false, [])
  const shared = new Uint8Array(await crypto.subtle.deriveBits({ name: 'ECDH', public: peer }, eph.privateKey, 256))
  const ikm = await hkdf(authSecret, shared, new Uint8Array([...enc.encode('WebPush: info\0'), ...clientPub, ...ephPub]), 256)
  const salt = crypto.getRandomValues(new Uint8Array(16))
  const cekBits = await hkdf(salt, ikm, enc.encode('Content-Encoding: aes128gcm\0'), 128)
  const nonce = await hkdf(salt, ikm, enc.encode('Content-Encoding: nonce\0'), 96)
  const cek = await crypto.subtle.importKey('raw', cekBits, 'AES-GCM', false, ['encrypt'])
  const plain = enc.encode(plaintext)
  const record = new Uint8Array(plain.length + 1)
  record.set(plain); record[plain.length] = 2
  const cipher = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv: nonce }, cek, record))
  const header = new Uint8Array(21 + ephPub.length)
  header.set(salt)
  new DataView(header.buffer).setUint32(16, 4096, false)
  header[20] = ephPub.length
  header.set(ephPub, 21)
  const out = new Uint8Array(header.length + cipher.length)
  out.set(header); out.set(cipher, header.length)
  return out
}

/** Trimite notificarea către toate dispozitivele abonate (sau doar ale unui user). */
export async function sendPush(env, payload, { userId } = {}) {
  const { pub, priv } = await getVapidKeys(env)
  const filter = userId ? `&user_id=eq.${userId}` : ''
  const subs = await db(env, `push_subscriptions?select=endpoint,p256dh,auth${filter}`)
  const body = JSON.stringify(payload)
  const subject = `mailto:${env.SMTP_USER || 'irishpubaradsite@gmail.com'}`
  const expired = []
  const results = await Promise.allSettled(subs.map(async (s) => {
    const res = await fetch(s.endpoint, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/octet-stream',
        'Content-Encoding': 'aes128gcm',
        Authorization: `vapid t=${await vapidJwt(s.endpoint, pub, priv, subject)},k=${pub}`,
        TTL: '86400',
        Urgency: 'high',
      },
      body: await encrypt(body, s.p256dh, s.auth),
    })
    if (res.status === 404 || res.status === 410) expired.push(s.endpoint)
    return res.status
  }))
  if (expired.length) {
    await db(env, `push_subscriptions?endpoint=in.(${expired.map((e) => `"${e}"`).join(',')})`, { method: 'DELETE' })
  }
  return { sent: results.filter((r) => r.status === 'fulfilled' && r.value < 300).length, total: subs.length }
}
