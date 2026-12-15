-- AlphaEdge AI: initial production data model.
-- Apply only to the dedicated AlphaEdge AI Supabase project.
-- No Bullseye Theory resources are referenced.

create extension if not exists pgcrypto;
create schema if not exists private;
revoke all on schema private from public;
grant usage on schema private to authenticated;

create table if not exists public.ae_profiles (
  user_id uuid primary key references auth.users(id) on delete cascade,
  role text not null default 'client' check (role in ('admin','client')),
  client_id text unique,
  created_at timestamptz not null default now(),
  constraint ae_profile_client_link check (
    (role = 'admin' and client_id is null) or
    (role = 'client' and client_id is not null)
  )
);

create table if not exists public.ae_clients (
  id text primary key,
  name text not null,
  phone text,
  plan text not null default 'STARTER'
    check (plan in ('STARTER','PRIME','ELITE','FUNDED')),
  access boolean not null default false,
  capital numeric(14,2) not null default 0 check (capital >= 0),
  status text not null default 'AWAITING_PAYMENT'
    check (status in ('AWAITING_PAYMENT','PENDING_VERIFY','ACTIVE','PAUSED')),
  win_rate numeric(5,2) not null default 0 check (win_rate >= 0 and win_rate <= 100),
  trades integer not null default 0 check (trades >= 0),
  pnl_today numeric(14,2) not null default 0,
  joined date not null default current_date,
  ticket text unique,
  curve jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists ae_clients_status_idx on public.ae_clients(status);
create index if not exists ae_clients_plan_idx on public.ae_clients(plan);

create or replace function public.ae_set_updated_at()
returns trigger language plpgsql set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists ae_clients_set_updated_at on public.ae_clients;
create trigger ae_clients_set_updated_at
before update on public.ae_clients
for each row execute function public.ae_set_updated_at();

create or replace function private.ae_is_admin()
returns boolean language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1 from public.ae_profiles p
    where p.user_id = (select auth.uid()) and p.role = 'admin'
  );
$$;

revoke all on function private.ae_is_admin() from public, anon;
grant execute on function private.ae_is_admin() to authenticated;

alter table public.ae_profiles enable row level security;
alter table public.ae_clients enable row level security;

drop policy if exists "ae_profiles_read_self_or_admin" on public.ae_profiles;
create policy "ae_profiles_read_self_or_admin"
on public.ae_profiles for select to authenticated
using (user_id = (select auth.uid()) or (select private.ae_is_admin()));

drop policy if exists "ae_profiles_admin_manage" on public.ae_profiles;
drop policy if exists "ae_profiles_admin_insert" on public.ae_profiles;
drop policy if exists "ae_profiles_admin_update" on public.ae_profiles;
drop policy if exists "ae_profiles_admin_delete" on public.ae_profiles;

create policy "ae_profiles_admin_insert"
on public.ae_profiles for insert to authenticated
with check ((select private.ae_is_admin()));
create policy "ae_profiles_admin_update"
on public.ae_profiles for update to authenticated
using ((select private.ae_is_admin()))
with check ((select private.ae_is_admin()));
create policy "ae_profiles_admin_delete"
on public.ae_profiles for delete to authenticated
using ((select private.ae_is_admin()));

drop policy if exists "ae_clients_read_admin_or_owner" on public.ae_clients;
create policy "ae_clients_read_admin_or_owner"
on public.ae_clients for select to authenticated
using (
  (select private.ae_is_admin())
  or exists (
    select 1 from public.ae_profiles p
    where p.user_id = (select auth.uid())
      and p.role = 'client'
      and p.client_id = ae_clients.id
  )
);

drop policy if exists "ae_clients_admin_insert" on public.ae_clients;
create policy "ae_clients_admin_insert"
on public.ae_clients for insert to authenticated
with check ((select private.ae_is_admin()));
drop policy if exists "ae_clients_admin_update" on public.ae_clients;
create policy "ae_clients_admin_update"
on public.ae_clients for update to authenticated
using ((select private.ae_is_admin()))
with check ((select private.ae_is_admin()));
drop policy if exists "ae_clients_admin_delete" on public.ae_clients;
create policy "ae_clients_admin_delete"
on public.ae_clients for delete to authenticated
using ((select private.ae_is_admin()));

revoke all on public.ae_profiles from anon, authenticated;
revoke all on public.ae_clients from anon, authenticated;
grant select, insert, update, delete on public.ae_profiles to authenticated;
grant select, insert, update, delete on public.ae_clients to authenticated;

-- This helper was already present in the new Supabase project; prevent public RPC execution.
revoke execute on function public.rls_auto_enable() from public, anon, authenticated;


-- Bootstrap the designated AlphaEdge administrator after Auth signup.
create or replace function private.ae_handle_admin_signup()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if lower(coalesce(new.email, '')) = 'foryourtravel17@gmail.com' then
    insert into public.ae_profiles (user_id, role, client_id)
    values (new.id, 'admin', null)
    on conflict (user_id) do update
      set role = 'admin', client_id = null;
  end if;
  return new;
end;
$$;

revoke all on function private.ae_handle_admin_signup() from public, anon, authenticated;

drop trigger if exists ae_auth_user_admin_bootstrap on auth.users;
create trigger ae_auth_user_admin_bootstrap
after insert on auth.users
for each row execute function private.ae_handle_admin_signup();
