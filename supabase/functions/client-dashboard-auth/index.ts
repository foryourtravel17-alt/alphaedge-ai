// FILE: supabase/functions/client-dashboard-auth/index.ts
// Authenticated AlphaEdge client portal with email-OTP self-registration.
// Supabase Auth verifies the email OTP; this function only links the verified user
// to a new pending client record. No URL tokens or client-supplied client IDs are accepted.
const allowedOrigins = new Set([
  "https://alphaedge-ai-chi.vercel.app",
  "https://alphaedge-ai-preview-3ifg.onrender.com",
  "http://localhost:8000",
  "http://127.0.0.1:8000",
]);

function corsHeaders(origin: string | null) {
  // Echo only explicitly approved app origins. Keep the preview hostname
  // exact; never reflect arbitrary origins into credentialed API responses.
  const approvedPreview = origin === "https://alphaedge-ai-preview-3ifg.onrender.com";
  const approvedOrigin = origin && (allowedOrigins.has(origin) || approvedPreview)
    ? origin
    : "https://alphaedge-ai-chi.vercel.app";
  return {
    "Access-Control-Allow-Origin": approvedOrigin,
    "Access-Control-Allow-Headers": "apikey, authorization, content-type, x-client-info, x-supabase-api-version",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Access-Control-Max-Age": "86400",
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
async function deleteRow(url: string, serviceKey: string): Promise<void> {
  await fetch(url, {
    method: "DELETE",
    headers: { apikey: serviceKey },
    cache: "no-store",
  });
}
function makeClientId(): string {
  const bytes = new Uint8Array(5);
  crypto.getRandomValues(bytes);
  return "CL-" + Array.from(bytes, byte => byte.toString(16).padStart(2, "0")).join("").toUpperCase();
}
function validEmail(value: unknown): value is string {
  return typeof value === "string" && value.length <= 254 &&
    /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);
}
function validClientName(value: unknown): value is string {
  return typeof value === "string" && value.trim().length >= 2 && value.trim().length <= 80;
}
function validPhone(value: unknown): value is string {
  if (typeof value !== "string" || value.length > 20 || !/^[0-9+() .-]+$/.test(value)) return false;
  const digits = value.replace(/[^0-9]/g, "");
  return digits.length >= 10 && digits.length <= 15;
}
type Profile = { role: string; client_id: string | null };
type ClientRow = Record<string, unknown> & { id: string; status: string; access: boolean };

async function completeSignup(
  projectUrl: string,
  serviceKey: string,
  user: Record<string, unknown>,
  profile: Profile | undefined,
  payload: { name?: unknown; phone?: unknown },
): Promise<string> {
  const email = typeof user.email === "string" ? user.email.trim().toLowerCase() : "";
  const confirmed = Boolean(user.email_confirmed_at || user.confirmed_at);
  if (!validEmail(email) || !confirmed) {
    throw new Error("email_verification_required");
  }
  if (!validClientName(payload.name)) throw new Error("valid_name_required");
  const phone = typeof payload.phone === "string" ? payload.phone.trim() : "";
  if (!validPhone(phone)) throw new Error("invalid_phone");
  if (profile) {
    if (profile.role !== "client" || !profile.client_id) {
      throw new Error(profile.role === "admin" ? "admin_use_admin_console" : "client_profile_unavailable");
    }
    // An OTP-verified client may safely finish or retry their own profile after a
    // transient browser/network failure. This is idempotent and never grants access.
    const updateQuery = new URLSearchParams({
      id: "eq." + profile.client_id,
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
        body: JSON.stringify({ name: payload.name.trim(), phone }),
        cache: "no-store",
      },
    );
    if (!updateResponse.ok) {
      const detail = await updateResponse.text();
      console.error("Self-signup profile retry update failed:", updateResponse.status, detail.slice(0, 300));
      throw new Error("client_profile_creation_failed");
    }
    const updatedRows = await updateResponse.json();
    if (!Array.isArray(updatedRows) || updatedRows.length !== 1) {
      throw new Error("client_profile_creation_failed");
    }
    return profile.client_id;
  }
  
  // Reuse an unlinked record if an administrator pre-registered this verified email.
  const emailQuery = new URLSearchParams({
    select: "id",
    email: "eq." + email,
    limit: "1",
  });
  const emailRows = await getRows<{ id: string }>(
    projectUrl + "/rest/v1/ae_clients?" + emailQuery.toString(),
    serviceKey,
  );
  let clientId = emailRows[0]?.id || "";
  let createdClient = false;

  if (clientId) {
    const linkedQuery = new URLSearchParams({
      select: "user_id",
      client_id: "eq." + clientId,
      limit: "1",
    });
    const linkedRows = await getRows<{ user_id: string }>(
      projectUrl + "/rest/v1/ae_profiles?" + linkedQuery.toString(),
      serviceKey,
    );
    if (linkedRows.length) throw new Error("email_already_linked");
  } else {
    let inserted = false;
    let lastDetail = "";
    for (let attempt = 0; attempt < 5 && !inserted; attempt += 1) {
      clientId = makeClientId();
      const suffix = clientId.slice(-8);
      const insert = await postRow(
        projectUrl + "/rest/v1/ae_clients",
        serviceKey,
        {
          id: clientId,
          name: payload.name.trim(),
          email,
          phone: phone || null,
          plan: "STARTER",
          status: "PENDING_VERIFY",
          access: false,
          capital: 0,
          pnl_today: 0,
          win_rate: 0,
          trades: 0,
          joined: new Date().toISOString().slice(0, 10),
          ticket: "AE-TK-" + suffix,
          curve: [],
        },
      );
      if (insert.ok) {
        inserted = true;
        createdClient = true;
        break;
      }
      lastDetail = await insert.text();
      if (!lastDetail.includes("ae_clients_pkey")) {
        console.error("Self-signup client insert failed:", insert.status, lastDetail.slice(0, 300));
        if (lastDetail.toLowerCase().includes("ae_clients_email_lower_unique")) {
          const existing = await getRows<{ id: string }>(
            projectUrl + "/rest/v1/ae_clients?" + emailQuery.toString(),
            serviceKey,
          );
          if (existing[0]?.id) {
            clientId = existing[0].id;
            inserted = true;
            createdClient = false;
          }
        }
        if (!inserted) throw new Error("client_registration_unavailable");
      }
    }
    if (!inserted) throw new Error("client_registration_unavailable");
  }

  const profileInsert = await postRow(
    projectUrl + "/rest/v1/ae_profiles",
    serviceKey,
    { user_id: user.id, role: "client", client_id: clientId },
  );
  if (!profileInsert.ok) {
    const detail = await profileInsert.text();
    const checkQuery = new URLSearchParams({
      select: "role,client_id",
      user_id: "eq." + String(user.id),
      limit: "1",
    });
    const concurrentProfile = await getRows<Profile>(
      projectUrl + "/rest/v1/ae_profiles?" + checkQuery.toString(),
      serviceKey,
    );
    if (concurrentProfile[0]?.role === "client" && concurrentProfile[0]?.client_id) {
      return concurrentProfile[0].client_id;
    }
    if (createdClient) {
      const deleteQuery = new URLSearchParams({ id: "eq." + clientId });
      await deleteRow(projectUrl + "/rest/v1/ae_clients?" + deleteQuery.toString(), serviceKey);
    }
    console.error("Self-signup profile insert failed:", profileInsert.status, detail.slice(0, 300));
    throw new Error("client_profile_creation_failed");
  }
  return clientId;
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

    let payload: {
      action?: unknown;
      method?: unknown;
      ref?: unknown;
      request_type?: unknown;
      amount?: unknown;
      name?: unknown;
      phone?: unknown;
    } = {};
    try {
      payload = await req.json();
    } catch {
      return json(400, { error: "invalid_request" }, origin);
    }
    const action = typeof payload.action === "string" ? payload.action : "";

    const profileQuery = new URLSearchParams({
      select: "role,client_id",
      user_id: "eq." + user.id,
      limit: "1",
    });
    let profiles = await getRows<Profile>(
      projectUrl + "/rest/v1/ae_profiles?" + profileQuery.toString(),
      serviceKey,
    );
    let profile = profiles[0];

    let clientId = "";
    if (action === "complete_signup") {
      clientId = await completeSignup(projectUrl, serviceKey, user, profile, payload);
      const recheck = await getRows<Profile>(
        projectUrl + "/rest/v1/ae_profiles?" + profileQuery.toString(),
        serviceKey,
      );
      profile = recheck[0];
    } else {
      if (!profile) return json(403, { error: "client_account_not_linked" }, origin);
      if (profile.role !== "client" || !profile.client_id) {
        return json(403, { error: profile.role === "admin" ? "admin_use_admin_console" : "client_profile_unavailable" }, origin);
      }
      clientId = profile.client_id;
    }
    if (!profile || profile.role !== "client" || profile.client_id !== clientId) {
      return json(403, { error: "client_profile_unavailable" }, origin);
    }

    const clientQuery = new URLSearchParams({
      select: "id,name,email,phone,plan,access,capital,status,win_rate,trades,pnl_today,joined,ticket,curve,updated_at,payment_method,payment_ref,payment_claimed_at",
      id: "eq." + clientId,
      limit: "1",
    });
    const clients = await getRows<ClientRow>(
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
    return json(200, { client, settings: settings[0], ...(action === "complete_signup" ? { signup_completed: true } : {}) }, origin);
  } catch (error) {
    const code = error instanceof Error ? error.message : "";
    const status = code === "email_verification_required" ? 403
      : code === "valid_name_required" || code === "invalid_phone" ? 400
      : code === "email_already_linked" ? 409
      : code === "admin_use_admin_console" ? 403
      : code === "client_profile_unavailable" ? 403
      : 500;
    const safeErrors = new Set([
      "email_verification_required",
      "valid_name_required",
      "invalid_phone",
      "email_already_linked",
      "admin_use_admin_console",
      "client_profile_unavailable",
      "client_registration_unavailable",
      "client_profile_creation_failed",
      "database_unavailable",
      "server_configuration_error",
    ]);
    console.error("Client dashboard auth error:", error);
    return json(status, { error: safeErrors.has(code) ? code : "dashboard_unavailable" }, origin);
  }
});
