-- Grant table-level privileges required by the admin client manager.
-- Row Level Security policies remain responsible for restricting rows to admins.
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.ae_clients TO authenticated;
