import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { withSupabase } from "jsr:@supabase/server@^1";

const CLIENT_ID = 8800390353;
const REDIRECT_URI = "https://app142436382-login.tg.dev/tglogin";

console.info("telegram-auth function started");

export default {
  fetch: withSupabase(
    { auth: ["secret"] },
    async (req, ctx) => {
      if (req.method === "OPTIONS") {
        return new Response(null, {
          headers: {
            "Access-Control-Allow-Origin": "*",
            "Access-Control-Allow-Methods": "POST, OPTIONS",
            "Access-Control-Allow-Headers": "Content-Type, Authorization, apikey",
          },
        });
      }

      if (req.method !== "POST") {
        return Response.json({ error: "Method not allowed" }, { status: 405 });
      }

      try {
        const { code } = await req.json();
        if (!code) {
          return Response.json({ error: "Missing code" }, { status: 400 });
        }

        const clientSecret = Deno.env.get("TELEGRAM_CLIENT_SECRET");
        if (!clientSecret) {
          return Response.json({ error: "Server not configured" }, { status: 500 });
        }

        const tokenResp = await fetch("https://oauth.telegram.org/token", {
          method: "POST",
          headers: {
            "Content-Type": "application/x-www-form-urlencoded",
            Authorization: "Basic " + btoa(`${CLIENT_ID}:${clientSecret}`),
          },
          body: new URLSearchParams({
            grant_type: "authorization_code",
            code,
            redirect_uri: REDIRECT_URI,
            client_id: String(CLIENT_ID),
          }),
        });

        if (!tokenResp.ok) {
          const detail = await tokenResp.text();
          return Response.json({ error: "Token exchange failed", detail }, { status: 400 });
        }

        const tokens = await tokenResp.json();
        return Response.json({ id_token: tokens.id_token });
      } catch (err) {
        return Response.json({ error: err.message }, { status: 500 });
      }
    }
  ),
};
