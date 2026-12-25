-- The legacy demo auth trigger attempted to insert role='demo' with a NULL
-- client_id, but current ae_profiles constraints only allow admin/client/investor.
-- Keep the trigger function in place as a no-op so Supabase-managed auth.users
-- trigger ownership does not need to be altered. Verified client profiles are
-- created by client-dashboard-auth only after email OTP verification.
CREATE OR REPLACE FUNCTION private.handle_new_alphaedge_demo_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO ''
AS $function$
BEGIN
  RETURN NEW;
END;
$function$;
