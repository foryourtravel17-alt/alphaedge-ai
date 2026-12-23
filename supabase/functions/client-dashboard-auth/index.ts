// FILE: supabase/functions/client-dashboard/index.ts
// Client dashboard API authenticated by Supabase email/password sessions.
// The legacy private-link token is intentionally not accepted by this endpoint.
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
async function getRows<T>(url: string, serviceKey: string): Promise<T[]> {
  const response = await fetch(url, {
    headers: { apikey: serviceKey, Accept: "application/json" },
    cache: "no-store",
  });
  if (!response.ok) {
    const detail = await response.text();
    console.error("Supabase read failed:", response.status, detail.slice(0, 300));
    throw new Error("database_unavailable");
  }
  const rows = await response.json();
  return Array.isArray(rows) ? rows as T[] : [];
}
async function postRow(url: string, serviceKey: string, body: unknown): Promise<Response> {
  return await fetch(url, {
    method: "POST",
    headers: {
      apikey: serviceKey,
      "Content-Type": "application/json",
      Accept: "application/json",
      Prefer: "return=representation",
    },
    body: JSON.stringify(body),
    cache: "no-store",
  });
}

Deno.serve(async (req: Request) => {
  const origin = req.headers.get("origin");
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders(origin) });
  if (req.method !== "POST") return json(405, { error: "method_not_allowed" }, origin);
  if (origin && !allowedOrigins.has(origin)) return json(403, { error: "origin_not_allowed" }, origin);

  try {
    const projectUrl = Deno.env.get("SUPABASE_URL");
    const serviceKey = getServiceKey();
    if (!projectUrl || !serviceKey) return json(500, { error: "server_configuration_error" }, origin);

    const authHeader = req.headers.get("authorization") || "";
    const userToken = authHeader.startsWith("Bearer ") ? authHeader.slice(7).trim() : "";
    if (!userToken) return json(401, { error: "login_required" }, origin);

    const userResponse = await fetch(projectUrl + "/auth/v1/user", {
      headers: { apikey: serviceKey, Authorization: "Bearer " + userToken },
      cache: "no-store",
    });
    if (!userResponse.ok) return json(401, { error: "invalid_session" }, origin);
    const user = await userResponse.json();
    if (typeof user.id !== "string" || !user.id) return json(401, { error: "invalid_session" }, origin);

    const profileQuery = new URLSearchParams({
      select: "role,client_id",
      user_id: "eq." + user.id,
      limit: "1",
    });
    const profiles = await getRows<{ role: string; client_id: string | null }>(
      projectUrl + "/rest/v1/ae_profiles?" + profileQuery.toString(),
      serviceKey,
    );
    const profile = profiles[0];
    if (!profile || profile.role !== "client" || !profile.client_id) {
      return json(403, { error: "client_account_not_linked" }, origin);
    }
    const clientId = profile.client_id;

    let payload: {
      action?: unknown;
      method?: unknown;
      ref?: unknown;
      request_type?: unknown;
      amount?: unknown;
    } = {};
    try {
      payload = await req.json();
    } catch {
      return json(400, { error: "invalid_request" }, origin);
    }
    const action = typeof payload.action === "string" ? payload.action : "";

    const clientQuery = new URLSearchParams({
      select: "id,name,phone,plan,access,capital,status,win_rate,trades,pnl_today,joined,ticket,curve,updated_at,payment_method,payment_ref,payment_claimed_at",
      id: "eq." + clientId,
      limit: "1",
    });
    const clients = await getRows<Record<string, unknown>>(
      projectUrl + "/rest/v1/ae_clients?" + clientQuery.toString(),
      serviceKey,
    );
    const client = clients[0];
    if (!client) return json(403, { error: "client_record_unavailable" }, origin);

    if (action === "list_requests") {
      if (client.status !== "ACTIVE" || client.access !== true) {
        return json(403, { error: "account_not_active" }, origin);
      }
      const requestQuery = new URLSearchParams({
        select: "id,request_type,amount,status,created_at,updated_at",
        client_id: "eq." + clientId,
        order: "created_at.desc",
        limit: "20",
      });
      const requests = await getRows<Record<string, unknown>>(
        projectUrl + "/rest/v1/ae_client_requests?" + requestQuery.toString(),
        serviceKey,
      );
      return json(200, { requests }, origin);
    }

    if (action === "submit_request") {
      if (client.status !== "ACTIVE" || client.access !== true) {
        return json(403, { error: "account_not_active" }, origin);
      }
      const requestType = typeof payload.request_type === "string"
        ? payload.request_type.trim().toUpperCase()
        : "";
      const amount = Number(payload.amount);
      if (!["WITHDRAWAL", "CAPITAL"].includes(requestType) ||
          !Number.isSafeInteger(amount) || amount < 1 || amount > 100000000) {
        return json(400, { error: "invalid_request_amount" }, origin);
      }
      const insertResponse = await postRow(
        projectUrl + "/rest/v1/ae_client_requests",
        serviceKey,
        { client_id: clientId, request_type: requestType, amount, status: "PENDING" },
      );
      if (!insertResponse.ok) {
        const detail = await insertResponse.text();
        console.error("Client request insert failed:", insertResponse.status, detail.slice(0, 300));
        return json(503, { error: "request_submission_unavailable" }, origin);
      }
      const rows = await insertResponse.json();
      const saved = Array.isArray(rows) ? rows[0] : null;
      if (!saved) return json(503, { error: "request_submission_unavailable" }, origin);
      return json(201, { request: {
        id: saved.id,
        request_type: saved.request_type,
        amount: saved.amount,
        status: saved.status,
        created_at: saved.created_at,
      } }, origin);
    }

    if (action === "submit_payment") {
      if (client.status !== "AWAITING_PAYMENT" || client.access === true) {
        return json(403, { error: "payment_not_available" }, origin);
      }
      const method = typeof payload.method === "string" ? payload.method.trim().toUpperCase() : "";
      const reference = typeof payload.ref === "string" ? payload.ref.trim() : "";
      if (!["UPI", "USDT"].includes(method) || reference.length < 3 || reference.length > 180) {
        return json(400, { error: "invalid_payment_reference" }, origin);
      }
      const settingsQuery = new URLSearchParams({
        select: "payments_enabled",
        id: "eq.1",
        limit: "1",
      });
      const settings = await getRows<{ payments_enabled: boolean }>(
        projectUrl + "/rest/v1/ae_settings?" + settingsQuery.toString(),
        serviceKey,
      );
      if (settings[0]?.payments_enabled !== true) {
        return json(403, { error: "payments_disabled" }, origin);
      }
      const updateQuery = new URLSearchParams({
        id: "eq." + clientId,
        status: "eq.AWAITING_PAYMENT",
        select: "id",
      });
      const updateResponse = await fetch(
        projectUrl + "/rest/v1/ae_clients?" + updateQuery.toString(),
        {
          method: "PATCH",
          headers: {
            apikey: serviceKey,
            "Content-Type": "application/json",
            Accept: "application/json",
            Prefer: "return=representation",
          },
          body: JSON.stringify({
            payment_method: method,
            payment_ref: reference,
            payment_claimed_at: new Date().toISOString(),
          }),
          cache: "no-store",
        },
      );
      if (!updateResponse.ok) {
        const detail = await updateResponse.text();
        console.error("Payment claim update failed:", updateResponse.status, detail.slice(0, 300));
        return json(503, { error: "payment_submission_unavailable" }, origin);
      }
      const updated = await updateResponse.json();
      if (!Array.isArray(updated) || updated.length !== 1) {
        return json(409, { error: "payment_not_available" }, origin);
      }
      return json(200, { submitted: true }, origin);
    }

    const settingsQuery = new URLSearchParams({
      select: "payments_enabled,upi_id,upi_name,qr_image_url,usdt_address,usdt_network,price_starter,updated_at",
      id: "eq.1",
      limit: "1",
    });
    const settings = await getRows<Record<string, unknown>>(
      projectUrl + "/rest/v1/ae_settings?" + settingsQuery.toString(),
      serviceKey,
    );
    if (!settings[0]) return json(503, { error: "dashboard_unavailable" }, origin);
    return json(200, { client, settings: settings[0] }, origin);
  } catch (error) {
    console.error("Client dashboard error:", error);
    const message = error instanceof Error ? error.message : "";
    return json(500, { error: message === "server_configuration_error"
      ? "server_configuration_error"
      : "dashboard_unavailable" }, origin);
  }
});
