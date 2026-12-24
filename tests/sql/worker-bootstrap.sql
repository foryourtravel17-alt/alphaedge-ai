\set ON_ERROR_STOP on
create role anon nologin;
create role authenticated nologin;
create role service_role nologin bypassrls;
create schema auth;
create schema private;
create table auth.users(id uuid primary key,email text);
create or replace function auth.uid() returns uuid language sql stable as $$
 select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid
$$;
create or replace function auth.jwt() returns jsonb language sql stable as $$
 select nullif(current_setting('request.jwt.claims',true),'')::jsonb
$$;
create or replace function private.ae_is_admin() returns boolean language sql stable as $$ select true $$;
create table public.ae_paper_accounts(
 user_id uuid primary key references auth.users(id) on delete cascade,
 client_id uuid,
 state jsonb not null default '{}'::jsonb,
 updated_at timestamptz not null default now()
);
alter table public.ae_paper_accounts enable row level security;
grant usage on schema public,auth,private to authenticated,service_role;
grant execute on function auth.uid() to authenticated,service_role;
grant execute on function auth.jwt() to authenticated,service_role;
grant execute on function private.ae_is_admin() to authenticated,service_role;
grant select,insert,update on public.ae_paper_accounts to authenticated,service_role;
create policy ae_paper_accounts_read_owner_or_admin on public.ae_paper_accounts for select to authenticated using(true);
create policy ae_paper_accounts_insert_active_owner on public.ae_paper_accounts for insert to authenticated with check(true);
create policy ae_paper_accounts_update_owner_or_admin on public.ae_paper_accounts for update to authenticated using(true) with check(true);
