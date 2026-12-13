// Irish Pub Admin — PWA pentru rezervări, meniu, program și echipă.
import { createClient } from 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm'

const C = window.PUB_CONFIG
const sb = createClient(C.supabaseUrl, C.supabaseKey, { auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true } })

// ── utilitare ────────────────────────────────────────────────────────────
const $ = (s, el = document) => el.querySelector(s)
const $$ = (s, el = document) => [...el.querySelectorAll(s)]
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]))
const pad = (n) => String(n).padStart(2, '0')
const hhmm = (t) => String(t ?? '').slice(0, 5)
function todayLocal() {
  const p = Object.fromEntries(new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Bucharest', year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(new Date()).map((x) => [x.type, x.value]))
  return `${p.year}-${p.month}-${p.day}`
}
const addDays = (d, n) => { const x = new Date(d + 'T12:00:00Z'); x.setUTCDate(x.getUTCDate() + n); return x.toISOString().slice(0, 10) }
const fmtDay = (d, opts = { weekday: 'long', day: 'numeric', month: 'long' }) => new Date(d + 'T12:00:00Z').toLocaleDateString('ro-RO', { timeZone: 'UTC', ...opts })
const relDay = (d) => { const t = todayLocal(); return d === t ? 'Azi' : d === addDays(t, 1) ? 'Mâine' : d === addDays(t, -1) ? 'Ieri' : fmtDay(d, { weekday: 'short', day: 'numeric', month: 'short' }) }
const STATUS = { pending: 'În așteptare', confirmed: 'Confirmată', refused: 'Refuzată', cancelled: 'Anulată' }
const AL = { gluten: 'Gluten', crustacee: 'Crustacee', oua: 'Ouă', peste: 'Pește', arahide: 'Arahide', soia: 'Soia', lactoza: 'Lactoză', nuci: 'Nuci', telina: 'Țelină', mustar: 'Muștar', susan: 'Susan', sulfiti: 'Sulfiți', lupin: 'Lupin', moluste: 'Moluște' }
const NUT = [['kcal', 'kcal'], ['fat', 'Grăsimi (g)'], ['sat_fat', 'din care saturate (g)'], ['carbs', 'Carbohidrați (g)'], ['sugar', 'din care zaharuri (g)'], ['protein', 'Proteine (g)'], ['salt', 'Sare (g)']]
const DAYS = [['1', 'Luni'], ['2', 'Marți'], ['3', 'Miercuri'], ['4', 'Joi'], ['5', 'Vineri'], ['6', 'Sâmbătă'], ['0', 'Duminică']]

function toast(msg, err = false) {
  const t = $('#toast'); t.textContent = msg; t.className = 'show' + (err ? ' err' : '')
  clearTimeout(toast.t); toast.t = setTimeout(() => { t.className = '' }, err ? 5000 : 2600)
}
async function api(path, body) {
  const { data: { session } } = await sb.auth.getSession()
  const r = await fetch(path, {
    method: body ? 'POST' : 'GET',
    headers: { 'Content-Type': 'application/json', ...(session ? { Authorization: `Bearer ${session.access_token}` } : {}) },
    body: body ? JSON.stringify(body) : undefined,
  })
  const j = await r.json().catch(() => ({}))
  if (!r.ok) throw new Error(j.error || `Eroare ${r.status}`)
  return j
}
const must = ({ data, error }) => { if (error) throw new Error(error.message); return data }
function dialog(html, onSubmit) {
  const d = $('#dlg')
  d.innerHTML = `<form method="dialog">${html}</form>`
  const f = $('form', d)
  return new Promise((resolve) => {
    f.addEventListener('submit', async (e) => {
      const v = e.submitter?.value
      if (v === 'cancel') { e.preventDefault(); d.close(); resolve(null); return }
      e.preventDefault()
      try {
        const out = onSubmit ? await onSubmit(new FormData(f), v, f) : v
        if (out === false) return
        d.close(); resolve(out ?? true)
      } catch (err) { toast(err.message, true) }
    })
    d.addEventListener('close', () => resolve(null), { once: true })
    d.showModal()
  })
}
const ICON = {
  res: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="4" width="18" height="17" rx="2"/><path d="M3 9h18M8 2v4M16 2v4"/></svg>',
  menu: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M4 6h16M4 12h16M4 18h10"/></svg>',
  clock: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></svg>',
  ev: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 3l2.6 5.6 6 .7-4.5 4.1 1.2 6L12 16.4 6.7 19.4l1.2-6L3.4 9.3l6-.7z"/></svg>',
  team: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="9" cy="8" r="3.5"/><path d="M2.5 20c.8-3.5 3.4-5.5 6.5-5.5s5.7 2 6.5 5.5"/><path d="M16 4.5a3.5 3.5 0 0 1 0 7M18.5 14.8c1.6.8 2.6 2.6 3 5.2"/></svg>',
  me: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/></svg>',
}

// ── stare ────────────────────────────────────────────────────────────────
const st = { session: null, me: null, pendingCount: 0, day: todayLocal(), resMode: 'day', menu: null, channel: null, newIds: new Set() }
const isOwner = () => st.me?.role === 'owner'

// ── pornire ──────────────────────────────────────────────────────────────
if ('serviceWorker' in navigator) {
  navigator.serviceWorker.register('/admin/sw.js', { scope: '/admin/' }).catch(console.warn)
  navigator.serviceWorker.addEventListener('message', (e) => {
    if (e.data?.type === 'push' && st.me) { refreshPending(); if (route().name === 'rezervari') renderRoute() }
    if (e.data?.type === 'open') { const u = new URL(e.data.url); location.hash = u.hash || '#rezervari' }
  })
}

sb.auth.onAuthStateChange((event, session) => {
  st.session = session
  if (event === 'PASSWORD_RECOVERY') { showSetPassword(); return }
  if (event === 'SIGNED_OUT') { st.me = null; showLogin() }
})

async function boot() {
  const { data: { session } } = await sb.auth.getSession()
  st.session = session
  if (location.hash.includes('type=recovery')) return showSetPassword()
  if (!session) return showLogin()
  const me = must(await sb.from('staff').select('*').eq('user_id', session.user.id).maybeSingle())
  if (!me) {
    $('#app').innerHTML = `<div class="login card"><h1>Fără acces</h1><p class="mut" style="text-align:center">Contul <b>${esc(session.user.email)}</b> nu este în echipa pub-ului. Roagă proprietarul să te adauge.</p><button class="btn" id="lo">Ieși din cont</button></div>`
    $('#lo').onclick = () => sb.auth.signOut()
    return
  }
  st.me = me
  shell()
  subscribeRealtime()
  refreshPending()
  renderRoute()
  if (navigator.clearAppBadge) navigator.clearAppBadge().catch(() => {})
}

function showLogin(msg = '') {
  $('#app').innerHTML = `<div class="login">
    <img class="logo" src="/admin/icons/icon-192.png" alt="">
    <h1>Irish Pub Admin</h1><p class="mut" style="text-align:center;margin:0">Rezervări, meniu și program</p>
    ${msg ? `<div class="banner info" style="margin-top:14px">${esc(msg)}</div>` : ''}
    <form id="lf">
      <label class="f">Email<input name="email" type="email" autocomplete="username" required></label>
      <label class="f">Parolă<input name="password" type="password" autocomplete="current-password" required></label>
      <button class="btn p" type="submit">Intră în cont</button>
      <button class="btn ghost" type="button" id="forgot">Am uitat parola</button>
    </form></div>`
  $('#lf').onsubmit = async (e) => {
    e.preventDefault()
    const fd = new FormData(e.target), b = $('button[type=submit]', e.target)
    b.disabled = true
    const { error } = await sb.auth.signInWithPassword({ email: fd.get('email').trim(), password: fd.get('password') })
    b.disabled = false
    if (error) return toast(error.message === 'Invalid login credentials' ? 'Email sau parolă greșită.' : error.message, true)
    boot()
  }
  $('#forgot').onclick = async () => {
    const email = $('#lf [name=email]').value.trim()
    if (!email) return toast('Scrie întâi adresa de email.', true)
    const { error } = await sb.auth.resetPasswordForEmail(email, { redirectTo: location.origin + '/admin/' })
    if (error) return toast(error.message, true)
    showLogin('Ți-am trimis pe email un link pentru parolă nouă. Deschide-l pe acest dispozitiv.')
  }
}

function showSetPassword() {
  $('#app').innerHTML = `<div class="login"><img class="logo" src="/admin/icons/icon-192.png" alt=""><h1>Parolă nouă</h1>
    <form id="pf"><label class="f">Parola nouă (minim 8 caractere)<input name="p" type="password" minlength="8" autocomplete="new-password" required></label>
    <button class="btn p">Salvează parola</button></form></div>`
  $('#pf').onsubmit = async (e) => {
    e.preventDefault()
    const { error } = await sb.auth.updateUser({ password: new FormData(e.target).get('p') })
    if (error) return toast(error.message, true)
    history.replaceState(null, '', '/admin/#rezervari')
    toast('Parola a fost schimbată.')
    boot()
  }
}

function shell() {
  $('#app').innerHTML = `
    <header class="top"><h1>Irish Pub <small>Admin</small></h1><span class="who">${esc(st.me.name || st.me.email)}${isOwner() ? ' · proprietar' : ''}</span></header>
    <main id="view"></main>
    <nav class="tabs">
      <a href="#rezervari" data-r="rezervari">${ICON.res}Rezervări<span class="badge" id="pbadge" hidden></span></a>
      <a href="#meniu" data-r="meniu">${ICON.menu}Meniu</a>
      <a href="#program" data-r="program">${ICON.clock}Program</a>
      ${isOwner() ? `<a href="#evenimente" data-r="evenimente">${ICON.ev}Evenim.</a><a href="#echipa" data-r="echipa">${ICON.team}Echipă</a>` : ''}
      <a href="#cont" data-r="cont">${ICON.me}Cont</a>
    </nav>`
}

function route() {
  const [name, arg] = location.hash.replace(/^#/, '').split('/')
  return { name: name || 'rezervari', arg }
}
window.addEventListener('hashchange', () => { if (st.me) renderRoute() })
async function renderRoute() {
  const r = route()
  $$('nav.tabs a').forEach((a) => a.classList.toggle('on', a.dataset.r === r.name))
  const v = $('#view'); if (!v) return
  try {
    if (r.name === 'rezervari') { if (r.arg && /^\d{4}-\d{2}-\d{2}$/.test(r.arg)) { st.day = r.arg; st.resMode = 'day' } await viewReservations(v) }
    else if (r.name === 'meniu') await viewMenu(v)
    else if (r.name === 'program') await viewHours(v)
    else if (r.name === 'evenimente' && isOwner()) await viewEvents(v)
    else if (r.name === 'echipa' && isOwner()) await viewTeam(v)
    else if (r.name === 'cont') await viewAccount(v)
    else { location.hash = '#rezervari' }
  } catch (e) { v.innerHTML = `<div class="banner">${esc(e.message)}</div>` }
}

// ── realtime ─────────────────────────────────────────────────────────────
function subscribeRealtime() {
  if (st.channel) sb.removeChannel(st.channel)
  st.channel = sb.channel('res').on('postgres_changes', { event: '*', schema: 'public', table: 'reservations' }, (p) => {
    if (p.eventType === 'INSERT') { st.newIds.add(p.new.id); if (p.new.source === 'site') toast(`Rezervare nouă: ${p.new.name}, ${p.new.persons} pers.`) }
    refreshPending()
    if (route().name === 'rezervari' && !$('#dlg').open) renderRoute()
  }).subscribe()
}
async function refreshPending() {
  const { count } = await sb.from('reservations').select('id', { count: 'exact', head: true }).eq('status', 'pending').gte('day', todayLocal())
  st.pendingCount = count || 0
  const b = $('#pbadge'); if (b) { b.hidden = !count; b.textContent = count }
  if (navigator.setAppBadge) (count ? navigator.setAppBadge(count) : navigator.clearAppBadge()).catch(() => {})
}
document.addEventListener('visibilitychange', () => { if (!document.hidden && st.me) { refreshPending(); if (route().name === 'rezervari') renderRoute() } })

// ── REZERVĂRI ────────────────────────────────────────────────────────────
async function viewReservations(v) {
  const today = todayLocal()
  let q = sb.from('reservations').select('*')
  if (st.resMode === 'pending') q = q.eq('status', 'pending').gte('day', today).order('day').order('time')
  else q = q.eq('day', st.day).order('time')
  const rows = must(await q)
  const active = rows.filter((r) => r.status === 'pending' || r.status === 'confirmed')
  const persons = active.reduce((s, r) => s + r.persons, 0)
  v.innerHTML = `
    <div class="seg"><button data-m="day" class="${st.resMode === 'day' ? 'on' : ''}">Pe zile</button><button data-m="pending" class="${st.resMode === 'pending' ? 'on' : ''}">De confirmat${st.pendingCount ? ` (${st.pendingCount})` : ''}</button></div>
    ${st.resMode === 'day' ? `<div class="daynav">
      <button class="btn icon" id="prev" aria-label="Ziua anterioară">‹</button>
      <input type="date" id="day" value="${st.day}">
      <button class="btn icon" id="next" aria-label="Ziua următoare">›</button>
      ${st.day !== today ? '<button class="btn sm" id="today">Azi</button>' : ''}
    </div>
    <div class="sum"><span><b>${relDay(st.day)}</b></span><span><b>${active.length}</b> rezervări</span><span><b>${persons}</b> persoane</span></div>` : ''}
    <div id="list">${rows.length ? rows.map(resCard).join('') : `<div class="empty">${st.resMode === 'pending' ? 'Nicio cerere în așteptare. 👍' : 'Nicio rezervare în această zi.'}</div>`}</div>
    <button class="btn p" id="add" style="width:100%;margin-top:6px">+ Adaugă rezervare (telefon)</button>`
  $$('.seg button', v).forEach((b) => b.onclick = () => { st.resMode = b.dataset.m; renderRoute() })
  const go = (d) => { st.day = d; history.replaceState(null, '', `#rezervari/${d}`); renderRoute() }
  $('#prev', v) && ($('#prev', v).onclick = () => go(addDays(st.day, -1)))
  $('#next', v) && ($('#next', v).onclick = () => go(addDays(st.day, 1)))
  $('#today', v) && ($('#today', v).onclick = () => go(today))
  $('#day', v) && ($('#day', v).onchange = (e) => e.target.value && go(e.target.value))
  $('#add', v).onclick = () => editReservation(null)
  $$('[data-act]', v).forEach((b) => b.onclick = () => resAction(rows.find((r) => r.id === b.dataset.id), b.dataset.act))
  setTimeout(() => st.newIds.clear(), 8000)
}

function resCard(r) {
  const phoneIntl = r.phone.replace(/^0/, '+40').replace(/[^\d+]/g, '')
  const showDay = st.resMode === 'pending'
  return `<div class="card res st-${r.status}${st.newIds.has(r.id) ? ' new' : ''}">
    <div class="t">${hhmm(r.time)}${showDay ? `<small>${esc(relDay(r.day))}</small>` : ''}</div>
    <div>
      <div class="row"><span class="nm grow">${esc(r.name)}</span><span class="pill ${r.status}">${STATUS[r.status]}</span></div>
      <div><b>${r.persons} pers.</b>${r.zone && r.zone !== 'Oriunde' ? ` · ${esc(r.zone)}` : ''} · <a href="tel:${esc(phoneIntl)}">${esc(r.phone)}</a>${r.email ? ` · <span class="small mut">${esc(r.email)}</span>` : ' · <span class="noemail">fără email</span>'}</div>
      ${r.note ? `<div class="small" style="margin-top:3px">📝 ${esc(r.note)}</div>` : ''}
      ${r.reply ? `<div class="small mut" style="margin-top:3px">↩ ${esc(r.reply)}</div>` : ''}
      <div class="small mut" style="margin-top:3px">${r.source === 'site' ? 'De pe site' : 'Adăugată manual'} · ${new Date(r.created_at).toLocaleString('ro-RO', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}${r.status !== 'pending' && r.email ? (r.email_sent ? ' · email trimis ✓' : ' · email netrimis') : ''}</div>
    </div>
    <div class="acts">
      ${r.status === 'pending' ? `<button class="btn ok sm" data-act="confirmed" data-id="${r.id}">✓ Confirmă</button><button class="btn bad sm" data-act="refused" data-id="${r.id}">✕ Refuză</button>` : ''}
      ${r.status === 'confirmed' ? `<button class="btn bad sm" data-act="cancelled" data-id="${r.id}">Anulează</button>` : ''}
      ${r.status === 'refused' || r.status === 'cancelled' ? `<button class="btn sm" data-act="pending" data-id="${r.id}">Redeschide</button>` : ''}
      <a class="btn sm ghost" href="tel:${esc(phoneIntl)}">Sună</a>
      ${r.status !== 'pending' ? `<button class="btn sm ghost" data-act="msg" data-id="${r.id}">WhatsApp / SMS</button>` : ''}
      <button class="btn sm ghost" data-act="edit" data-id="${r.id}">Modifică</button>
    </div></div>`
}

// Texte implicite pentru mesajele către client (proprietarul le poate schimba din Program).
const TPL_DEFAULT = {
  confirmed: 'Bună, {nume}! Rezervarea ta la Irish Pub Arad este confirmată: {data}, ora {ora}, {persoane} pers. Te așteptăm!',
  refused: 'Bună, {nume}! Ne pare rău, nu mai avem loc pentru {data}, ora {ora}, {persoane} pers. la Irish Pub Arad.',
  cancelled: 'Bună, {nume}! Rezervarea ta la Irish Pub Arad ({data}, ora {ora}, {persoane} pers.) a fost anulată.',
  quick_confirmed: ['Masa vă așteaptă pe terasă.', 'Vă rugăm să ajungeți la timp; masa se păstrează 15 minute.'],
  quick_refused: ['Suntem complet rezervați la ora aceasta.', 'Vă putem primi o oră mai târziu, sunați-ne.', 'Avem un eveniment privat în seara aceea.'],
}
async function loadTpl() {
  const { data } = await sb.from('settings').select('*').eq('id', 1).single()
  const t = data?.templates || {}
  const out = { ...TPL_DEFAULT }
  for (const k of Object.keys(TPL_DEFAULT)) {
    if (Array.isArray(TPL_DEFAULT[k]) ? Array.isArray(t[k]) : typeof t[k] === 'string' && t[k].trim()) out[k] = t[k]
  }
  return out
}
function messageText(r, status, reply, tpl) {
  const vars = { nume: r.name, data: fmtDay(r.day), ora: hhmm(r.time), persoane: r.persons, telefon: C.phone }
  const base = (tpl[status] || tpl.refused).replace(/\{(\w+)\}/g, (m, k) => (k in vars ? vars[k] : m))
  return base + (reply ? ' ' + reply : '') + (base.includes(C.phone) ? '' : ` Tel: ${C.phone}`)
}

async function resAction(r, act) {
  if (act === 'edit') return editReservation(r)
  if (act === 'msg') return offerMessage(r, r.status, r.reply)
  if (act === 'pending') {
    await api('/api/decide', { id: r.id, status: 'pending', notify: false }); toast('Rezervarea e din nou în așteptare.'); return renderRoute()
  }
  const titles = { confirmed: 'Confirmă rezervarea', refused: 'Refuză rezervarea', cancelled: 'Anulează rezervarea' }
  const tpl = await loadTpl()
  const quick = act === 'confirmed' ? tpl.quick_confirmed : tpl.quick_refused
  const res = await dialog(`
    <h3>${titles[act]}</h3>
    <div class="small"><b>${esc(r.name)}</b> · ${esc(relDay(r.day))} ${hhmm(r.time)} · ${r.persons} pers.</div>
    <label class="f">Mesaj pentru client (opțional)<textarea name="reply" placeholder="${act === 'confirmed' ? 'Ex: Masa vă așteaptă pe terasă.' : 'Ex: Suntem plini la 20:00, dar avem loc la 21:30.'}"></textarea></label>
    <div class="quick">${quick.map((q) => `<button type="button" data-q="${esc(q)}">${esc(q)}</button>`).join('')}</div>
    <div class="small mut">${r.email ? `Clientul primește email la ${esc(r.email)}.` : '<b>Clientul nu a lăsat email.</b> După ce apeși butonul, apare mesajul gata scris pentru WhatsApp sau SMS — îl poți modifica, apoi îl trimiți de pe telefon (sau îl suni).'}</div>
    <div class="acts"><button class="btn" value="cancel">Înapoi</button><button class="btn ${act === 'confirmed' ? 'ok' : 'bad'}" value="go">${act === 'confirmed' ? '✓ Confirmă' : act === 'refused' ? '✕ Refuză' : 'Anulează rezervarea'}</button></div>`,
  async (fd) => api('/api/decide', { id: r.id, status: act, reply: fd.get('reply') }))
  // (butoanele rapide sunt legate după deschidere)
  if (!res) return renderRoute()
  if (res.emailError) toast(res.emailError, true)
  else toast(res.emailed ? 'Salvat. Clientul a primit email.' : 'Salvat.')
  if (!r.email) await offerMessage(r, act, res.reservation?.reply || '', tpl)
  renderRoute()
}
// legăm butoanele de mesaje rapide din dialog
document.addEventListener('click', (e) => {
  const q = e.target.closest('#dlg [data-q]'); if (!q) return
  const ta = $('#dlg textarea[name=reply]'); ta.value = (ta.value ? ta.value + ' ' : '') + q.dataset.q
})

async function offerMessage(r, status, reply, tpl) {
  const text = messageText(r, status, reply, tpl || await loadTpl())
  const intl = r.phone.replace(/^0/, '40').replace(/^\+/, '').replace(/\D/g, '')
  const links = (t) => ({ wa: `https://wa.me/${intl}?text=${encodeURIComponent(t)}`, sms: `sms:${r.phone}?&body=${encodeURIComponent(t)}` })
  const l = links(text)
  const p = dialog(`<h3>Anunță clientul${r.email ? '' : ' (nu are email)'}</h3><p class="small mut">Poți modifica mesajul înainte de trimitere; apoi apeși WhatsApp sau SMS.</p>
    <label class="f">Mesaj<textarea name="msg" rows="6" style="min-height:130px">${esc(text)}</textarea></label>
    <div class="acts" style="justify-content:stretch">
      <a class="btn ok grow" id="m-wa" href="${esc(l.wa)}" target="_blank" rel="noopener">WhatsApp</a>
      <a class="btn p grow" id="m-sms" href="${esc(l.sms)}">SMS</a>
      <button class="btn grow" value="cancel">Gata</button></div>`)
  const ta = $('#dlg textarea[name=msg]')
  ta.addEventListener('input', () => { const x = links(ta.value); $('#m-wa').href = x.wa; $('#m-sms').href = x.sms })
  return p
}

async function editReservation(r) {
  const s = must(await sb.from('settings').select('*').eq('id', 1).single())
  const isNew = !r
  r = r || { day: st.day, time: '19:00', persons: 2, zone: 'Oriunde', name: '', phone: '', email: '', note: '', status: 'confirmed' }
  const out = await dialog(`
    <h3>${isNew ? 'Rezervare nouă (telefon / la bar)' : 'Modifică rezervarea'}</h3>
    <div class="grid3">
      <label class="f">Data<input name="day" type="date" value="${r.day}" required></label>
      <label class="f">Ora<input name="time" type="time" step="${s.slot_minutes * 60}" value="${hhmm(r.time)}" required></label>
      <label class="f">Persoane<input name="persons" type="number" min="1" max="100" value="${r.persons}" required></label>
    </div>
    <label class="f">Nume<input name="name" value="${esc(r.name)}" required></label>
    <div class="grid2"><label class="f">Telefon<input name="phone" type="tel" value="${esc(r.phone)}" required></label>
    <label class="f">Zona<select name="zone">${['Oriunde', 'Înăuntru', 'Terasă'].map((z) => `<option${z === r.zone ? ' selected' : ''}>${z}</option>`).join('')}</select></label></div>
    <label class="f">Email (opțional)<input name="email" type="email" value="${esc(r.email || '')}"></label>
    <label class="f">Mențiuni<textarea name="note">${esc(r.note)}</textarea></label>
    <div class="acts">${!isNew && isOwner() ? '<button class="btn bad" value="delete" formnovalidate style="margin-right:auto">Șterge</button>' : ''}<button class="btn" value="cancel" formnovalidate>Înapoi</button><button class="btn p" value="save">Salvează</button></div>`,
  async (fd, v) => {
    if (v === 'delete') {
      if (!confirm('Ștergi definitiv rezervarea? (Pentru client folosește „Anulează”.)')) return false
      must(await sb.from('reservations').delete().eq('id', r.id)); return 'deleted'
    }
    const row = Object.fromEntries(['day', 'time', 'persons', 'name', 'phone', 'zone', 'email', 'note'].map((k) => [k, String(fd.get(k) ?? '').trim()]))
    row.persons = Number(row.persons); row.email = row.email || null
    if (isNew) must(await sb.from('reservations').insert({ ...row, status: 'confirmed', source: 'telefon', decided_by: st.session.user.id, decided_at: new Date().toISOString() }))
    else must(await sb.from('reservations').update(row).eq('id', r.id))
    return 'saved'
  })
  if (out) { toast(out === 'deleted' ? 'Rezervare ștearsă.' : 'Salvat.'); renderRoute() }
}

// ── MENIU ────────────────────────────────────────────────────────────────
async function loadMenu() {
  const [cats, items] = await Promise.all([
    sb.from('menu_categories').select('*').order('sort').order('id').then(must),
    sb.from('menu_items').select('*').order('sort').order('id').then(must),
  ])
  st.menu = { cats, items }
  return st.menu
}
const imgSrc = (i) => !i.image ? '' : i.image.includes('/') ? i.image : `/v1/img/${i.image}.jpg`

async function viewMenu(v) {
  const { cats, items } = await loadMenu()
  const today = todayLocal()
  v.innerHTML = `
    ${isOwner() ? '' : '<div class="banner info">Poți marca produsele „indisponibil azi”. Prețurile și produsele le modifică proprietarul.</div>'}
    ${cats.map((c) => {
      const its = items.filter((i) => i.category_id === c.id)
      return `<div class="card">
        <div class="cathead"><h3>${esc(c.name)}${c.active ? '' : ' <span class="pill">ascunsă</span>'}</h3>
        ${isOwner() ? `<button class="btn sm ghost" data-cat="${c.id}">Editează</button><button class="btn sm p" data-new="${c.id}">+ Produs</button>` : ''}</div>
        ${its.map((i) => {
          const off = i.unavailable_on === today
          return `<div class="item${off ? ' off' : ''}${i.active ? '' : ' hidden'}">
            ${imgSrc(i) ? `<span class="mph"><img src="${esc(imgSrc(i))}" alt="" loading="lazy" onload="this.parentNode.style.setProperty('--mbg','url(&quot;'+this.currentSrc+'&quot;)')"></span>` : '<div class="ph"></div>'}
            <div class="grow"><div class="nm">${esc(i.name)}</div><div class="small mut">${Number(i.price)} lei${i.grams ? ' · ' + esc(i.grams) : ''}${i.active ? '' : ' · scos din meniu'}${i.nutrition ? ' · valori nutr. ✓' : ''}</div></div>
            <label class="switch"><input type="checkbox" data-off="${i.id}"${off ? ' checked' : ''}>Indisponibil azi</label>
            ${isOwner() ? `<button class="btn sm ghost" data-edit="${i.id}" aria-label="Editează ${esc(i.name)}">✎</button>` : ''}
          </div>`
        }).join('') || '<div class="small mut">Niciun produs.</div>'}
      </div>`
    }).join('')}
    ${isOwner() ? '<button class="btn" id="newcat" style="width:100%">+ Categorie nouă</button>' : ''}`
  $$('[data-off]', v).forEach((cb) => cb.onchange = async () => {
    try {
      must(await sb.from('menu_items').update({ unavailable_on: cb.checked ? today : null }).eq('id', cb.dataset.off))
      cb.closest('.item').classList.toggle('off', cb.checked)
      toast(cb.checked ? 'Marcat indisponibil azi (revine automat mâine).' : 'Disponibil din nou.')
    } catch (e) { cb.checked = !cb.checked; toast(e.message, true) }
  })
  $$('[data-edit]', v).forEach((b) => b.onclick = () => editItem(items.find((i) => i.id == b.dataset.edit)))
  $$('[data-new]', v).forEach((b) => b.onclick = () => editItem(null, Number(b.dataset.new)))
  $$('[data-cat]', v).forEach((b) => b.onclick = () => editCat(cats.find((c) => c.id == b.dataset.cat)))
  $('#newcat', v) && ($('#newcat', v).onclick = () => editCat(null))
}

async function editCat(c) {
  const isNew = !c
  c = c || { name: '', sort: (st.menu.cats.at(-1)?.sort || 0) + 1, active: true }
  const out = await dialog(`<h3>${isNew ? 'Categorie nouă' : 'Editează categoria'}</h3>
    <label class="f">Nume<input name="name" value="${esc(c.name)}" required></label>
    <div class="grid2"><label class="f">Ordine (mic = primul)<input name="sort" type="number" value="${c.sort}"></label>
    <label class="switch" style="margin-top:22px"><input type="checkbox" name="active"${c.active ? ' checked' : ''}> Vizibilă pe site</label></div>
    <div class="acts">${isNew ? '' : '<button class="btn bad" value="delete" formnovalidate style="margin-right:auto">Șterge</button>'}<button class="btn" value="cancel" formnovalidate>Înapoi</button><button class="btn p" value="save">Salvează</button></div>`,
  async (fd, v) => {
    if (v === 'delete') {
      if (!confirm('Ștergi categoria și TOATE produsele din ea?')) return false
      must(await sb.from('menu_categories').delete().eq('id', c.id)); return true
    }
    const row = { name: fd.get('name').trim(), sort: Number(fd.get('sort')) || 0, active: !!fd.get('active') }
    must(isNew ? await sb.from('menu_categories').insert(row) : await sb.from('menu_categories').update(row).eq('id', c.id))
    return true
  })
  if (out) { toast('Salvat.'); renderRoute() }
}

async function editItem(i, catId) {
  const isNew = !i
  const { cats, items } = st.menu
  i = i || { category_id: catId, name: '', description: '', price: '', grams: '', allergens: [], nutrition: null, image: '', active: true, sort: (items.filter((x) => x.category_id === catId).at(-1)?.sort || 0) + 1 }
  const n = i.nutrition || {}
  const out = await dialog(`<h3>${isNew ? 'Produs nou' : 'Editează produsul'}</h3>
    <label class="f">Nume<input name="name" value="${esc(i.name)}" required></label>
    <label class="f">Descriere / ingrediente<textarea name="description">${esc(i.description)}</textarea></label>
    <div class="grid3">
      <label class="f">Preț (lei)<input name="price" type="number" step="0.5" min="0" value="${i.price}" required></label>
      <label class="f">Gramaj<input name="grams" value="${esc(i.grams)}" placeholder="450 g / 500 ml"></label>
      <label class="f">Categorie<select name="category_id">${cats.map((c) => `<option value="${c.id}"${c.id === i.category_id ? ' selected' : ''}>${esc(c.name)}</option>`).join('')}</select></label>
    </div>
    <div><div class="small mut" style="font-weight:600;margin-bottom:6px">Alergeni</div>
      <div class="chips">${Object.entries(AL).map(([k, l]) => `<label><input type="checkbox" name="al" value="${k}"${i.allergens?.includes(k) ? ' checked' : ''}>${l}</label>`).join('')}</div></div>
    <details${i.nutrition ? ' open' : ''}><summary class="small" style="font-weight:600;cursor:pointer">Valori nutriționale / 100 g (opțional)</summary>
      <div class="grid3" style="margin-top:8px">${NUT.map(([k, l]) => `<label class="f">${l}<input name="n_${k}" type="number" step="0.1" min="0" value="${n[k] ?? ''}"></label>`).join('')}</div></details>
    <div class="grid2" style="align-items:end">
      <label class="f">Poză<input name="file" type="file" accept="image/*"></label>
      <div class="row">${imgSrc(i) ? `<span class="mph" style="width:56px;height:56px"><img src="${esc(imgSrc(i))}" alt="" onload="this.parentNode.style.setProperty('--mbg','url(&quot;'+this.currentSrc+'&quot;)')"></span>` : ''}<span class="small mut">${i.image ? 'Poză existentă' : 'Fără poză'}</span></div>
    </div>
    <p class="small mut" style="margin:4px 0 0">Poza apare <b>întreagă</b> (nu se taie): ce nu umple chenarul pătrat se completează cu aceeași poză, estompată. Pe site se mărește la apăsare. Ideal minim 800 px. JPG sau PNG, oricât de mare (de pe iPhone, din Safari, pozele se convertesc automat): o micșorăm la 800 px înainte de încărcare.</p>
    <div class="grid2"><label class="f">Ordine în categorie<input name="sort" type="number" value="${i.sort}"></label>
      <label class="switch" style="margin-top:22px"><input type="checkbox" name="active"${i.active ? ' checked' : ''}> Apare în meniu</label></div>
    <div class="acts">${isNew ? '' : '<button class="btn bad" value="delete" formnovalidate style="margin-right:auto">Șterge</button>'}<button class="btn" value="cancel" formnovalidate>Înapoi</button><button class="btn p" value="save">Salvează</button></div>`,
  async (fd, v, form) => {
    if (v === 'delete') {
      if (!confirm(`Ștergi „${i.name}” din meniu? (Poți și doar să-l ascunzi.)`)) return false
      must(await sb.from('menu_items').delete().eq('id', i.id)); return true
    }
    const nut = {}
    NUT.forEach(([k]) => { const x = fd.get('n_' + k); if (x !== '' && x !== null) nut[k] = Number(x) })
    const row = {
      name: fd.get('name').trim(), description: fd.get('description').trim(), price: Number(fd.get('price')),
      grams: fd.get('grams').trim(), category_id: Number(fd.get('category_id')), allergens: fd.getAll('al'),
      nutrition: Object.keys(nut).length ? nut : null, sort: Number(fd.get('sort')) || 0, active: !!fd.get('active'),
    }
    const file = fd.get('file')
    if (file && file.size) {
      $('button[value=save]', form).textContent = 'Se încarcă poza…'
      const blob = await shrinkImage(file, 1200).catch(() => {
        $('button[value=save]', form).textContent = 'Salvează'
        throw new Error('Browserul nu poate citi poza (probabil HEIC). Alege o poză JPG sau PNG; de pe iPhone, din Safari, se convertește automat.')
      })
      const path = `items/${Date.now()}-${Math.random().toString(36).slice(2, 7)}.jpg`
      must(await sb.storage.from('menu').upload(path, blob, { contentType: 'image/jpeg', upsert: false }))
      row.image = sb.storage.from('menu').getPublicUrl(path).data.publicUrl
    }
    must(isNew ? await sb.from('menu_items').insert(row) : await sb.from('menu_items').update(row).eq('id', i.id))
    return true
  })
  if (out) { toast('Salvat. Apare pe site imediat.'); renderRoute() }
}

// micșorează poza în browser (max 1200 px, JPEG) ca să se încarce repede pe site
async function shrinkImage(file, max = 800) {
  const bmp = await createImageBitmap(file)
  const k = Math.min(1, max / Math.max(bmp.width, bmp.height))
  const c = document.createElement('canvas'); c.width = Math.round(bmp.width * k); c.height = Math.round(bmp.height * k)
  c.getContext('2d').drawImage(bmp, 0, 0, c.width, c.height)
  return new Promise((res) => c.toBlob(res, 'image/jpeg', 0.82))
}

// ── PROGRAM ──────────────────────────────────────────────────────────────
async function viewHours(v) {
  const [s, closed] = await Promise.all([
    sb.from('settings').select('*').eq('id', 1).single().then(must),
    sb.from('closed_days').select('*').gte('day', addDays(todayLocal(), -7)).order('day').then(must),
  ])
  const tpl = await loadTpl()
  const ro = !isOwner()
  const dis = ro ? ' disabled' : ''
  v.innerHTML = `
    ${ro ? '<div class="banner info">Doar proprietarul poate modifica programul.</div>' : ''}
    <h2>Program săptămânal</h2>
    <form class="card" id="hf">
      ${DAYS.map(([k, l]) => { const h = s.hours?.[k]; return `<div class="hours-row"><b>${l}</b>
        <input type="time" name="o${k}" value="${h?.open || '16:00'}"${dis}${h ? '' : ' style="opacity:.4"'}>
        <input type="time" name="c${k}" value="${h ? (h.close === '24:00' ? '00:00' : h.close) : '00:00'}"${dis}${h ? '' : ' style="opacity:.4"'}>
        <label class="switch"><input type="checkbox" name="x${k}"${h ? '' : ' checked'}${dis}>Închis</label></div>` }).join('')}
      <p class="small mut">Ora de închidere 00:00 sau după miezul nopții (ex. 02:00) e în regulă.</p>
      <h2>Rezervări online</h2>
      <label class="switch" style="font-size:15px;color:var(--ink)"><input type="checkbox" name="enabled"${s.reservations_enabled ? ' checked' : ''}${dis}> Primim rezervări de pe site</label>
      <div class="grid2" style="margin-top:10px">
        <label class="f">Interval între ore (min)<select name="slot"${dis}>${[15, 30, 60].map((x) => `<option${x === s.slot_minutes ? ' selected' : ''}>${x}</option>`).join('')}</select></label>
        <label class="f">Ultima rezervare înainte de închidere (min)<input type="number" name="last" min="0" step="15" value="${s.last_booking_minutes}"${dis}></label>
        <label class="f">Cu cât timp înainte (min)<input type="number" name="notice" min="0" step="15" value="${s.min_notice_minutes}"${dis}></label>
        <label class="f">Maxim persoane online<input type="number" name="maxp" min="1" max="100" value="${s.max_persons}"${dis}></label>
        <label class="f">Cu câte zile înainte<input type="number" name="days" min="1" max="365" value="${s.max_days_ahead}"${dis}></label>
      </div>
      <label class="f" style="margin-top:10px">Anunț pe site (opțional)<input name="msg" value="${esc(s.notice)}" placeholder="Ex: Pe 24 decembrie închidem la 20:00"${dis}></label>
      ${ro ? '' : '<button class="btn p" style="width:100%;margin-top:12px">Salvează programul</button>'}
    </form>
    <h2>Zile închise / sărbători</h2>
    <div class="card" id="closedcard">
      ${closed.map((c) => `<div class="row" style="padding:6px 0;border-bottom:1px solid var(--line)"><b class="grow">${esc(fmtDay(c.day))}</b><span class="mut small">${esc(c.reason)}</span>${ro ? '' : `<button class="btn sm bad" data-del="${c.day}">Șterge</button>`}</div>`).join('') || '<div class="small mut">Nicio zi închisă programată.</div>'}
      ${ro ? '' : `<form id="cf" class="row" style="margin-top:10px"><input type="date" name="day" required min="${todayLocal()}" style="flex:1 1 140px"><input name="reason" placeholder="Motiv (ex: Crăciun)" style="flex:2 1 160px"><button class="btn p">Adaugă</button></form>`}
    </div>
    ${ro ? '' : `<h2>Mesaje către client (WhatsApp / SMS)</h2>
    <form class="card" id="tf">
      <p class="small mut" style="margin-top:0">Poți folosi: <b>{nume}</b>, <b>{data}</b>, <b>{ora}</b>, <b>{persoane}</b>, <b>{telefon}</b>. Mesajul de la ospătar se adaugă la final, apoi telefonul pubului.</p>
      <label class="f">La confirmare<textarea name="confirmed" rows="3">${esc(tpl.confirmed)}</textarea></label>
      <label class="f">La refuz<textarea name="refused" rows="3">${esc(tpl.refused)}</textarea></label>
      <label class="f">La anulare<textarea name="cancelled" rows="3">${esc(tpl.cancelled)}</textarea></label>
      <label class="f">Mesaje rapide la confirmare (câte unul pe rând)<textarea name="quick_confirmed" rows="3">${esc(tpl.quick_confirmed.join('\n'))}</textarea></label>
      <label class="f">Mesaje rapide la refuz / anulare (câte unul pe rând)<textarea name="quick_refused" rows="4">${esc(tpl.quick_refused.join('\n'))}</textarea></label>
      <div class="row" style="margin-top:12px"><button class="btn" type="button" id="tpl-reset">Textele inițiale</button><button class="btn p grow">Salvează mesajele</button></div>
    </form>`}`
  if (ro) return
  $$('#hf input[type=checkbox][name^=x]', v).forEach((cb) => cb.onchange = () => {
    const k = cb.name.slice(1); $$(`[name=o${k}],[name=c${k}]`, v).forEach((x) => { x.style.opacity = cb.checked ? '.4' : '1' })
  })
  $('#hf', v).onsubmit = async (e) => {
    e.preventDefault()
    const fd = new FormData(e.target), hours = {}
    for (const [k] of DAYS) {
      if (fd.get('x' + k)) { hours[k] = null; continue }
      const o = fd.get('o' + k), c = fd.get('c' + k)
      hours[k] = { open: o, close: c === '00:00' ? '24:00' : c }
    }
    try {
      must(await sb.from('settings').update({
        hours, reservations_enabled: !!fd.get('enabled'), slot_minutes: Number(fd.get('slot')), last_booking_minutes: Number(fd.get('last')),
        min_notice_minutes: Number(fd.get('notice')), max_persons: Number(fd.get('maxp')), max_days_ahead: Number(fd.get('days')),
        notice: fd.get('msg').trim(), updated_at: new Date().toISOString(),
      }).eq('id', 1))
      toast('Program salvat. Site-ul e actualizat.')
    } catch (err) { toast(err.message, true) }
  }
  $('#cf', v).onsubmit = async (e) => {
    e.preventDefault()
    const fd = new FormData(e.target)
    try { must(await sb.from('closed_days').upsert({ day: fd.get('day'), reason: fd.get('reason').trim() })); toast('Zi închisă adăugată.'); renderRoute() } catch (err) { toast(err.message, true) }
  }
  $$('[data-del]', v).forEach((b) => b.onclick = async () => { must(await sb.from('closed_days').delete().eq('day', b.dataset.del)); renderRoute() })
  const saveTpl = async (templates, msg) => {
    try { must(await sb.from('settings').update({ templates, updated_at: new Date().toISOString() }).eq('id', 1)); toast(msg); renderRoute() } catch (err) { toast(err.message, true) }
  }
  $('#tf', v).onsubmit = async (e) => {
    e.preventDefault()
    const fd = new FormData(e.target), lines = (k) => fd.get(k).split('\n').map((x) => x.trim()).filter(Boolean)
    await saveTpl({ confirmed: fd.get('confirmed').trim(), refused: fd.get('refused').trim(), cancelled: fd.get('cancelled').trim(),
      quick_confirmed: lines('quick_confirmed'), quick_refused: lines('quick_refused') }, 'Mesaje salvate.')
  }
  $('#tpl-reset', v).onclick = async () => { if (confirm('Revii la textele inițiale?')) await saveTpl({}, 'Am revenit la textele inițiale.') }
}

// ── EVENIMENTE ───────────────────────────────────────────────────────────
// Pe site apar doar evenimentele active care nu au trecut (ziua de sfârșit, sau de început dacă e de o zi, ≥ azi).
const evEnd = (e) => e.ends_on || e.starts_on
function evWhen(e) {
  const d = (x, o) => fmtDay(x, o)
  const when = !e.ends_on || e.ends_on === e.starts_on ? d(e.starts_on) : `${d(e.starts_on, { day: 'numeric', month: 'short' })} – ${d(e.ends_on, { day: 'numeric', month: 'short' })}`
  return when + (e.time_text ? ` · ${e.time_text}` : '')
}
async function viewEvents(v) {
  const rows = must(await sb.from('events').select('*').order('starts_on').order('id'))
  const today = todayLocal()
  const up = rows.filter((e) => evEnd(e) >= today), past = rows.filter((e) => evEnd(e) < today).reverse()
  const card = (e) => `<div class="item${e.active ? '' : ' hidden'}">
      ${e.image ? `<img src="${esc(e.image)}" alt="" loading="lazy">` : '<div class="ph"></div>'}
      <div class="grow"><div class="nm">${esc(e.title)}</div><div class="small mut">${esc(evWhen(e))}${e.tag ? ' · ' + esc(e.tag) : ''}${e.active ? '' : ' · ascuns'}</div></div>
      <button class="btn sm ghost" data-ev="${e.id}" aria-label="Editează ${esc(e.title)}">✎</button></div>`
  v.innerHTML = `
    <h2>Evenimente</h2>
    <div class="card">${up.map(card).join('') || '<div class="small mut">Niciun eveniment anunțat. Pe site apare „Momentan nu avem evenimente anunțate”.</div>'}</div>
    <button class="btn p" id="addev" style="width:100%">+ Eveniment nou</button>
    <p class="small mut">Concerte, meciuri, sărbători, oferte de sezon. Apar pe site imediat, în ordinea datei, și dispar singure după ce trec.</p>
    ${past.length ? `<details><summary class="small" style="font-weight:600;cursor:pointer">Trecute (${past.length}) — poți copia unul ca să-l refolosești</summary><div class="card" style="margin-top:8px">${past.map(card).join('')}</div></details>` : ''}`
  $('#addev', v).onclick = () => editEvent(null)
  $$('[data-ev]', v).forEach((b) => b.onclick = () => editEvent(rows.find((e) => e.id == b.dataset.ev)))
}

// arată „Până la” doar când evenimentul ține mai multe zile
document.addEventListener('change', (ev) => {
  if (!ev.target.matches('#dlg [name=multi]')) return
  const w = $('#endwrap'), end = $('#dlg [name=ends_on]'), start = $('#dlg [name=starts_on]')
  w.hidden = !ev.target.checked
  if (ev.target.checked && !end.value) end.value = start.value
})
async function editEvent(e, copyFrom) {
  const isNew = !e
  e = e || copyFrom || { title: '', starts_on: todayLocal(), ends_on: null, time_text: '', tag: '', description: '', image: null, active: true }
  const multi = !!(e.ends_on && e.ends_on !== e.starts_on)
  const out = await dialog(`<h3>${isNew ? (copyFrom ? 'Eveniment nou (copie) — alege data' : 'Eveniment nou') : 'Editează evenimentul'}</h3>
    <label class="f">Titlu<input name="title" value="${esc(e.title)}" required placeholder="Ex: Seară irish folk cu muzică live"></label>
    <div class="grid2">
      <label class="f">Data<input name="starts_on" type="date" value="${e.starts_on}" required></label>
      <label class="f">Ora (opțional)<input name="time_text" value="${esc(e.time_text)}" placeholder="ex. 20:00"></label>
    </div>
    <label class="switch" style="font-size:14px;color:var(--ink);white-space:normal"><input type="checkbox" name="multi"${multi ? ' checked' : ''}> Ține mai multe zile (ofertă de sezon, festival…)</label>
    <label class="f" id="endwrap"${multi ? '' : ' hidden'}>Până la (inclusiv)<input name="ends_on" type="date" value="${e.ends_on || ''}"></label>
    <label class="f">Etichetă (opțional)<input name="tag" value="${esc(e.tag)}" list="evtags" placeholder="Muzică, Sport, Sărbători…">
      <datalist id="evtags">${['Muzică', 'Sport', 'Petrecere', 'Sărbători', 'Ofertă', 'Atelier', 'Quiz'].map((t) => `<option value="${t}">`).join('')}</datalist></label>
    <label class="f">Descriere<textarea name="description" rows="4" placeholder="Ce se întâmplă, intrare liberă / bilet, rezervare recomandată…">${esc(e.description)}</textarea></label>
    <p class="small mut" style="margin:-4px 0 0">Poți pune <b>linkuri</b> în descriere (ex. pagina organizatorului): pe site apar cu previzualizare, ca în WhatsApp. Un link de <b>YouTube</b> devine video care se vede direct pe pagină. Pentru clipuri, urcă-le pe YouTube și pune linkul aici.</p>
    <div class="grid2" style="align-items:end">
      <label class="f">Poză / afiș (opțional)<input name="file" type="file" accept="image/*"></label>
      <div class="row">${e.image ? `<img src="${esc(e.image)}" style="width:56px;height:56px;border-radius:9px;object-fit:cover" alt=""><label class="switch"><input type="checkbox" name="noimg"> Scoate poza</label>` : '<span class="small mut">Fără poză</span>'}</div>
    </div>
    <p class="small mut" style="margin:4px 0 0">Poza (sau afișul) apare <b>întreagă</b>, într-un cadru de mărime fixă, fără să fie tăiată sau deformată; pe site, la apăsare, se mărește pe tot ecranul. JPG sau PNG de orice mărime: o micșorăm automat la 1600 px.</p>
    <label class="switch" style="font-size:14px;color:var(--ink)"><input type="checkbox" name="active"${e.active ? ' checked' : ''}> Apare pe site</label>
    <div class="acts">${isNew ? '' : '<button class="btn bad" value="delete" formnovalidate style="margin-right:auto">Șterge</button><button class="btn" value="copy" formnovalidate>Copiază</button>'}<button class="btn" value="cancel" formnovalidate>Înapoi</button><button class="btn p" value="save">Salvează</button></div>`,
  async (fd, v, form) => {
    if (v === 'delete') {
      if (!confirm(`Ștergi „${e.title}”? (Poți și doar să-l ascunzi.)`)) return false
      must(await sb.from('events').delete().eq('id', e.id)); return 'deleted'
    }
    if (v === 'copy') return { copy: { ...e, id: undefined, starts_on: todayLocal(), ends_on: null, active: true } }
    const row = {
      title: fd.get('title').trim(), starts_on: fd.get('starts_on'), time_text: fd.get('time_text').trim(), tag: fd.get('tag').trim(),
      description: fd.get('description').trim(), active: !!fd.get('active'),
      ends_on: fd.get('multi') && fd.get('ends_on') && fd.get('ends_on') !== fd.get('starts_on') ? fd.get('ends_on') : null,
    }
    if (row.ends_on && row.ends_on < row.starts_on) throw new Error('„Până la” trebuie să fie după data de început.')
    row.image = fd.get('noimg') ? null : (e.image || null) // la „Copiază” păstrăm și poza
    const file = fd.get('file')
    if (file && file.size) {
      $('button[value=save]', form).textContent = 'Se încarcă poza…'
      const blob = await shrinkImage(file, 1600).catch(() => {
        $('button[value=save]', form).textContent = 'Salvează'
        throw new Error('Browserul nu poate citi poza (probabil HEIC). Alege o poză JPG sau PNG.')
      })
      const path = `events/${Date.now()}-${Math.random().toString(36).slice(2, 7)}.jpg`
      must(await sb.storage.from('menu').upload(path, blob, { contentType: 'image/jpeg', upsert: false }))
      row.image = sb.storage.from('menu').getPublicUrl(path).data.publicUrl
    }
    must(isNew ? await sb.from('events').insert(row) : await sb.from('events').update(row).eq('id', e.id))
    return 'saved'
  })
  // „Copiază”: deschide un eveniment nou cu aceleași texte și poză, doar data trebuie aleasă
  if (out?.copy) return editEvent(null, out.copy)
  if (out) { toast(out === 'deleted' ? 'Eveniment șters.' : 'Salvat. Apare pe site imediat.'); renderRoute() }
}

// ── ECHIPĂ ───────────────────────────────────────────────────────────────
async function viewTeam(v) {
  const staff = must(await sb.from('staff').select('*').order('created_at'))
  v.innerHTML = `<h2>Echipa</h2>
    <div class="card">${staff.map((s) => `<div class="row" style="padding:8px 0;border-bottom:1px solid var(--line)">
      <div class="grow"><b>${esc(s.name || s.email)}</b><div class="small mut">${esc(s.email)}</div></div>
      <span class="pill ${s.role === 'owner' ? 'confirmed' : ''}">${s.role === 'owner' ? 'Proprietar' : 'Personal'}</span>
      ${s.user_id === st.me.user_id ? '<span class="small mut">(tu)</span>' : `<button class="btn sm ghost" data-u="${s.user_id}">Opțiuni</button>`}
    </div>`).join('')}</div>
    <button class="btn p" id="addst" style="width:100%">+ Adaugă membru</button>
    <p class="small mut"><b>Proprietar</b>: tot accesul (meniu, prețuri, program, echipă). <b>Personal</b>: rezervări și „indisponibil azi”.</p>`
  $('#addst', v).onclick = async () => {
    const ok = await dialog(`<h3>Membru nou</h3>
      <label class="f">Nume<input name="name" required></label>
      <label class="f">Email (cu el se loghează)<input name="email" type="email" required></label>
      <label class="f">Parolă inițială (minim 8 caractere, i-o spui tu)<input name="password" type="text" minlength="8" required autocomplete="off"></label>
      <label class="f">Rol<select name="role"><option value="staff">Personal (ospătar / barman)</option><option value="owner">Proprietar</option></select></label>
      <div class="acts"><button class="btn" value="cancel" formnovalidate>Înapoi</button><button class="btn p" value="go">Creează contul</button></div>`,
    async (fd) => api('/api/staff', { action: 'add', name: fd.get('name'), email: fd.get('email'), password: fd.get('password'), role: fd.get('role') }))
    if (ok) { toast('Cont creat. Spune-i emailul și parola.'); renderRoute() }
  }
  $$('[data-u]', v).forEach((b) => b.onclick = async () => {
    const s = staff.find((x) => x.user_id === b.dataset.u)
    const ok = await dialog(`<h3>${esc(s.name || s.email)}</h3>
      <label class="f">Rol<select name="role"><option value="staff"${s.role === 'staff' ? ' selected' : ''}>Personal</option><option value="owner"${s.role === 'owner' ? ' selected' : ''}>Proprietar</option></select></label>
      <label class="f">Parolă nouă (lasă gol ca să nu schimbi)<input name="password" type="text" minlength="8" autocomplete="off"></label>
      <div class="acts"><button class="btn bad" value="remove" style="margin-right:auto">Șterge contul</button><button class="btn" value="cancel">Înapoi</button><button class="btn p" value="save">Salvează</button></div>`,
    async (fd, v2) => {
      if (v2 === 'remove') { if (!confirm(`Ștergi contul lui ${s.name || s.email}?`)) return false; return api('/api/staff', { action: 'remove', user_id: s.user_id }) }
      if (fd.get('role') !== s.role) await api('/api/staff', { action: 'role', user_id: s.user_id, role: fd.get('role') })
      if (fd.get('password')) await api('/api/staff', { action: 'password', user_id: s.user_id, password: fd.get('password') })
      return true
    })
    if (ok) { toast('Salvat.'); renderRoute() }
  })
}

// ── CONT & NOTIFICĂRI ───────────────────────────────────────────────────
const isIOS = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)
const standalone = matchMedia('(display-mode: standalone)').matches || navigator.standalone

async function pushState() {
  if (!('serviceWorker' in navigator) || !('PushManager' in window) || !('Notification' in window)) return 'unsupported'
  if (Notification.permission === 'denied') return 'denied'
  const reg = await navigator.serviceWorker.ready
  const sub = await reg.pushManager.getSubscription()
  return sub ? 'on' : 'off'
}
async function enablePush() {
  const perm = await Notification.requestPermission()
  if (perm !== 'granted') throw new Error('Notificările au fost blocate. Activează-le din setările browserului.')
  const { publicKey } = await api('/api/push')
  const reg = await navigator.serviceWorker.ready
  const old = await reg.pushManager.getSubscription()
  if (old) await old.unsubscribe()
  const raw = atob(publicKey.replace(/-/g, '+').replace(/_/g, '/') + '='.repeat((4 - publicKey.length % 4) % 4))
  const sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: Uint8Array.from(raw, (c) => c.charCodeAt(0)) })
  const j = sub.toJSON()
  must(await sb.from('push_subscriptions').upsert({ endpoint: j.endpoint, p256dh: j.keys.p256dh, auth: j.keys.auth, user_id: st.session.user.id }, { onConflict: 'endpoint' }))
}
async function disablePush() {
  const reg = await navigator.serviceWorker.ready
  const sub = await reg.pushManager.getSubscription()
  if (sub) { await sb.from('push_subscriptions').delete().eq('endpoint', sub.endpoint); await sub.unsubscribe() }
}

