-- The client-dashboard Edge Function uses the Supabase service_role key.
-- Grant only the table actions it needs: read client/settings data and update
-- payment claim fields. Keep service_role credentials server-side only.
GRANT SELECT ON TABLE public.ae_clients TO service_role;
GRANT UPDATE (payment_method, payment_ref, payment_claimed_at) ON TABLE public.ae_clients TO service_role;
GRANT SELECT ON TABLE public.ae_settings TO service_role;
