create index if not exists ae_paper_accounts_client_id_idx
  on public.ae_paper_accounts (client_id)
  where client_id is not null;
