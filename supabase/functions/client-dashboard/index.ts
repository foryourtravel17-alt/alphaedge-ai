import { createClient } from "npm:@supabase/supabase-js@2.118.0";

const allowedOrigins = new Set([
  "https://alphaedge-ai-chi.vercel.app",
  "http://localhost:8000",
  "http://127.0.0.1:8000",
]);

const corsHeaders = (origin: string | null) => ({
  "Access-Control-Allow-Origin": origin && allowedOrigins.has(origin)
    ? origin
    : "https://alphaedge-ai-chi.vercel.app",
  "Access-Control-Allow-Headers": "authorization, apikey, content-type, x-client-info",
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
  const bytes = new TextEncoder().encode(value);
  const digest = await crypto.subtle.digest("SHA-256", bytes);
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, "0"))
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

  let payload: { id?: unknown; token?: unknown };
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

  const url = Deno.env.get("SUPABASE_URL");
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
  if (!url || !secretKey) {
    return json(500, { error: "server_configuration_error" }, origin);
  }

  try {
    const admin = createClient(url, secretKey, {
      auth: { autoRefreshToken: false, persistSession: false },
    });
    const tokenHash = await sha256Hex(token);
    const { data, error } = await admin
      .from("ae_clients")
      .select("id,name,phone,plan,access,capital,status,win_rate,trades,pnl_today,joined,ticket,curve,updated_at")
      .eq("id", id)
      .eq("access_token_hash", tokenHash)
      .maybeSingle();

    if (error) {
      console.error("Client lookup failed:", error.message);
      return json(503, { error: "dashboard_unavailable" }, origin);
    }
    if (!data) {
      return json(401, { error: "invalid_link" }, origin);
    }
    return json(200, { client: data }, origin);
  } catch (error) {
    console.error("Client dashboard error:", error);
    return json(500, { error: "dashboard_unavailable" }, origin);
  }
});
