-- Evenimente editabile din admin. Rulează o singură dată în Supabase → SQL Editor (inclus și în schema.sql).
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
