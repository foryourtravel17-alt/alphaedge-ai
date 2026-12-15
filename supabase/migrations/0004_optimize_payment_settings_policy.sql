-- // FILE: supabase/migrations/0004_optimize_payment_settings_policy.sql
drop policy if exists "ae_settings admin all" on public.ae_settings;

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
