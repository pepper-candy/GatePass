import { createClient } from "https://esm.sh/@supabase/supabase-js@2.49.1";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

const DEMO_EMAIL: Record<string, string> = {
  seller: "demo-seller@gatepass.demo",
  buyer: "demo-buyer@gatepass.demo",
  gate_staff: "demo-gate@gatepass.demo",
};

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  try {
    const body = (await req.json().catch(() => ({}))) as { party?: string };
    const party = body.party ?? "seller";
    const email = DEMO_EMAIL[party];
    if (!email) {
      return json({ error: "Unknown demo party" }, 400);
    }

    const url = Deno.env.get("SUPABASE_URL");
    const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
    if (!url || !serviceKey) {
      return json({ error: "Demo session is not configured on the server" }, 500);
    }

    const admin = createClient(url, serviceKey, {
      auth: { autoRefreshToken: false, persistSession: false },
    });

    const { data, error } = await admin.auth.admin.generateLink({
      type: "magiclink",
      email,
    });
    const hashedToken = data?.properties?.hashed_token;
    const emailOtp = data?.properties?.email_otp;
    if (error || (!hashedToken && !emailOtp)) {
      return json({ error: error?.message ?? "Could not start the shared demo" }, 400);
    }

    let session = null;
    let verifyError: string | undefined;

    if (hashedToken) {
      const hashed = await admin.auth.verifyOtp({ type: "magiclink", token_hash: hashedToken });
      session = hashed.data.session ?? null;
      verifyError = hashed.error?.message;
    }
    if (!session && emailOtp) {
      const otp = await admin.auth.verifyOtp({ type: "magiclink", email, token: emailOtp });
      session = otp.data.session ?? null;
      verifyError = otp.error?.message ?? verifyError;
    }
    if (!session) {
      return json({ error: verifyError ?? "Could not start the shared demo" }, 400);
    }

    return json({
      access_token: session.access_token,
      refresh_token: session.refresh_token,
      party,
      email,
    });
  } catch (caught) {
    const message = caught instanceof Error ? caught.message : "Demo session failed";
    return json({ error: message }, 500);
  }
});

function json(payload: unknown, status = 200) {
  return new Response(JSON.stringify(payload), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}
