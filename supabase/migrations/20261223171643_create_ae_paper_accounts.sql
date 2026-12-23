create table public.ae_paper_accounts (
  user_id uuid primary key references auth.users(id) on delete cascade,
  client_id text null references public.ae_clients(id) on delete set null,
  state jsonb not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint ae_paper_accounts_state_shape check (
    jsonb_typeof(state) = 'object'
    and jsonb_typeof(state->'positions') = 'array'
    and jsonb_typeof(state->'history') = 'array'
    and jsonb_typeof(state->'lastBar') = 'object'
    and jsonb_array_length(state->'positions') <= 3
    and jsonb_array_length(state->'history') <= 100
    and pg_column_size(state) <= 262144
  )
);

alter table public.ae_paper_accounts enable row level security;
revoke all on table public.ae_paper_accounts from anon, authenticated;
grant select, insert, update on table public.ae_paper_accounts to authenticated;

create policy "ae_paper_accounts_read_owner_or_admin"
on public.ae_paper_accounts for select to authenticated
using (user_id = (select auth.uid()) or (select private.ae_is_admin()));

create policy "ae_paper_accounts_insert_active_owner"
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
  )
);

create policy "ae_paper_accounts_update_owner_or_admin"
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
  )
);

comment on table public.ae_paper_accounts is
'Server-synced snapshot of a user-owned illustrative paper-trading account. Not a broker ledger or independently verified trading record.';
