import { createClient, type SupabaseClient } from "https://esm.sh/@supabase/supabase-js@2.49.1";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

type Party = "seller" | "buyer" | "gate_staff";

const DEMO: Record<Party, { email: string; name: string }> = {
  seller: { email: "demo-seller@gatepass.demo", name: "Demo seller" },
  buyer: { email: "demo-buyer@gatepass.demo", name: "Demo buyer" },
  gate_staff: { email: "demo-gate@gatepass.demo", name: "Demo gate staff" },
};

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  try {
    const body = (await req.json().catch(() => ({}))) as { party?: string };
    const party = (body.party ?? "seller") as Party;
    const spec = DEMO[party];
    if (!spec) {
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

    for (const [role, partySpec] of Object.entries(DEMO) as [Party, (typeof DEMO)[Party]][]) {
      await ensureDemoUser(admin, role, partySpec);
    }
    const user = await findUserByEmail(admin, spec.email);
    if (!user) {
      return json({ error: "Could not prepare the shared demo" }, 500);
    }
    const { data, error } = await admin.auth.admin.generateLink({
      type: "magiclink",
      email: spec.email,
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
      const otp = await admin.auth.verifyOtp({ type: "magiclink", email: spec.email, token: emailOtp });
      session = otp.data.session ?? null;
      verifyError = otp.error?.message ?? verifyError;
    }
    if (!session) {
      return json({ error: verifyError ?? "Could not start the shared demo" }, 400);
    }

    return json({
      party,
      email: spec.email,
      user_id: user.id,
      session: {
        access_token: session.access_token,
        refresh_token: session.refresh_token,
      },
    });
  } catch (caught) {
    const message = caught instanceof Error ? caught.message : "Demo session failed";
    return json({ error: message }, 500);
  }
});

async function ensureDemoUser(
  admin: SupabaseClient,
  role: Party,
  spec: { email: string; name: string },
) {
  const meta = { display_name: spec.name, role, is_demo: true };
  const existing = await findUserByEmail(admin, spec.email);
  const result = existing
    ? await admin.auth.admin.updateUserById(existing.id, {
        email_confirm: true,
        user_metadata: meta,
      })
    : await admin.auth.admin.createUser({
        email: spec.email,
        email_confirm: true,
        user_metadata: meta,
      });
  if (result.error || !result.data.user) {
    throw new Error(result.error?.message ?? `Could not prepare ${spec.email}`);
  }

  const user = result.data.user;
  const marked = await admin.rpc("gp_mark_demo_profile", {
    p_id: user.id,
    p_name: spec.name,
    p_role: role,
  });
  if (marked.error) {
    const fallback = await admin.from("profiles").upsert(
      {
        id: user.id,
        display_name: spec.name,
        role,
        is_demo: true,
      },
      { onConflict: "id" },
    );
    if (fallback.error) {
      throw new Error(
        [marked.error.message, fallback.error.message, fallback.error.code, fallback.error.details]
          .filter(Boolean)
          .join(" | "),
      );
    }
  }
  return user;
}

async function findUserByEmail(admin: SupabaseClient, email: string) {
  const target = email.toLowerCase();
  for (let page = 1; page <= 5; page += 1) {
    const { data, error } = await admin.auth.admin.listUsers({ page, perPage: 200 });
    if (error) throw new Error(error.message);
    const found = data.users.find((user) => user.email?.toLowerCase() === target);
    if (found) return found;
    if (data.users.length < 200) return null;
  }
  return null;
}

function json(payload: unknown, status = 200) {
  return new Response(JSON.stringify(payload), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}
