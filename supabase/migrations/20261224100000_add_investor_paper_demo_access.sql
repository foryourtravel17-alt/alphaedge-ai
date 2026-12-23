alter table public.ae_profiles
  drop constraint if exists ae_profiles_role_check;
alter table public.ae_profiles
  add constraint ae_profiles_role_check check (role = any (array['admin'::text,'client'::text,'investor'::text]));
alter table public.ae_profiles
  drop constraint if exists ae_profile_client_link;
alter table public.ae_profiles
  add constraint ae_profile_client_link check (
    (role = 'admin' and client_id is null)
    or (role = 'client' and client_id is not null)
    or (role = 'investor' and client_id is null)
  );

drop policy if exists ae_paper_accounts_insert_active_owner on public.ae_paper_accounts;
create policy ae_paper_accounts_insert_active_owner
on public.ae_paper_accounts for insert to authenticated
with check (
  user_id = (select auth.uid())
  and (
    ((select private.ae_is_admin()) and client_id is null)
    or exists (
      select 1 from public.ae_profiles p
      join public.ae_clients c on c.id = p.client_id
      where p.user_id = (select auth.uid())
        and p.role = 'client'
        and p.client_id = ae_paper_accounts.client_id
        and c.status = 'ACTIVE'
        and c.access is true
    )
    or exists (
      select 1 from public.ae_profiles p
      where p.user_id = (select auth.uid())
        and p.role = 'investor'
        and p.client_id is null
        and ae_paper_accounts.client_id is null
    )
  )
);

drop policy if exists ae_paper_accounts_update_owner_or_admin on public.ae_paper_accounts;
create policy ae_paper_accounts_update_owner_or_admin
on public.ae_paper_accounts for update to authenticated
using (user_id = (select auth.uid()) or (select private.ae_is_admin()))
with check (
  (user_id = (select auth.uid()) or (select private.ae_is_admin()))
  and (
    (select private.ae_is_admin())
    or exists (
      select 1 from public.ae_profiles p
      join public.ae_clients c on c.id = p.client_id
      where p.user_id = (select auth.uid())
        and p.role = 'client'
        and p.client_id = ae_paper_accounts.client_id
        and c.status = 'ACTIVE'
        and c.access is true
    )
    or exists (
      select 1 from public.ae_profiles p
      where p.user_id = (select auth.uid())
        and p.role = 'investor'
        and p.client_id is null
        and ae_paper_accounts.client_id is null
    )
  )
);

insert into public.ae_profiles (user_id, role, client_id)
select id, 'investor', null
from auth.users
where lower(email) = lower('eyetheorybulls@gmail.com')
on conflict (user_id) do update
set role = 'investor', client_id = null;
