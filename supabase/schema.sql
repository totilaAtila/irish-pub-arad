-- Irish Pub Arad — schema (faza 1)
-- Rulează o singură dată în Supabase → SQL Editor. Apoi rulează seed.sql (meniul inițial).
-- Fusul orar al pub-ului: Europe/Bucharest.

-- ── Echipa (cine are acces în /admin) ─────────────────────────────────────
create table if not exists public.staff (
  user_id    uuid primary key references auth.users(id) on delete cascade,
  email      text not null,
  name       text not null default '',
  role       text not null default 'staff' check (role in ('owner','staff')),
  created_at timestamptz not null default now()
);

create or replace function public.is_staff() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.staff where user_id = auth.uid())
$$;
create or replace function public.is_owner() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.staff where user_id = auth.uid() and role = 'owner')
$$;

-- ── Setări: program, rezervări ────────────────────────────────────────────
-- hours: cheie = zi a săptămânii (0 = duminică … 6 = sâmbătă), valoare {open, close} sau null = închis.
-- close "24:00" sau mai mic decât open = după miezul nopții.
create table if not exists public.settings (
  id                   int primary key default 1 check (id = 1),
  hours                jsonb not null default '{"0":{"open":"16:00","close":"24:00"},"1":{"open":"16:00","close":"24:00"},"2":{"open":"16:00","close":"24:00"},"3":{"open":"16:00","close":"24:00"},"4":{"open":"16:00","close":"24:00"},"5":{"open":"16:00","close":"24:00"},"6":{"open":"16:00","close":"24:00"}}',
  slot_minutes         int  not null default 30,
  last_booking_minutes int  not null default 60,   -- ultima rezervare cu X minute înainte de închidere
  min_notice_minutes   int  not null default 60,   -- cu cât timp înainte se poate rezerva
  max_days_ahead       int  not null default 60,
  max_persons          int  not null default 12,
  reservations_enabled boolean not null default true,
  notice               text not null default '',   -- mesaj afișat pe site (ex: "Închis de Crăciun")
  updated_at           timestamptz not null default now()
);
insert into public.settings (id) values (1) on conflict do nothing;
-- texte pentru mesajele WhatsApp/SMS către client (editabile din admin → Program); {} = textele implicite
alter table public.settings add column if not exists templates jsonb not null default '{}';

create table if not exists public.closed_days (
  day    date primary key,
  reason text not null default ''
);

-- ── Meniu ─────────────────────────────────────────────────────────────────
create table if not exists public.menu_categories (
  id     serial primary key,
  name   text not null,
  sort   int  not null default 0,
  active boolean not null default true
);

create table if not exists public.menu_items (
  id             serial primary key,
  category_id    int not null references public.menu_categories(id) on delete cascade,
  name           text not null,
  description    text not null default '',
  price          numeric(8,2) not null default 0,
  grams          text not null default '',          -- "450 g", "500 ml"
  allergens      text[] not null default '{}',      -- chei UE: gluten, crustacee, oua, peste, arahide, soia, lactoza, nuci, telina, mustar, susan, sulfiti, lupin, moluste
  nutrition      jsonb,                              -- per 100 g: {kcal, fat, sat_fat, carbs, sugar, protein, salt}
  image          text,                               -- URL complet sau nume scurt din img/ al site-ului
  active         boolean not null default true,      -- false = scos din meniu
  unavailable_on date,                               -- = azi → "indisponibil azi"
  sort           int not null default 0,
  updated_at     timestamptz not null default now()
);
create index if not exists menu_items_cat on public.menu_items(category_id, sort);

-- Personalul (rol staff) poate doar marca "indisponibil azi"; restul modificărilor doar owner.
create or replace function public.menu_items_guard() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  new.updated_at := now();
  if auth.uid() is null or public.is_owner() then return new; end if;  -- service role / owner
  if (to_jsonb(new) - 'unavailable_on' - 'updated_at') <> (to_jsonb(old) - 'unavailable_on' - 'updated_at') then
    raise exception 'Doar proprietarul poate modifica meniul (personalul poate marca doar "indisponibil azi").';
  end if;
  return new;
