import { serve } from "https://deno.land/std@0.168.0/http/server.ts";

import { corsFor, requireUser } from "../_shared/auth.ts";

// Devolve um token de acesso do Google Drive renovado no servidor com um refresh token guardado
// nos secrets da função. Assim a equipe não precisa logar com o e-mail do Google a cada hora.
//
// Secrets necessários (supabase secrets set ...):
//   GOOGLE_OAUTH_CLIENT_ID, GOOGLE_OAUTH_CLIENT_SECRET, GOOGLE_OAUTH_REFRESH_TOKEN

let cached: { token: string; exp: number } | null = null;

serve(async (req) => {
  const corsHeaders = corsFor(req);
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });

  const json = (body: unknown, status = 200) =>
    new Response(JSON.stringify(body), { status, headers: { ...corsHeaders, "Content-Type": "application/json" } });

  try {
    const denied = await requireUser(req, corsHeaders);
    if (denied) return denied;

    // Reaproveita o token por ~50 min (os do Google duram 60)
    if (cached && cached.exp > Date.now() + 5 * 60 * 1000) {
      return json({ access_token: cached.token, expires_at: cached.exp });
    }

    const clientId = Deno.env.get("GOOGLE_OAUTH_CLIENT_ID");
    const clientSecret = Deno.env.get("GOOGLE_OAUTH_CLIENT_SECRET");
    const refreshToken = Deno.env.get("GOOGLE_OAUTH_REFRESH_TOKEN");
    if (!clientId || !clientSecret || !refreshToken) {
      return json({ error: "Login do Drive no servidor não configurado." }, 501);
    }

    const res = await fetch("https://oauth2.googleapis.com/token", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        grant_type: "refresh_token",
        refresh_token: refreshToken,
        client_id: clientId,
        client_secret: clientSecret,
      }),
    });
    const data = await res.json();
    if (!data.access_token) {
      console.error("drive-token: Google recusou a renovação", data.error);
      return json({ error: "O Google recusou a renovação do acesso.", detail: data.error }, 502);
    }

    cached = { token: data.access_token, exp: Date.now() + (data.expires_in || 3600) * 1000 };
    return json({ access_token: cached.token, expires_at: cached.exp });
  } catch (error: any) {
    console.error("drive-token error:", error);
    return json({ error: "Falha ao renovar o acesso ao Drive." }, 500);
  }
});
