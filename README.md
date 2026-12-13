# Irish Pub Arad

> Idei și pași de viitor (încă neimplementate): vezi [TODO.md](TODO.md).

Site public + aplicația de administrare, pe Cloudflare Pages (irishpubarad.pages.dev) + Supabase (proiect `irish-pub-arad`, Frankfurt).

## Structură
- `sketches/` – ce se publică (build output pe Cloudflare Pages)
  - `v1/` – site-ul public (designul ales: verde/auriu, urmează modul luminos/întunecat al telefonului); încarcă `assets/pub.js` (meniu, program, formular de rezervare live). Rădăcina `/` redirecționează aici, iar `/v2/` (variantă scoasă) duce tot aici prin `_redirects`.
  - `admin/` – PWA „Irish Pub Admin” (instalabilă, start_url `/admin/`): rezervări, meniu, program, evenimente, echipă, notificări push
  - `assets/config.js` – URL-ul Supabase + cheia publică (sigure în browser)
- `functions/api/` – funcții Cloudflare Pages (server):
  - `reserve` – cerere de rezervare (validează programul, anti-spam, push către personal, email „am primit”)
  - `decide` – confirmă / refuză / anulează + email către client
  - `staff` – proprietarul adaugă / șterge personal
  - `push` – cheia VAPID publică și notificare de test
  - `health` – stare server + keep-alive
- `lib/` – cod comun pentru funcții (Web Push portat din Scanner, SMTP Gmail, program)
- `supabase/schema.sql`, `supabase/seed.sql` – baza de date (tabele, RLS, meniul inițial)
- `.github/workflows/keepalive.yml` – ping de 2 ori pe săptămână ca Supabase să nu se oprească

## Variabile secrete (Cloudflare → Workers & Pages → irishpubarad → Settings → Variables and Secrets, Production și Preview)
| Nume | Ce e |
|---|---|
| `SUPABASE_SECRET_KEY` | Supabase → Project Settings → API Keys → Secret key |
| `SMTP_USER` | irishpubaradsite@gmail.com |
| `SMTP_PASS` | parolă de aplicație Google (Cont Google → Securitate → Parole pentru aplicații) |

Cheile VAPID pentru push se generează singure la prima folosire și stau în tabela `app_secrets`.

## Roluri
- **owner** (proprietar): tot (meniu, prețuri, program, zile închise, evenimente, echipă)
- **staff** (personal): rezervări + „indisponibil azi” la produse

Primul proprietar: Supabase → Authentication → Add user, apoi în SQL Editor:
`insert into staff (user_id, email, name, role) select id, email, 'Nume', 'owner' from auth.users where email = '...';`