end $$;
drop trigger if exists menu_items_guard on public.menu_items;
create trigger menu_items_guard before update on public.menu_items
  for each row execute function public.menu_items_guard();

-- ── Rezervări ─────────────────────────────────────────────────────────────
create table if not exists public.reservations (
  id          uuid primary key default gen_random_uuid(),
  created_at  timestamptz not null default now(),
  day         date not null,
  time        time not null,
  persons     int  not null check (persons between 1 and 100),
  zone        text not null default 'Oriunde',
  name        text not null,
  phone       text not null,
  email       text,
  note        text not null default '',
  status      text not null default 'pending' check (status in ('pending','confirmed','refused','cancelled')),
  reply       text not null default '',              -- mesajul trimis clientului la confirmare / refuz
  decided_by  uuid references auth.users(id) on delete set null,
  decided_at  timestamptz,
  email_sent  boolean not null default false,
  source      text not null default 'site',          -- site / telefon (adăugată din admin)
  ip_hash     text
);
create index if not exists reservations_day on public.reservations(day, time);
create index if not exists reservations_status on public.reservations(status, created_at desc);

-- ── Notificări push (copiat din Scanner) ─────────────────────────────────
create table if not exists public.push_subscriptions (
  endpoint   text primary key,
  p256dh     text not null,
  auth       text not null,
  user_id    uuid references auth.users(id) on delete cascade,
  created_at timestamptz not null default now()
);

-- Chei interne (VAPID). Fără politici → doar service role (funcțiile serverului) le citește.
create table if not exists public.app_secrets (
  key   text primary key,
  value text not null
);

-- ── Keep-alive (proiectele Supabase gratuite se opresc după ~7 zile fără activitate) ──
create table if not exists public.keepalive (
  source    text primary key,
  pinged_at timestamptz not null default now(),
  pings     bigint not null default 1
);
create or replace function public.keepalive_ping(p_source text) returns timestamptz
language plpgsql security definer set search_path = public as $$
declare v_at timestamptz := now();
begin
  if p_source not in ('github', 'cloudflare') then raise exception 'unknown source'; end if;
  insert into public.keepalive (source, pinged_at) values (p_source, v_at)
  on conflict (source) do update set pinged_at = v_at, pings = public.keepalive.pings + 1;
  return v_at;
end $$;
revoke all on function public.keepalive_ping(text) from public;
grant execute on function public.keepalive_ping(text) to anon, authenticated;

-- ── Row Level Security ────────────────────────────────────────────────────
alter table public.staff              enable row level security;
alter table public.settings           enable row level security;
alter table public.closed_days        enable row level security;
alter table public.menu_categories    enable row level security;
alter table public.menu_items         enable row level security;
alter table public.reservations       enable row level security;
alter table public.push_subscriptions enable row level security;
alter table public.app_secrets        enable row level security;
alter table public.keepalive          enable row level security;

-- Public (site): citește meniul, programul și zilele închise. Rezervările NU sunt publice:
-- se creează doar prin /api/reserve (validare program + anti-spam).
drop policy if exists "public read settings" on public.settings;
create policy "public read settings" on public.settings for select using (true);
drop policy if exists "owner update settings" on public.settings;
create policy "owner update settings" on public.settings for update using (public.is_owner()) with check (public.is_owner());

drop policy if exists "public read closed" on public.closed_days;
create policy "public read closed" on public.closed_days for select using (true);
drop policy if exists "owner write closed" on public.closed_days;
create policy "owner write closed" on public.closed_days for all using (public.is_owner()) with check (public.is_owner());

drop policy if exists "public read categories" on public.menu_categories;
create policy "public read categories" on public.menu_categories for select using (active or public.is_staff());
drop policy if exists "owner write categories" on public.menu_categories;
create policy "owner write categories" on public.menu_categories for all using (public.is_owner()) with check (public.is_owner());

