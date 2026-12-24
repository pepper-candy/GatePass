import { AwsClient } from "https://esm.sh/aws4fetch@1.0.20";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.49.1";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  try {
    const body = (await req.json().catch(() => ({}))) as { review_id?: string; slot?: string };
    const reviewId = body.review_id?.trim();
    const slot = body.slot?.trim();
    if (!reviewId || !["start", "flash", "result"].includes(slot ?? "")) {
      return json({ error: "Missing review still" }, 400);
    }

    const url = Deno.env.get("SUPABASE_URL");
    const anon = Deno.env.get("SUPABASE_ANON_KEY") ?? Deno.env.get("SUPABASE_PUBLISHABLE_KEY");
    const service = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
    if (!url || !anon || !service) return json({ error: "Review URL is not configured" }, 500);

    const authHeader = req.headers.get("authorization") ?? "";
    const userClient = createClient(url, anon, {
      global: { headers: { Authorization: authHeader } },
      auth: { persistSession: false, autoRefreshToken: false },
    });
    const { data: userData } = await userClient.auth.getUser();
    if (!userData.user) return json({ error: "Admin only" }, 401);

    const admin = createClient(url, service, { auth: { persistSession: false, autoRefreshToken: false } });
    const { data: profile } = await admin.from("profiles").select("role").eq("id", userData.user.id).maybeSingle();
    if (profile?.role !== "admin") return json({ error: "Admin only" }, 403);

    const { data: review } = await admin.from("face_reviews").select("id, r2_prefix").eq("id", reviewId).maybeSingle();
    if (!review) return json({ error: "Review not found" }, 404);

    const accountId = Deno.env.get("R2_ACCOUNT_ID");
    const accessKey = Deno.env.get("R2_ACCESS_KEY_ID");
    const secret = Deno.env.get("R2_SECRET_ACCESS_KEY");
    const bucket = Deno.env.get("R2_BUCKET") || "gatepass";
    if (!accountId || !accessKey || !secret) return json({ error: "R2 is not configured on the function" }, 500);

    const key = `${review.r2_prefix || `reviews/${reviewId}/`}${slot}.jpg`;
    const r2 = new AwsClient({
      accessKeyId: accessKey,
      secretAccessKey: secret,
      service: "s3",
      region: "auto",
    });
    const signed = new Request(`https://${accountId}.r2.cloudflarestorage.com/${bucket}/${key}`, {
      method: "GET",
    });
    const urlOut = await r2.sign(signed, { aws: { signQuery: true } });
    const parsed = new URL(urlOut.url);
    parsed.searchParams.set("X-Amz-Expires", "120");
    return json({ url: urlOut.url });
  } catch (caught) {
    return json({ error: caught instanceof Error ? caught.message : "Could not sign this still" }, 500);
  }
});

function json(payload: unknown, status = 200) {
  return new Response(JSON.stringify(payload), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}
