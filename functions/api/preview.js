// GET /api/preview?url=…        → previzualizare pentru un link dintr-un eveniment (titlu, descriere, site, are poză?), ca în WhatsApp
// GET /api/preview?url=…&img=1  → poza previzualizării, servită de la noi (vizitatorul nu contactează site-uri terțe)
// Acceptă doar linkuri care apar în descrierea unui eveniment activ, ca să nu poată fi folosit ca proxy de oricine.
// Rezultatele stau în cache-ul Cloudflare o zi.
import { withConfig } from '../../lib/config.js'

const DAY = 86400
const UA = 'Mozilla/5.0 (compatible; IrishPubAradPreview/1.0; +https://irishpubarad.pages.dev)'

const out = (data, status = 200, maxAge = DAY) => new Response(JSON.stringify(data), {
  status, headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': `public, max-age=${maxAge}` },
})

export function youtubeId(u) {
  try {
    const x = new URL(u), h = x.hostname.replace(/^(www\.|m\.|music\.)/, '')
    let id = null
    if (h === 'youtu.be') id = x.pathname.slice(1).split('/')[0]
    else if (h === 'youtube.com' || h === 'youtube-nocookie.com') {
      if (x.pathname === '/watch') id = x.searchParams.get('v')
      else { const m = x.pathname.match(/^\/(?:embed|shorts|live|v)\/([^/?#]+)/); if (m) id = m[1] }
    }
    return id && /^[\w-]{11}$/.test(id) ? id : null
  } catch { return null }
}

function safeUrl(raw) {
  let u
  try { u = new URL(raw) } catch { return null }
  if (!/^https?:$/.test(u.protocol) || u.username || u.password || (u.port && !['80', '443'].includes(u.port))) return null
  const h = u.hostname
  if (h === 'localhost' || h.endsWith('.local') || h.endsWith('.internal') || /^[\d.]+$/.test(h) || h.includes(':')) return null
  return u
}

const ENT = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ' }
const decode = (s) => s.replace(/&(#x?[\da-f]+|\w+);/gi, (m, e) => e[0] === '#' ? String.fromCodePoint(parseInt(e[1].toLowerCase() === 'x' ? e.slice(2) : e.slice(1), e[1].toLowerCase() === 'x' ? 16 : 10)) : (ENT[e.toLowerCase()] ?? m))
const clip = (s, n) => { s = (s || '').replace(/\s+/g, ' ').trim(); return s.length > n ? s.slice(0, n - 1).trimEnd() + '…' : s }

async function readText(res, limit = 400000) {
  const reader = res.body.getReader(); const chunks = []; let n = 0
  while (n < limit) { const { done, value } = await reader.read(); if (done) break; chunks.push(value); n += value.length }
  reader.cancel().catch(() => {})
  const buf = new Uint8Array(n); let o = 0; for (const c of chunks) { buf.set(c.subarray(0, Math.min(c.length, n - o)), o); o += c.length }
  return new TextDecoder('utf-8', { fatal: false }).decode(buf)
}

function parseMeta(html, base) {
  const head = html.slice(0, 300000)
  const metas = {}
  for (const m of head.matchAll(/<meta\b[^>]*>/gi)) {
    const tag = m[0]
    const key = (tag.match(/\b(?:property|name|itemprop)\s*=\s*["']([^"']+)["']/i) || [])[1]
    const val = (tag.match(/\bcontent\s*=\s*"([^"]*)"/i) || tag.match(/\bcontent\s*=\s*'([^']*)'/i) || [])[1]
    if (key && val !== undefined && !(key.toLowerCase() in metas)) metas[key.toLowerCase()] = decode(val)
  }
  const title = metas['og:title'] || metas['twitter:title'] || decode((head.match(/<title[^>]*>([^<]*)<\/title>/i) || [])[1] || '')
  const description = metas['og:description'] || metas['twitter:description'] || metas['description'] || ''
  let image = metas['og:image:secure_url'] || metas['og:image'] || metas['og:image:url'] || metas['twitter:image'] || metas['twitter:image:src'] || ''
  try { image = image ? new URL(image, base).href : '' } catch { image = '' }
  return { title: clip(title, 120), description: clip(description, 220), site: clip(metas['og:site_name'] || '', 60), image }
}

async function allowed(env, url) {
  const r = await fetch(`${env.SUPABASE_URL}/rest/v1/events?active=eq.true&select=description`, { headers: { apikey: env.SUPABASE_PUBLISHABLE_KEY } })
  if (!r.ok) return false
  // potrivire exactă cu linkurile extrase din descriere (aceeași regulă ca pe site), nu doar „conține textul”
  return (await r.json()).some((e) => [...(e.description || '').matchAll(/https?:\/\/[^\s<>"']+/g)].some((m) => m[0].replace(/[.,;:!?)\]]+$/, '') === url))
}

async function meta(url) {
  const yt = youtubeId(url)
  if (yt) {
    const r = await fetch(`https://www.youtube.com/oembed?format=json&url=${encodeURIComponent('https://www.youtube.com/watch?v=' + yt)}`, { headers: { 'User-Agent': UA } })
    const j = r.ok ? await r.json() : {}
    return { kind: 'youtube', id: yt, title: clip(j.title || 'Video YouTube', 120), description: '', site: clip(j.author_name || 'YouTube', 60), image: `https://i.ytimg.com/vi/${yt}/hqdefault.jpg` }
  }
  const ctl = new AbortController(); const t = setTimeout(() => ctl.abort(), 8000)
  try {
    const r = await fetch(url, { headers: { 'User-Agent': UA, Accept: 'text/html,application/xhtml+xml', 'Accept-Language': 'ro,en;q=0.8' }, redirect: 'follow', signal: ctl.signal })
    const type = r.headers.get('content-type') || ''
    if (!r.ok || !type.includes('html')) return { kind: 'page', title: '', description: '', site: '', image: '' }
    return { kind: 'page', ...parseMeta(await readText(r), r.url || url) }
  } finally { clearTimeout(t) }
}

export async function onRequestGet({ request, env: rawEnv, waitUntil }) {
  const env = withConfig(rawEnv)
  const q = new URL(request.url).searchParams
  const raw = q.get('url') || ''
  const wantImg = q.get('img') === '1'
  const u = safeUrl(raw)
  if (!u || raw.length > 600) return out({ error: 'Link invalid' }, 400, 300)

  const cache = caches.default
  const key = new Request(`https://preview.cache/${wantImg ? 'img' : 'meta'}?u=${encodeURIComponent(raw)}`)
  const hit = await cache.match(key)
  if (hit) return hit

  if (!(await allowed(env, raw))) return out({ error: 'Linkul nu apare în niciun eveniment' }, 404, 60)

  let res
  try {
    const m = await meta(raw)
    if (!wantImg) {
      res = out({ url: raw, host: u.hostname.replace(/^www\./, ''), kind: m.kind, id: m.id, title: m.title, description: m.description, site: m.site, image: !!m.image })
    } else {
      const iu = m.image && safeUrl(m.image)
      if (!iu) return out({ error: 'Fără poză' }, 404, 3600)
      const r = await fetch(iu.href, { headers: { 'User-Agent': UA, Accept: 'image/*' } })
      const type = r.headers.get('content-type') || ''
      const len = Number(r.headers.get('content-length') || 0)
      if (!r.ok || !type.startsWith('image/') || type.includes('svg') || len > 5e6) return out({ error: 'Poza nu poate fi încărcată' }, 404, 3600)
      const body = await r.arrayBuffer()
      if (body.byteLength > 5e6) return out({ error: 'Poza e prea mare' }, 404, 3600)
      res = new Response(body, { headers: { 'Content-Type': type, 'Cache-Control': `public, max-age=${DAY}`, 'X-Content-Type-Options': 'nosniff' } })
    }
  } catch (e) {
    return out({ url: raw, host: u.hostname.replace(/^www\./, ''), kind: youtubeId(raw) ? 'youtube' : 'page', id: youtubeId(raw), title: '', description: '', site: '', image: false }, 200, 600)
  }
  waitUntil(cache.put(key, res.clone()))
  return res
}
