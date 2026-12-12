-- Rulează o singură dată în Supabase → SQL Editor (inclus și în schema.sql).
alter table public.settings add column if not exists templates jsonb not null default '{}';
