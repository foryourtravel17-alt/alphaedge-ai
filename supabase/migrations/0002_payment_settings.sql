-- // FILE: supabase/migrations/0002_payment_settings.sql
create table if not exists public.ae_settings (
  id smallint primary key default 1,
  payments_enabled boolean not null default false,
  upi_id text,
  upi_name text,
  qr_image_url text,
  usdt_address text,
  usdt_network text not null default 'TRC-20',
  price_starter integer not null default 999,
  price_prime integer not null default 4500,
  price_elite integer not null default 7500,
  price_capital integer not null default 2500,
  updated_at timestamptz not null default now(),
  constraint ae_settings_singleton check (id = 1)
);

insert into public.ae_settings (id) values (1) on conflict do nothing;

alter table public.ae_settings enable row level security;

create policy "ae_settings admin all" on public.ae_settings
  for all to authenticated
  using (exists (
    select 1 from public.ae_profiles p
    where p.user_id = (select auth.uid()) and p.role = 'admin'
  ))
  with check (exists (
    select 1 from public.ae_profiles p
    where p.user_id = (select auth.uid()) and p.role = 'admin'
  ));

alter table public.ae_clients add column if not exists payment_method text;
alter table public.ae_clients add column if not exists payment_ref text;
alter table public.ae_clients add column if not exists payment_claimed_at timestamptz;
