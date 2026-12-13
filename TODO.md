# TODO / idei — Irish Pub Arad

Lista cu ce **putem** face pe viitor. Nimic de aici nu e în lucru și nu se implementează până nu decidem explicit.
Fiecare idee are: ce face, ce trebuie, întrebări pentru bar și un efort estimativ (mic ≈ o zi, mediu ≈ câteva zile, mare ≈ o săptămână sau mai mult).

---

## 0. Înainte de lansare (obligatoriu)

- [x] **Designul**: ales v1 (verde/auriu) cu cardurile, butonul din antet și programul pe mobil preluate din v3. v2, v3 și comutatorul ☀/☾ au fost scoase (13 dec 2026).
- [ ] **Valori nutriționale**: toate produsele au acum valori **estimative** (rețete și gramaje presupuse, vezi `data/nutritie/`), afișate pe site ca „estimative”. Când barul trimite rețetele/gramajele reale: actualizează `data/nutritie/retete.json`, rulează `node tools/nutritie/calc.mjs` și apoi `supabase/nutritie-estimari.sql` în SQL Editor.
- [ ] **Prețuri, gramaje și alergeni reali** pentru tot meniul. Multe prețuri din schiță sunt inventate; meniul tipărit le are pe cele reale.
- [ ] **Câmpurile galbene** din `/termeni` (firmă, CUI, Reg. Com., sediu, email, cât se păstrează masa).
- [ ] **Domeniu .ro** pe numele clientului, legat la Cloudflare Pages. Apoi: înlocuiește `irishpubarad.pages.dev` cu domeniul nou în `sketches/index.html`, `v1/index.html` (canonical, og:url, og:image, datele JSON-LD pentru Google) și scoate `<meta name="robots" content="noindex">` din v1, ca site-ul să apară în Google. Verifică programul din JSON-LD (acum zilnic 16:00–00:00).
- [ ] **Google Business Profile**: linkul „Website” să ducă la site, nu la Just Eat.
- [ ] **Redenumește organizația Supabase** (numele s-a stricat la creare).
- [ ] **Backup săptămânal** al meniului și setărilor (export automat, de ex. GitHub Action). Rezervările doar cu păstrare limitată: copiile mai vechi de 3 luni se șterg, ca să respectăm termenul promis în `/termeni`.
- [ ] **Emailuri de confirmare în Gmail**: `/termeni` promite ștergerea lor la cel târziu 3 luni după rezervare. Administratorul pubului le șterge periodic (sau facem un filtru/script Gmail care le mută la coș).
- [ ] **Nota „Schiță”** de sus din `/termeni` se scoate odată cu completarea câmpurilor galbene.
- [ ] **Oferta de preț** către client (document).
- [ ] Poze proprii de la bar (fără poze de pe Google Maps).
- [ ] **Logo original de la bar**: logo-ul de pe site (antet, subsol, favicon, iconițe admin, imaginea de share) e redesenat de noi după poza de profil de pe Instagram (harpă + „Irish Pub” + „food ☘ drink”). Cerem barului fișierul original (vectorial sau PNG mare), apoi înlocuim: simbolurile `#logo`/`#logo-f` din `v1/index.html` și antetul din `termeni/index.html`, `assets/img/logo.svg`, `assets/img/harp-mark.svg`, `favicon.svg`/`.ico`, `apple-touch-icon.png`, `admin/icons/*`.
- [ ] Predarea conturilor (Gmail, Cloudflare, Supabase, GitHub) către administratorul pubului; după schimbarea parolei Gmail se regenerează parola de aplicație SMTP.

---

## 1. Comandă de la masă prin QR

**Ce face:** clientul scanează QR-ul de pe masă → vede meniul cu buton „Comandă” → personalul primește push „Masa 7 a comandat: 2× Guinness, 1× Pub Burger” → confirmă cu timp estimat → clientul vede pe telefon „Comanda e confirmată, ~15 min”.

**Ce trebuie:**
- tabele noi: mese (cu cod), comenzi, produse din comandă;
- pagina publică de comandă (pornind de la meniul existent) + ecran „comenzi” în admin;
- push către personal (există deja) și starea comenzii live pentru client;
- protecție anti-abuz: cod de masă care se schimbă, sau ospătarul „deschide” masa din admin înainte să se poată comanda.

**Întrebări pentru bar:** vor să primească comenzi de la masă sau preferă ospătarul? Cine confirmă (bar, bucătărie)? Plata rămâne la ospătar? Câte mese sunt înăuntru și pe terasă?

**Efort:** mediu–mare.

---

## 2. POS în admin (tabletă la bar)

**Ce face:** harta meselor, comenzi pe masă, bonuri de bar/bucătărie, nota de plată (inclusiv împărțită), închiderea mesei, rapoarte de vânzări.

**Ce trebuie:**
- tot ce e la punctul 1, plus ecrane pentru ospătari și bucătărie;
- **bonul fiscal** trebuie emis obligatoriu prin casa de marcat autorizată (AMEF) a barului: integrare cu protocolul imprimantei fiscale (de ex. Datecs), printr-un mic program-punte instalat local; testare obligatorie pe aparatul real;
- plata cu cardul rămâne pe terminalul băncii.

**Întrebări pentru bar:** ce casă de marcat / POS folosesc acum (marcă, model)? Au deja un program de gestiune? Vor să-l înlocuiască sau doar să completeze?

**Efort:** mare. Prima discuție: ce sistem au deja.

---

## 3. Faza 2 (agreată inițial)

- **Harta meselor pentru rezervări**: alegi masa la confirmare, vezi gradul de ocupare pe ore. Efort: mediu.
- **Statistici**: rezervări pe zi/oră, rată de refuz, produse „indisponibile” des. Efort: mic–mediu.
- **Newsletter**: clienții care acceptă primesc evenimente/oferte pe email (cu dezabonare, GDPR). Efort: mediu.
- **Aplicație instalabilă pentru clienți (PWA)**: acum doar /admin e instalabil; site-ul public rămâne un site rapid (SEO, rezervare din două atingeri, se poate pune pe ecranul principal din browser). Merită abia când are un motiv: notificări push pentru evenimente (cu acord) și/sau card de fidelitate. Se poate refolosi push-ul din admin. Efort: mediu.

---

## Cum folosim lista

Când pornim o sesiune nouă pe proiect, ne uităm aici. Ce se decide să se facă se mută într-o sarcină concretă și se bifează aici când e gata.
