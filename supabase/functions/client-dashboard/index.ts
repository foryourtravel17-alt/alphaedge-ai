// FILE: supabase/functions/client-dashboard/index.ts
const allowedOrigins = new Set([
  "https://alphaedge-ai-chi.vercel.app",
  "http://localhost:8000",
  "http://127.0.0.1:8000",
]);

const corsHeaders = (origin: string | null) => ({
  "Access-Control-Allow-Origin": origin && allowedOrigins.has(origin)
    ? origin
    : "https://alphaedge-ai-chi.vercel.app",
  "Access-Control-Allow-Headers": "apikey, content-type, x-client-info",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Vary": "Origin",
});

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

async function sha256Hex(value: string): Promise<string> {
  const digest = await crypto.subtle.digest(
    "SHA-256",
    new TextEncoder().encode(value),
  );
  return Array.from(new Uint8Array(digest))
    .map((byte) => byte.toString(16).padStart(2, "0"))
    .join("");
}

Deno.serve(async (req: Request) => {
  const origin = req.headers.get("origin");
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders(origin) });
  }
  if (req.method !== "POST") {
    return json(405, { error: "method_not_allowed" }, origin);
  }
  if (origin && !allowedOrigins.has(origin)) {
    return json(403, { error: "origin_not_allowed" }, origin);
  }

  let payload: { id?: unknown; token?: unknown; action?: unknown; method?: unknown; ref?: unknown };
  try {
    payload = await req.json();
  } catch {
    return json(400, { error: "invalid_request" }, origin);
  }

  const id = typeof payload.id === "string" ? payload.id.trim() : "";
  const token = typeof payload.token === "string" ? payload.token.trim() : "";
  if (!/^CL-[A-Z0-9-]{3,40}$/i.test(id) || token.length < 16 || token.length > 256) {
    return json(401, { error: "invalid_link" }, origin);
  }

  const projectUrl = Deno.env.get("SUPABASE_URL");
  const secretKeysRaw = Deno.env.get("SUPABASE_SECRET_KEYS");
  const legacySecret = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  let secretKey = legacySecret || "";

  if (secretKeysRaw) {
    try {
      const keys = JSON.parse(secretKeysRaw);
      secretKey = keys.default || secretKey;
    } catch {
      return json(500, { error: "server_configuration_error" }, origin);
    }
  }
  if (!projectUrl || !secretKey) {
    return json(500, { error: "server_configuration_error" }, origin);
  }

  try {
    const tokenHash = await sha256Hex(token);

    if (payload.action === "submit_payment") {
      const method = typeof payload.method === "string" ? payload.method.trim().toUpperCase() : "";
      const reference = typeof payload.ref === "string" ? payload.ref.trim() : "";
      if (!["UPI", "USDT"].includes(method) || reference.length < 3 || reference.length > 180) {
        return json(400, { error: "invalid_payment_reference" }, origin);
      }

      const updateQuery = new URLSearchParams({
        id: "eq." + id,
        access_token_hash: "eq." + tokenHash,
        select: "id",
      });
      const updateResponse = await fetch(
        projectUrl + "/rest/v1/ae_clients?" + updateQuery.toString(),
        {
          method: "PATCH",
          headers: {
            apikey: secretKey,
            "Content-Type": "application/json",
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
        const diagnostic = await updateResponse.text();
        console.error("Payment claim update failed:", updateResponse.status, diagnostic.slice(0, 300));
        return json(503, { error: "payment_submission_unavailable" }, origin);
      }
      const updatedRows = await updateResponse.json();
      if (!Array.isArray(updatedRows) || updatedRows.length !== 1) {
        return json(401, { error: "invalid_link" }, origin);
      }
      return json(200, { submitted: true }, origin);
    }

    const query = new URLSearchParams({
      select: "id,name,phone,plan,access,capital,status,win_rate,trades,pnl_today,joined,ticket,curve,updated_at,payment_method,payment_ref,payment_claimed_at",
      id: "eq." + id,
      access_token_hash: "eq." + tokenHash,
      limit: "1",
    });
    const response = await fetch(
      projectUrl + "/rest/v1/ae_clients?" + query.toString(),
      {
        method: "GET",
        headers: {
          // New Supabase secret keys belong in apikey only, never Authorization.
          apikey: secretKey,
          Accept: "application/json",
        },
        cache: "no-store",
      },
    );

    if (!response.ok) {
      const diagnostic = await response.text();
      console.error("Client lookup failed:", response.status, diagnostic.slice(0, 300));
      return json(503, { error: "dashboard_unavailable" }, origin);
    }

    const rows = await response.json();
    const client = Array.isArray(rows) ? rows[0] : null;
    if (!client) return json(401, { error: "invalid_link" }, origin);

    const settingsQuery = new URLSearchParams({
      select: "payments_enabled,upi_id,upi_name,qr_image_url,usdt_address,usdt_network,price_starter,updated_at",
      id: "eq.1",
      limit: "1",
    });
    const settingsResponse = await fetch(
      projectUrl + "/rest/v1/ae_settings?" + settingsQuery.toString(),
      {
        method: "GET",
        headers: {
          apikey: secretKey,
          Accept: "application/json",
        },
        cache: "no-store",
      },
    );

    if (!settingsResponse.ok) {
      const diagnostic = await settingsResponse.text();
      console.error("Payment settings lookup failed:", settingsResponse.status, diagnostic.slice(0, 300));
      return json(503, { error: "dashboard_unavailable" }, origin);
    }

    const settingsRows = await settingsResponse.json();
    const settings = Array.isArray(settingsRows) ? settingsRows[0] : null;
    if (!settings) return json(503, { error: "dashboard_unavailable" }, origin);

    return json(200, { client, settings });
  } catch (error) {
    console.error("Client dashboard error:", error);
    return json(500, { error: "dashboard_unavailable" }, origin);
  }
});
