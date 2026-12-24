import { AwsClient } from "https://esm.sh/aws4fetch@1.0.20";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.49.1";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type, x-review-id, x-review-slot, x-kiosk-token",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  try {
    const reviewId = req.headers.get("x-review-id")?.trim();
    const slot = req.headers.get("x-review-slot")?.trim();
    if (!reviewId || !["start", "flash", "result"].includes(slot ?? "")) {
      return json({ error: "Missing review still" }, 400);
    }

    const url = Deno.env.get("SUPABASE_URL");
    const anon = Deno.env.get("SUPABASE_ANON_KEY") ?? Deno.env.get("SUPABASE_PUBLISHABLE_KEY");
    const service = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
    if (!url || !anon || !service) return json({ error: "Review upload is not configured" }, 500);

    const authHeader = req.headers.get("authorization") ?? "";
    const userClient = createClient(url, anon, {
      global: { headers: { Authorization: authHeader } },
      auth: { persistSession: false, autoRefreshToken: false },
    });
    const { data: userData } = await userClient.auth.getUser();
    const admin = createClient(url, service, { auth: { persistSession: false, autoRefreshToken: false } });

    const { data: review, error } = await admin
      .from("face_reviews")
      .select("id, r2_prefix, user_id")
      .eq("id", reviewId)
      .maybeSingle();
    if (error || !review) return json({ error: "Review not found" }, 404);
    if (review.user_id && userData.user?.id && review.user_id !== userData.user.id) {
      const { data: profile } = await admin.from("profiles").select("role").eq("id", userData.user.id).maybeSingle();
      if (profile?.role !== "admin") return json({ error: "Not allowed to upload this still" }, 403);
    }

    const accountId = Deno.env.get("R2_ACCOUNT_ID");
    const accessKey = Deno.env.get("R2_ACCESS_KEY_ID");
    const secret = Deno.env.get("R2_SECRET_ACCESS_KEY");
    const bucket = Deno.env.get("R2_BUCKET") || "gatepass";
    if (!accountId || !accessKey || !secret) return json({ error: "R2 is not configured on the function" }, 500);

    const key = `${review.r2_prefix || `reviews/${reviewId}/`}${slot}.jpg`;
    const body = new Uint8Array(await req.arrayBuffer());
    const r2 = new AwsClient({
      accessKeyId: accessKey,
      secretAccessKey: secret,
      service: "s3",
      region: "auto",
    });
    const put = await r2.fetch(`https://${accountId}.r2.cloudflarestorage.com/${bucket}/${key}`, {
      method: "PUT",
      headers: { "content-type": "image/jpeg" },
      body,
    });
    if (!put.ok) {
      const text = await put.text();
      return json({ error: text.slice(0, 240) || "R2 upload failed" }, 502);
    }
    return json({ key });
  } catch (caught) {
    return json({ error: caught instanceof Error ? caught.message : "Upload failed" }, 500);
  }
});

function json(payload: unknown, status = 200) {
  return new Response(JSON.stringify(payload), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}
