-- Allow authenticated admin sessions to read and update payment settings.
-- Row Level Security remains the authorization boundary; the existing admin-only
-- ae_settings policy limits which authenticated users can access these rows.
GRANT SELECT, UPDATE ON TABLE public.ae_settings TO authenticated;