drop policy if exists "public read items" on public.menu_items;
create policy "public read items" on public.menu_items for select using (active or public.is_staff());
drop policy if exists "owner insert items" on public.menu_items;
create policy "owner insert items" on public.menu_items for insert with check (public.is_owner());
drop policy if exists "owner delete items" on public.menu_items;
create policy "owner delete items" on public.menu_items for delete using (public.is_owner());
drop policy if exists "staff update items" on public.menu_items;   -- trigger-ul limitează personalul
create policy "staff update items" on public.menu_items for update using (public.is_staff()) with check (public.is_staff());

drop policy if exists "staff read reservations" on public.reservations;
create policy "staff read reservations" on public.reservations for select using (public.is_staff());
drop policy if exists "staff insert reservations" on public.reservations;   -- rezervări luate la telefon
create policy "staff insert reservations" on public.reservations for insert with check (public.is_staff());
drop policy if exists "staff update reservations" on public.reservations;
create policy "staff update reservations" on public.reservations for update using (public.is_staff()) with check (public.is_staff());
drop policy if exists "owner delete reservations" on public.reservations;
create policy "owner delete reservations" on public.reservations for delete using (public.is_owner());

drop policy if exists "staff read staff" on public.staff;
create policy "staff read staff" on public.staff for select using (public.is_staff());
-- adăugare / ștergere personal: doar prin /api/staff (are nevoie de service role ca să creeze contul)

drop policy if exists "own push subs" on public.push_subscriptions;
create policy "own push subs" on public.push_subscriptions for all
  using (user_id = auth.uid()) with check (user_id = auth.uid() and public.is_staff());

grant usage on schema public to anon, authenticated;
grant select on public.settings, public.closed_days, public.menu_categories, public.menu_items to anon, authenticated;
grant insert, update, delete on public.settings, public.closed_days, public.menu_categories, public.menu_items to authenticated;
grant select, insert, update, delete on public.reservations, public.push_subscriptions to authenticated;
grant select on public.staff to authenticated;
grant usage, select on all sequences in schema public to authenticated;
grant all on all tables in schema public to service_role;
grant usage, select on all sequences in schema public to service_role;

-- Realtime: lista de rezervări din admin se actualizează singură.
do $$ begin
  alter publication supabase_realtime add table public.reservations;
exception when duplicate_object then null; end $$;

-- ── Evenimente (pe site se ascund singure după ce trec) ───────────────────
create table if not exists public.events (
  id          bigint generated always as identity primary key,
  title       text not null,
  starts_on   date not null,
  ends_on     date,                         -- gol = eveniment de o zi; completat = perioadă (ex. ofertă de sezon)
  time_text   text not null default '',     -- ex. „20:00” sau „de la 18:00”
  tag         text not null default '',     -- eticheta mică: Muzică, Sport, Sezon…
  description text not null default '',
  image       text,                         -- URL poză (bucket „menu”, folderul events/)
  active      boolean not null default true,
  created_at  timestamptz not null default now(),
  check (ends_on is null or ends_on >= starts_on)
);
alter table public.events enable row level security;
drop policy if exists "public read events" on public.events;
create policy "public read events" on public.events for select using (active or public.is_staff());
drop policy if exists "owner write events" on public.events;
create policy "owner write events" on public.events for all using (public.is_owner()) with check (public.is_owner());
grant select on public.events to anon, authenticated;
grant insert, update, delete on public.events to authenticated;
grant all on public.events to service_role;

-- ── Poze meniu (Storage) ──────────────────────────────────────────────────
insert into storage.buckets (id, name, public) values ('menu', 'menu', true) on conflict (id) do nothing;
drop policy if exists "owner upload menu" on storage.objects;
create policy "owner upload menu" on storage.objects for insert to authenticated
  with check (bucket_id = 'menu' and public.is_owner());
drop policy if exists "owner update menu" on storage.objects;
create policy "owner update menu" on storage.objects for update to authenticated
  using (bucket_id = 'menu' and public.is_owner());
drop policy if exists "owner delete menu" on storage.objects;
create policy "owner delete menu" on storage.objects for delete to authenticated
  using (bucket_id = 'menu' and public.is_owner());
