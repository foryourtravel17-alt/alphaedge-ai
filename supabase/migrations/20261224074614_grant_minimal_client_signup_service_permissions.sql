-- The client auth Edge Function creates verified client records and links
-- their auth user to ae_profiles. Keep grants scoped to the operations used by
-- that server-side function; no anon/authenticated privileges are added.
GRANT INSERT ON TABLE public.ae_clients TO service_role;
GRANT DELETE ON TABLE public.ae_clients TO service_role;
GRANT INSERT ON TABLE public.ae_profiles TO service_role;
