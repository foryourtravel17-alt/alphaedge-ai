-- Enable self-service paper demo profiles without reopening client or investor access.
alter table public.ae_profiles drop constraint if exists ae_profiles_role_check;
alter table public.ae_profiles add constraint ae_profiles_role_check
  check (role = any (array['admin','client','investor','demo']::text[]));

alter table public.ae_profiles drop constraint if exists ae_profile_client_link;
alter table public.ae_profiles add constraint ae_profile_client_link check (
  (role = 'admin' and client_id is null)
  or (role = 'client' and client_id is not null)
  or (role in ('investor','demo') and client_id is null)
);

create or replace function private.handle_new_alphaedge_demo_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $function$
begin
  if lower(coalesce(new.email, '')) <> 'foryourtravel17@gmail.com' then
    insert into public.ae_profiles (user_id, role, client_id)
    values (new.id, 'demo', null)
    on conflict (user_id) do nothing;
  end if;
  return new;
end;
$function$;

revoke all on function private.handle_new_alphaedge_demo_user() from public, anon, authenticated;

drop policy if exists ae_paper_accounts_demo_read on public.ae_paper_accounts;
create policy ae_paper_accounts_demo_read on public.ae_paper_accounts
for select to authenticated
using (
  user_id = (select auth.uid())
  and client_id is null
  and exists (
    select 1 from public.ae_profiles p
    where p.user_id = (select auth.uid())
      and p.role = 'demo'
      and p.client_id is null
  )
);

drop policy if exists ae_paper_accounts_demo_insert on public.ae_paper_accounts;
create policy ae_paper_accounts_demo_insert on public.ae_paper_accounts
for insert to authenticated
with check (
  user_id = (select auth.uid())
  and client_id is null
  and exists (
    select 1 from public.ae_profiles p
    where p.user_id = (select auth.uid())
      and p.role = 'demo'
      and p.client_id is null
  )
);

drop policy if exists ae_paper_accounts_demo_update on public.ae_paper_accounts;
create policy ae_paper_accounts_demo_update on public.ae_paper_accounts
for update to authenticated
using (
  user_id = (select auth.uid())
  and client_id is null
  and exists (
    select 1 from public.ae_profiles p
    where p.user_id = (select auth.uid())
      and p.role = 'demo'
      and p.client_id is null
  )
)
with check (
  user_id = (select auth.uid())
  and client_id is null
  and exists (
    select 1 from public.ae_profiles p
    where p.user_id = (select auth.uid())
      and p.role = 'demo'
      and p.client_id is null
  )
);
