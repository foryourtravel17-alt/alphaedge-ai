-- Allow verified email OTP self-signups to be associated with a client record.
-- Safe, additive change: existing client records keep email = NULL.
alter table public.ae_clients
  add column if not exists email text;

create unique index if not exists ae_clients_email_lower_unique
  on public.ae_clients (lower(email))
  where email is not null and length(btrim(email)) > 0;

comment on column public.ae_clients.email is
  'Verified client email used for self-service OTP sign-up and admin account identification.';