async function viewAccount(v) {
  const ps = await pushState()
  let health = null
  try { health = await api('/api/health') } catch {}
  v.innerHTML = `
    <h2>Notificări pe acest dispozitiv</h2>
    <div class="card">
      ${isIOS && !standalone ? `<div class="banner"><b>Pe iPhone/iPad</b>, notificările merg doar din aplicația instalată: în Safari apasă <b>Partajează</b> (pătratul cu săgeată) → <b>Adaugă pe ecranul principal</b>, apoi deschide „Pub Admin” de pe ecran și revino aici.</div>` : ''}
      ${ps === 'unsupported' ? '<p>Browserul acesta nu suportă notificări push.</p>' : ''}
      ${ps === 'denied' ? '<p>Notificările sunt <b>blocate</b> pentru acest site. Deblochează-le din setările browserului / telefonului.</p>' : ''}
      ${ps === 'off' ? '<p>Primești o notificare la fiecare rezervare nouă, chiar dacă aplicația e închisă.</p><button class="btn p" id="pon" style="width:100%">🔔 Activează notificările</button>' : ''}
      ${ps === 'on' ? '<p>✓ Notificările sunt <b>active</b> pe acest dispozitiv.</p><div class="row"><button class="btn gold grow" id="ptest">Trimite o notificare de test</button><button class="btn ghost" id="poff">Dezactivează</button></div>' : ''}
    </div>
    ${!standalone ? `<h2>Instalează aplicația</h2><div class="card small">
      <p><b>Android (Chrome):</b> meniul ⋮ → <b>Instalează aplicația</b> / <b>Adaugă pe ecranul de pornire</b>.</p>
      <p><b>iPhone (Safari):</b> Partajează → <b>Adaugă pe ecranul principal</b>.</p>
      <p style="margin:0"><b>Windows / Mac (Chrome, Edge):</b> iconița de instalare din bara de adrese.</p></div>` : ''}
    <h2>Contul meu</h2>
    <div class="card">
      <div><b>${esc(st.me.name || '')}</b> ${esc(st.me.email)} · ${isOwner() ? 'Proprietar' : 'Personal'}</div>
      <div class="row" style="margin-top:10px"><button class="btn grow" id="chpw">Schimbă parola</button><button class="btn bad grow" id="lo">Ieși din cont</button></div>
    </div>
    ${isOwner() && health ? `<h2>Stare server</h2><div class="card small">
      Bază de date: ${health.db ? '✓' : '✕'} · Cheie server: ${health.secretKey ? '✓' : '✕ lipsește'} · Email clienți: ${health.mail ? '✓' : '✕ neconfigurat'}</div>` : ''}
    <p class="small mut" style="text-align:center">Irish Pub Admin · <a href="/" target="_blank">vezi site-ul</a></p>`
  const wrap = (fn, okMsg) => async (e) => { e.target.disabled = true; try { await fn(); if (okMsg) toast(okMsg); renderRoute() } catch (err) { toast(err.message, true); e.target.disabled = false } }
  $('#pon', v) && ($('#pon', v).onclick = wrap(enablePush, 'Notificări activate.'))
  $('#poff', v) && ($('#poff', v).onclick = wrap(disablePush, 'Notificări dezactivate.'))
  $('#ptest', v) && ($('#ptest', v).onclick = async (e) => {
    e.target.disabled = true
    try { const r = await api('/api/push', {}); toast(r.sent ? 'Trimisă! Ar trebui să apară în câteva secunde.' : 'Nu s-a putut trimite. Dezactivează și activează din nou.', !r.sent) } catch (err) { toast(err.message, true) }
    e.target.disabled = false
  })
  $('#lo', v).onclick = async () => { await disablePush().catch(() => {}); await sb.auth.signOut() }
  $('#chpw', v).onclick = async () => {
    const ok = await dialog(`<h3>Parolă nouă</h3><label class="f">Parola nouă (minim 8 caractere)<input name="p" type="password" minlength="8" required autocomplete="new-password"></label>
      <div class="acts"><button class="btn" value="cancel" formnovalidate>Înapoi</button><button class="btn p" value="go">Salvează</button></div>`,
    async (fd) => { const { error } = await sb.auth.updateUser({ password: fd.get('p') }); if (error) throw error; return true })
    if (ok) toast('Parola a fost schimbată.')
  }
}

boot()
