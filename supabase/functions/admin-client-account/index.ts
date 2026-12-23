// FILE: supabase/functions/admin-client-account/index.ts
// Admin-only provisioning for per-client email/password accounts.
// Secret keys are used only inside this Edge Function runtime.
const allowedOrigins = new Set([
  "https://alphaedge-ai-chi.vercel.app",
  "https://alphaedge-ai-preview-3ifg.onrender.com",
  "http://localhost:8000",
  "http://127.0.0.1:8000",
]);

function corsHeaders(origin: string | null) {
  return {
    "Access-Control-Allow-Origin": origin && allowedOrigins.has(origin)
      ? origin
      : "https://alphaedge-ai-chi.vercel.app",
    "Access-Control-Allow-Headers": "apikey, authorization, content-type, x-client-info",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Vary": "Origin",
  };
}
function json(status: number, body: unknown, origin: string | null) {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      ...corsHeaders(origin),
      "Content-Type": "application/json",
      "Cache-Control": "no-store, max-age=0",
    },
  });
}
function getServiceKey(): string {
  const raw = Deno.env.get("SUPABASE_SECRET_KEYS");
  let key = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") || "";
  if (raw) {
    try {
      const keys = JSON.parse(raw);
      key = keys.default || key;
    } catch {
      throw new Error("server_configuration_error");
    }
  }
  return key;
}
function validEmail(value: unknown): value is string {
  return typeof value === "string" &&
    value.length <= 254 &&
    /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);
}
function validClientId(value: unknown): value is string {
  return typeof value === "string" && /^CL-[A-Z0-9-]{3,40}$/i.test(value);
}

Deno.serve(async (req: Request) => {
  const origin = req.headers.get("origin");
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders(origin) });
  if (req.method !== "POST") return json(405, { error: "method_not_allowed" }, origin);
  if (origin && !allowedOrigins.has(origin)) return json(403, { error: "origin_not_allowed" }, origin);

  const projectUrl = Deno.env.get("SUPABASE_URL");
  const serviceKey = getServiceKey();
  if (!projectUrl || !serviceKey) return json(500, { error: "server_configuration_error" }, origin);

  const authHeader = req.headers.get("authorization") || "";
  const callerToken = authHeader.startsWith("Bearer ") ? authHeader.slice(7).trim() : "";
  if (!callerToken) return json(401, { error: "admin_session_required" }, origin);

  try {
    const callerResponse = await fetch(projectUrl + "/auth/v1/user", {
      headers: { apikey: serviceKey, Authorization: "Bearer " + callerToken },
      cache: "no-store",
    });
    if (!callerResponse.ok) return json(401, { error: "admin_session_invalid" }, origin);
    const caller = await callerResponse.json();
    if (typeof caller.id !== "string" || !caller.id) return json(401, { error: "admin_session_invalid" }, origin);

    const profileQuery = new URLSearchParams({
      select: "role",
      user_id: "eq." + caller.id,
      limit: "1",
    });
    const adminProfileResponse = await fetch(
      projectUrl + "/rest/v1/ae_profiles?" + profileQuery.toString(),
      { headers: { apikey: serviceKey, Accept: "application/json" }, cache: "no-store" },
    );
    if (!adminProfileResponse.ok) return json(503, { error: "admin_authorization_unavailable" }, origin);
    const adminProfiles = await adminProfileResponse.json();
    if (!Array.isArray(adminProfiles) || adminProfiles[0]?.role !== "admin") {
      return json(403, { error: "admin_required" }, origin);
    }

    let payload: { client_id?: unknown; email?: unknown; password?: unknown };
    try {
      payload = await req.json();
    } catch {
      return json(400, { error: "invalid_request" }, origin);
    }

    const clientId = typeof payload.client_id === "string" ? payload.client_id.trim().toUpperCase() : "";
    const email = typeof payload.email === "string" ? payload.email.trim().toLowerCase() : "";
    const password = typeof payload.password === "string" ? payload.password : "";
    if (!validClientId(clientId) || !validEmail(email) || password.length < 10 || password.length > 128) {
      return json(400, { error: "invalid_client_email_or_password" }, origin);
    }
    if (email === "foryourtravel17@gmail.com") {
      return json(400, { error: "admin_email_cannot_be_used_as_a_client" }, origin);
    }

    const clientQuery = new URLSearchParams({
      select: "id,status,access",
      id: "eq." + clientId,
      limit: "1",
    });
    const clientResponse = await fetch(
      projectUrl + "/rest/v1/ae_clients?" + clientQuery.toString(),
      { headers: { apikey: serviceKey, Accept: "application/json" }, cache: "no-store" },
    );
    if (!clientResponse.ok) return json(503, { error: "client_record_lookup_failed" }, origin);
    const clientRows = await clientResponse.json();
    const client = Array.isArray(clientRows) ? clientRows[0] : null;
    if (!client) return json(404, { error: "client_record_not_found" }, origin);
    if (client.status !== "ACTIVE" || client.access !== true) {
      return json(409, { error: "activate_client_record_before_creating_login" }, origin);
    }

    const linkedQuery = new URLSearchParams({
      select: "user_id",
      client_id: "eq." + clientId,
      limit: "1",
    });
    const linkedResponse = await fetch(
      projectUrl + "/rest/v1/ae_profiles?" + linkedQuery.toString(),
      { headers: { apikey: serviceKey, Accept: "application/json" }, cache: "no-store" },
    );
    if (!linkedResponse.ok) return json(503, { error: "profile_lookup_failed" }, origin);
    const linkedRows = await linkedResponse.json();
    if (Array.isArray(linkedRows) && linkedRows.length) {
      return json(409, { error: "client_login_already_exists" }, origin);
    }

    const createResponse = await fetch(projectUrl + "/auth/v1/admin/users", {
      method: "POST",
      headers: {
        apikey: serviceKey,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        email,
        password,
        email_confirm: true,
        app_metadata: { alphaedge_role: "client" },
      }),
      cache: "no-store",
    });
    const created = await createResponse.json().catch(() => ({}));
    if (!createResponse.ok || typeof created.id !== "string") {
      const message = String(created.msg || created.message || created.error_description || "");
      return json(createResponse.status === 422 ? 409 : 400, {
        error: message.toLowerCase().includes("already") ? "email_already_registered" : "auth_user_creation_failed",
      }, origin);
    }

    const profileInsertResponse = await fetch(projectUrl + "/rest/v1/ae_profiles", {
      method: "POST",
      headers: {
        apikey: serviceKey,
        "Content-Type": "application/json",
        Accept: "application/json",
        Prefer: "return=minimal",
      },
      body: JSON.stringify({ user_id: created.id, role: "client", client_id: clientId }),
      cache: "no-store",
    });
    if (!profileInsertResponse.ok) {
      await fetch(projectUrl + "/auth/v1/admin/users/" + encodeURIComponent(created.id), {
        method: "DELETE",
        headers: { apikey: serviceKey },
        cache: "no-store",
      }).catch(() => undefined);
      const detail = await profileInsertResponse.text();
      console.error("Client profile insert failed:", profileInsertResponse.status, detail.slice(0, 300));
      return json(503, { error: "client_profile_creation_failed" }, origin);
    }

    return json(201, { success: true, email, client_id: clientId }, origin);
  } catch (error) {
    console.error("Admin client account provisioning failed:", error);
    return json(500, { error: error instanceof Error && error.message === "server_configuration_error"
      ? "server_configuration_error"
      : "client_account_provisioning_failed" }, origin);
  }
});
