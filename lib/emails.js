// Textele emailurilor către clienți.
import { PUB_NAME, PUB_PHONE, PUB_ADDRESS } from './config.js'
import { fmtDate } from './time.js'

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]))
const hhmm = (t) => String(t).slice(0, 5)

function layout(title, paragraphs) {
  const html = `<!doctype html><html><body style="margin:0;background:#f4f1ea;font-family:Arial,Helvetica,sans-serif;color:#1d2a24">
<div style="max-width:520px;margin:0 auto;padding:24px">
<div style="background:#0e3b2c;color:#e0ad3a;padding:18px 22px;border-radius:14px 14px 0 0;font-size:20px;font-weight:bold">${esc(PUB_NAME)}</div>
<div style="background:#fff;padding:22px;border-radius:0 0 14px 14px;line-height:1.55;font-size:15px">
<h2 style="margin:0 0 12px;font-size:19px">${esc(title)}</h2>
${paragraphs.map((p) => `<p style="margin:0 0 12px">${p}</p>`).join('\n')}
<p style="margin:18px 0 0;color:#5b6b63;font-size:13px">${esc(PUB_NAME)} · ${esc(PUB_ADDRESS)} · <a href="tel:+40728247474" style="color:#0e3b2c">${esc(PUB_PHONE)}</a></p>
</div></div></body></html>`
  const text = [title, '', ...paragraphs.map((p) => p.replace(/<[^>]+>/g, '')), '', `${PUB_NAME} · ${PUB_ADDRESS} · ${PUB_PHONE}`].join('\n')
  return { html, text }
}

const details = (r) => `<b>${esc(fmtDate(r.day))}, ora ${esc(hhmm(r.time))}</b> · ${esc(r.persons)} ${r.persons == 1 ? 'persoană' : 'persoane'}${r.zone && r.zone !== 'Oriunde' ? ` · ${esc(r.zone)}` : ''}`

export function receivedEmail(r) {
  return {
    subject: `Am primit cererea de rezervare – ${PUB_NAME}`,
    ...layout(`Mulțumim, ${r.name}!`, [
      `Am primit cererea ta de rezervare: ${details(r)}.`,
      'Rezervarea nu este încă confirmată. Îți scriem din nou imediat ce o verificăm.',
      `Dacă vrei să schimbi ceva, sună-ne la <a href="tel:+40728247474">${esc(PUB_PHONE)}</a>.`,
    ]),
  }
}

export function decisionEmail(r) {
  const extra = r.reply ? [`Mesaj de la noi: <i>${esc(r.reply)}</i>`] : []
  if (r.status === 'confirmed') {
    return {
      subject: `Rezervare confirmată – ${PUB_NAME}, ${fmtDate(r.day)} ${hhmm(r.time)}`,
      ...layout('Rezervarea ta este confirmată ✓', [
        `Te așteptăm ${details(r)}.`,
        ...extra,
        `Dacă nu mai poți ajunge, te rugăm să ne anunți la <a href="tel:+40728247474">${esc(PUB_PHONE)}</a>, ca să dăm masa altcuiva.`,
      ]),
    }
  }
  if (r.status === 'cancelled') {
    return {
      subject: `Rezervare anulată – ${PUB_NAME}`,
      ...layout('Rezervarea a fost anulată', [`Rezervarea pentru ${details(r)} a fost anulată.`, ...extra,
        `Pentru întrebări, sună-ne la <a href="tel:+40728247474">${esc(PUB_PHONE)}</a>.`]),
    }
  }
  return {
    subject: `Nu avem loc la ora cerută – ${PUB_NAME}`,
    ...layout('Ne pare rău, nu avem loc', [
      `Nu putem onora cererea pentru ${details(r)}.`,
      ...extra,
      `Poți încerca altă oră pe site sau ne poți suna la <a href="tel:+40728247474">${esc(PUB_PHONE)}</a>.`,
    ]),
  }
}
