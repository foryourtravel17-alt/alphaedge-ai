-- Restrict paper-account snapshots to the designated owner admin only.
-- This migration is intentionally staged on the feature branch; do not apply to production without owner approval.
drop policy if exists "ae_paper_accounts_read_owner_or_admin" on public.ae_paper_accounts;
drop policy if exists "ae_paper_accounts_insert_active_owner" on public.ae_paper_accounts;
drop policy if exists "ae_paper_accounts_update_owner_or_admin" on public.ae_paper_accounts;
drop policy if exists "ae_paper_accounts_owner_read" on public.ae_paper_accounts;
drop policy if exists "ae_paper_accounts_owner_insert" on public.ae_paper_accounts;
drop policy if exists "ae_paper_accounts_owner_update" on public.ae_paper_accounts;

create policy "ae_paper_accounts_owner_read"
on public.ae_paper_accounts for select to authenticated
using (
  user_id = (select auth.uid())
  and lower(coalesce((select auth.jwt())->>'email','')) = 'foryourtravel17@gmail.com'
  and (select private.ae_is_admin())
  and client_id is null
);

create policy "ae_paper_accounts_owner_insert"
on public.ae_paper_accounts for insert to authenticated
with check (
  user_id = (select auth.uid())
  and lower(coalesce((select auth.jwt())->>'email','')) = 'foryourtravel17@gmail.com'
  and (select private.ae_is_admin())
  and client_id is null
);

create policy "ae_paper_accounts_owner_update"
on public.ae_paper_accounts for update to authenticated
using (
  user_id = (select auth.uid())
  and lower(coalesce((select auth.jwt())->>'email','')) = 'foryourtravel17@gmail.com'
  and (select private.ae_is_admin())
  and client_id is null
)
with check (
  user_id = (select auth.uid())
  and lower(coalesce((select auth.jwt())->>'email','')) = 'foryourtravel17@gmail.com'
  and (select private.ae_is_admin())
  and client_id is null
);

comment on table public.ae_paper_accounts is
'Owner-only snapshot for the private synthetic paper simulator. Client and investor accounts are denied by RLS; not a broker ledger or audited trading record.';
