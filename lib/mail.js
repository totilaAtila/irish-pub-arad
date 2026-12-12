// Trimitere email prin SMTP Gmail (smtp.gmail.com:465, TLS) direct din Cloudflare (cloudflare:sockets).
// Necesită în Cloudflare: SMTP_USER (adresa Gmail) și SMTP_PASS (parolă de aplicație Google, 16 litere).
import { connect } from 'cloudflare:sockets'

const enc = new TextEncoder()
const dec = new TextDecoder()
const b64 = (s) => { let o = ''; for (const x of enc.encode(s)) o += String.fromCharCode(x); return btoa(o) }
const encWord = (s) => /^[\x20-\x7e]*$/.test(s) ? s : `=?UTF-8?B?${b64(s)}?=`
const wrap76 = (s) => s.replace(/.{1,76}/g, '$&\r\n')

export function mailConfigured(env) { return !!(env.SMTP_USER && env.SMTP_PASS) }

export async function sendMail(env, { to, subject, text, html, replyTo }) {
  if (!mailConfigured(env)) throw new Error('SMTP neconfigurat')
  const host = env.SMTP_HOST || 'smtp.gmail.com'
  const from = env.SMTP_USER
  const fromName = env.MAIL_FROM_NAME || 'Irish Pub Arad'
  const socket = connect({ hostname: host, port: Number(env.SMTP_PORT || 465) }, { secureTransport: 'on', allowHalfOpen: false })
  const writer = socket.writable.getWriter()
  const reader = socket.readable.getReader()
  let buf = ''
  async function reply() {
    // citește un răspuns SMTP complet (linii "250-..." până la "250 ...")
    for (;;) {
      const lines = buf.split('\r\n')
      for (let i = 0; i < lines.length - 1; i++) {
        if (/^\d{3} /.test(lines[i])) {
          const out = lines.slice(0, i + 1).join('\n')
          buf = lines.slice(i + 1).join('\r\n')
          return { code: Number(lines[i].slice(0, 3)), text: out }
        }
      }
      const { value, done } = await reader.read()
      if (done) throw new Error('SMTP: conexiune închisă')
      buf += dec.decode(value, { stream: true })
    }
  }
  async function cmd(line, expect) {
    if (line !== null) await writer.write(enc.encode(line + '\r\n'))
    const r = await reply()
    if (!expect.includes(r.code)) throw new Error(`SMTP ${line?.split(' ')[0] ?? 'greeting'}: ${r.text}`)
    return r
  }
  const boundary = 'b' + crypto.randomUUID().replace(/-/g, '')
  const msg = [
    `From: ${encWord(fromName)} <${from}>`,
    `To: <${to}>`,
    ...(replyTo ? [`Reply-To: <${replyTo}>`] : []),
    `Subject: ${encWord(subject)}`,
    `Date: ${new Date().toUTCString().replace('GMT', '+0000')}`,
    `Message-ID: <${crypto.randomUUID()}@${from.split('@')[1]}>`,
    'MIME-Version: 1.0',
    `Content-Type: multipart/alternative; boundary="${boundary}"`,
    '',
    `--${boundary}`,
    'Content-Type: text/plain; charset=UTF-8',
    'Content-Transfer-Encoding: base64',
    '',
    wrap76(b64(text)),
    `--${boundary}`,
    'Content-Type: text/html; charset=UTF-8',
    'Content-Transfer-Encoding: base64',
    '',
    wrap76(b64(html || text)),
    `--${boundary}--`,
    '',
  ].join('\r\n')
  try {
    await cmd(null, [220])
    await cmd('EHLO irishpubarad.pages.dev', [250])
    await cmd('AUTH LOGIN', [334])
    await cmd(b64(from), [334])
    await cmd(b64(env.SMTP_PASS.replace(/\s+/g, '')), [235])
    await cmd(`MAIL FROM:<${from}>`, [250])
    await cmd(`RCPT TO:<${to}>`, [250, 251])
    await cmd('DATA', [354])
    await cmd(msg.replace(/\r\n\./g, '\r\n..') + '\r\n.', [250])
    await cmd('QUIT', [221]).catch(() => {})
  } finally {
    try { await socket.close() } catch {}
  }
}
