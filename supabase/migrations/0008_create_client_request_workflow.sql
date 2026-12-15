-- Persist client withdrawal and capital requests for admin review.
create table if not exists public.ae_client_requests (
  id uuid primary key default gen_random_uuid(),
  client_id text not null references public.ae_clients(id) on delete cascade,
  request_type text not null check (request_type in ('WITHDRAWAL', 'CAPITAL')),
  amount numeric(14,2) not null check (amount > 0),
  status text not null default 'PENDING'
    check (status in ('PENDING', 'APPROVED', 'REJECTED', 'COMPLETED')),
  admin_note text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists ae_client_requests_created_at_idx
  on public.ae_client_requests (created_at desc);
create index if not exists ae_client_requests_client_id_idx
  on public.ae_client_requests (client_id, created_at desc);

alter table public.ae_client_requests enable row level security;

create policy ae_client_requests_admin_all
  on public.ae_client_requests
  for all to authenticated
  using ((select private.ae_is_admin()))
  with check ((select private.ae_is_admin()));

grant select, update on table public.ae_client_requests to authenticated;
grant insert, select on table public.ae_client_requests to service_role;
