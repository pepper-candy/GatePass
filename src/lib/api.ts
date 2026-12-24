import type { ReviewStills } from "./face";
import { supabase, supabasePublishableKey, supabaseUrl } from "./supabase";
import type {
  AccountRole,
  AdminUserRow,
  CaptureKind,
  DemoParty,
  EventRow,
  FaceReviewRow,
  GateCheckResult,
  GateScanRow,
  KioskLinkRow,
  KioskSession,
  ListingRow,
  PaymentRow,
  PaymentStatus,
  ProfileRow,
  TicketRow,
  TicketType,
  TransferRow,
} from "./types";

function asError(error: { message: string } | null, fallback: string) {
  if (!error) return fallback;
  return error.message.replace(/^.*error:\s*/i, "").replace(/^[A-Z_]+:\s*/, "");
}

async function functionErrorMessage(error: { message: string; context?: unknown }) {
  const context = error.context as { json?: () => Promise<unknown>; text?: () => Promise<string> } | undefined;
  try {
    const body = typeof context?.json === "function" ? await context.json() : null;
    if (body && typeof body === "object" && "error" in body && typeof body.error === "string" && body.error) {
      return body.error;
    }
  } catch {
    /* ignore */
  }
  try {
    const text = typeof context?.text === "function" ? await context.text() : "";
    if (text) {
      const parsed = JSON.parse(text) as { error?: string; msg?: string };
      return parsed.error || parsed.msg || text.slice(0, 240);
    }
  } catch {
    /* ignore */
  }
  return "";
}

function one<T>(value: T | T[] | null | undefined): T | null {
  if (!value) return null;
  return Array.isArray(value) ? (value[0] ?? null) : value;
}

export async function loadProfile(userId: string) {
  const { data, error } = await supabase
    .from("profiles")
    .select("id, display_name, face_enrolled, role, is_demo, deactivated_at")
    .eq("id", userId)
    .maybeSingle();
  if (error) throw new Error(asError(error, "Could not load profile"));
  return data as ProfileRow | null;
}

export async function updateDisplayName(displayName: string) {
  const { data: sessionData } = await supabase.auth.getUser();
  const user = sessionData.user;
  if (!user) throw new Error("Sign in required");
  const { error } = await supabase
    .from("profiles")
    .update({ display_name: displayName.trim() })
    .eq("id", user.id);
  if (error) throw new Error(asError(error, "Could not update name"));
}

export async function loadEvents() {
  const { data, error } = await supabase
    .from("events")
    .select(
      "id, name, venue, location, starts_at, photo_url, primary_platform, backup_face_entry, face_value_hkd",
    )
    .order("starts_at", { ascending: true });
  if (error) throw new Error(asError(error, "Could not load events"));
  return (data ?? []) as EventRow[];
}

export async function loadMyTickets(userId: string) {
  const { data, error } = await supabase
    .from("tickets")
    .select(
      "id, event_id, owner_id, ticket_reference, ticket_type, status, section, row_label, seat, source, face_value_hkd, qr_token, qr_generation, event_name, venue, event_starts_at, photo_url, created_at",
    )
    .eq("owner_id", userId)
    .order("created_at", { ascending: false });
  if (error) throw new Error(asError(error, "Could not load tickets"));
  return (data ?? []) as TicketRow[];
}

export async function loadTicket(ticketId: string) {
  const { data, error } = await supabase
    .from("tickets")
    .select(
      "id, event_id, owner_id, ticket_reference, ticket_type, status, section, row_label, seat, source, face_value_hkd, qr_token, qr_generation, event_name, venue, event_starts_at, photo_url, created_at",
    )
    .eq("id", ticketId)
    .maybeSingle();
  if (error) throw new Error(asError(error, "Could not load ticket"));
  return data as TicketRow | null;
}

export async function loadMarketplace() {
  const { data, error } = await supabase
    .from("listings")
    .select(
      "id, ticket_id, seller_id, seller_display_name, price_hkd, status, created_at, tickets (id, event_id, owner_id, ticket_reference, ticket_type, status, section, row_label, seat, source, face_value_hkd, qr_token, qr_generation, event_name, venue, event_starts_at, photo_url, created_at)",
    )
    .in("status", ["active", "reserved", "locked"])
    .order("created_at", { ascending: false });
  if (error) throw new Error(asError(error, "Could not load listings"));
  return ((data ?? []) as ListingRow[]).map((listing) => ({
    ...listing,
    tickets: one(listing.tickets),
  }));
}

export async function loadMyTransfers() {
  const { data, error } = await supabase
    .from("transfers")
    .select(
      "id, listing_id, ticket_id, seller_id, buyer_id, seller_display_name, buyer_display_name, window_seconds, window_expires_at, seller_face_verified_at, buyer_face_verified_at, seller_qr_at_start, revoked_seller_qr, buyer_qr_after, status, created_at, completed_at",
    )
    .order("created_at", { ascending: false });
  if (error) throw new Error(asError(error, "Could not load transfers"));
  return (data ?? []) as TransferRow[];
}

export async function loadMyPayments() {
  const { data, error } = await supabase
    .from("payments")
    .select(
      "id, transfer_id, listing_id, ticket_id, buyer_id, seller_id, ticket_price_hkd, buyer_fee_hkd, seller_fee_hkd, status, held_until, created_at, settled_at",
    )
    .order("created_at", { ascending: false });
  if (error) throw new Error(asError(error, "Could not load payments"));
  return (data ?? []) as PaymentRow[];
}

export async function registerTicket(input: {
  eventName: string;
  venue: string;
  startsAt: string;
  section: string;
  row: string;
  seat: string;
  ticketType: TicketType;
  ticketReference: string;
  source: string;
  faceValue: number;
}) {
  const { data, error } = await supabase.rpc("gp_register_ticket", {
    p_event_name: input.eventName,
    p_venue: input.venue,
    p_starts_at: input.startsAt,
    p_section: input.section,
    p_row: input.row,
    p_seat: input.seat,
    p_ticket_type: input.ticketType,
    p_ticket_reference: input.ticketReference,
    p_source: input.source,
    p_face_value: input.faceValue,
  });
  if (error) throw new Error(asError(error, "Could not register this ticket"));
  return data as TicketRow;
}

export async function bindFace(input: {
  ticketId: string;
  consent: boolean;
  captureKind: CaptureKind;
  derivedReference: string;
  embedding?: number[];
}) {
  const payload: Record<string, unknown> = {
    p_ticket_id: input.ticketId,
    p_consent: input.consent,
    p_capture_kind: input.captureKind,
    p_derived_reference: input.derivedReference,
  };
  if (input.embedding) payload.p_embedding = input.embedding;
  const { data, error } = await supabase.rpc("gp_bind_face", payload);
  if (error) throw new Error(asError(error, "Could not bind a face"));
  return data as TicketRow;
}

export async function listTicket(ticketId: string, priceHkd: number) {
  const { data, error } = await supabase.rpc("gp_list_ticket", {
    p_ticket_id: ticketId,
    p_price_hkd: priceHkd,
  });
  if (error) throw new Error(asError(error, "Could not list this ticket"));
  return data as ListingRow;
}

export async function reserveAndPay(listingId: string) {
  const { data, error } = await supabase.rpc("gp_reserve_and_pay", {
    p_listing_id: listingId,
  });
  if (error) throw new Error(asError(error, "Could not complete the simulated payment"));
  return data as { transfer: TransferRow; payment: PaymentRow };
}

export async function transferFaceCheck(input: {
  transferId: string;
  consent: boolean;
  captureKind: CaptureKind;
  derivedReference: string;
  embedding?: number[];
}) {
  const payload: Record<string, unknown> = {
    p_transfer_id: input.transferId,
    p_consent: input.consent,
    p_capture_kind: input.captureKind,
    p_derived_reference: input.derivedReference,
  };
  if (input.embedding) payload.p_embedding = input.embedding;
  const { data, error } = await supabase.rpc("gp_transfer_face_check", payload);
  if (error) throw new Error(asError(error, "Face check failed"));
  return data as { role: "seller" | "buyer"; transfer: TransferRow };
}

export async function createFaceReview(input: {
  ticketId?: string | null;
  eventId?: string | null;
  captureKind: CaptureKind;
  outcome: "pass" | "fail";
  purpose: string;
  kioskToken?: string;
}) {
  const payload: Record<string, unknown> = {
    p_ticket_id: input.ticketId ?? null,
    p_event_id: input.eventId ?? null,
    p_capture_kind: input.captureKind,
    p_outcome: input.outcome,
    p_purpose: input.purpose,
  };
  if (input.kioskToken) payload.p_kiosk_token = input.kioskToken;
  const { data, error } = await supabase.rpc("gp_create_face_review", payload);
  if (error) throw new Error(asError(error, "Could not start a review record"));
  const row = (typeof data === "string" ? JSON.parse(data) : data) as { id?: string; r2_prefix?: string } | null;
  if (!row?.id) throw new Error("Could not start a review record");
  return row as { id: string; r2_prefix: string };
}

export async function expireTransfer(transferId: string) {
  const { data, error } = await supabase.rpc("gp_expire_transfer", {
    p_transfer_id: transferId,
  });
  if (error) throw new Error(asError(error, "Could not expire this transfer"));
  return data as { transfer: TransferRow; payment_status?: string };
}

export async function simulateWindowExpiry(transferId: string) {
  const { data, error } = await supabase.rpc("gp_simulate_window_expiry", {
    p_transfer_id: transferId,
  });
  if (error) throw new Error(asError(error, "Could not simulate expiry"));
  return data as { transfer: TransferRow; payment_status?: string };
}

export async function gateCheck(input: {
  qrPayload: string;
  consent: boolean;
  captureKind: CaptureKind;
  derivedReference: string;
  kioskToken?: string;
  embedding?: number[];
}) {
  const payload: Record<string, unknown> = {
    p_qr_payload: input.qrPayload,
    p_consent: input.consent,
    p_capture_kind: input.captureKind,
    p_derived_reference: input.derivedReference,
    p_kiosk_token: input.kioskToken ?? null,
  };
  if (input.embedding) payload.p_embedding = input.embedding;
  const { data, error } = await supabase.rpc("gp_gate_check", payload);
  if (error) throw new Error(asError(error, "Gate check failed"));
  return data as GateCheckResult;
}

export async function resolveKiosk(token: string) {
  const { data, error } = await supabase.rpc("gp_resolve_kiosk", { p_token: token });
  if (error) throw new Error(asError(error, "This kiosk link is not valid"));
  return data as KioskSession;
}

export async function simulate24hAfterShow(ticketId: string) {
  const { data, error } = await supabase.rpc("gp_simulate_24h_after_show", {
    p_ticket_id: ticketId,
  });
  if (error) throw new Error(asError(error, "Could not settle this payment"));
  return data as { payment: PaymentRow; entry: string; note: string };
}

export async function loadGateScans() {
  const { data, error } = await supabase
    .from("gate_scans")
    .select(
      "id, ticket_id, presented_qr, scanner_id, result, reason, face_check_passed, created_at",
    )
    .order("created_at", { ascending: false })
    .limit(40);
  if (error) throw new Error(asError(error, "Could not load scan history"));
  return (data ?? []) as GateScanRow[];
}

export async function signUp(
  email: string,
  password: string,
  displayName: string,
  role: AccountRole,
) {
  if (role !== "seller" && role !== "buyer") {
    throw new Error("Choose seller or buyer. Admin is login-only.");
  }
  const { data, error } = await supabase.auth.signUp({
    email: email.trim(),
    password,
    options: { data: { display_name: displayName.trim(), role } },
  });
  if (error) throw new Error(asError(error, "Could not create this account"));
  return data;
}

export async function enterDemo(party: DemoParty) {
  const { data, error } = await supabase.functions.invoke("demo-session", {
    body: { party },
  });
  if (error) {
    const fromBody = await functionErrorMessage(error);
    const raw = fromBody || asError(error, "Could not open the shared demo");
    throw new Error(
      /failed to send|fetch|cors/i.test(raw)
        ? "Shared demo needs the demo-session Edge Function deployed on this Supabase project."
        : raw,
    );
  }
  const payload = data as {
    access_token?: string;
    refresh_token?: string;
    hashed_token?: string;
    error?: string;
    session?: { access_token?: string; refresh_token?: string };
  };
  if (payload?.error) {
    throw new Error(payload.error);
  }
  const accessToken = payload?.session?.access_token || payload?.access_token;
  const refreshToken = payload?.session?.refresh_token || payload?.refresh_token;
  if (accessToken && refreshToken) {
    const sessioned = await supabase.auth.setSession({
      access_token: accessToken,
      refresh_token: refreshToken,
    });
    if (sessioned.error) throw new Error(asError(sessioned.error, "Could not enter the shared demo"));
    return sessioned.data;
  }
  if (!payload?.hashed_token) {
    throw new Error("Could not open the shared demo");
  }
  const verified = await supabase.auth.verifyOtp({
    type: "magiclink",
    token_hash: payload.hashed_token,
  });
  if (verified.error) throw new Error(asError(verified.error, "Could not enter the shared demo"));
  return verified.data;
}

export async function signIn(email: string, password: string) {
  const { data, error } = await supabase.auth.signInWithPassword({
    email: email.trim(),
    password,
  });
  if (error) throw new Error(asError(error, "Could not sign in"));
  if (data.user) {
    const profile = await loadProfile(data.user.id);
    if (profile?.deactivated_at) {
      await signOut();
      throw new Error("This account is deactivated");
    }
  }
  return data;
}

export async function signOut() {
  const { error } = await supabase.auth.signOut();
  if (error) throw new Error(asError(error, "Could not sign out"));
}

export async function adminUpsertEvent(input: {
  id?: string | null;
  name: string;
  venue: string;
  location: string;
  startsAt: string;
  photoUrl: string;
  primaryPlatform: string;
  backupFaceEntry: boolean;
  faceValueHkd: number;
}) {
  const { data, error } = await supabase.rpc("gp_admin_upsert_event", {
    p_id: input.id ?? null,
    p_name: input.name,
    p_venue: input.venue,
    p_location: input.location,
    p_starts_at: input.startsAt,
    p_photo_url: input.photoUrl,
    p_primary_platform: input.primaryPlatform,
    p_backup_face_entry: input.backupFaceEntry,
    p_face_value_hkd: input.faceValueHkd,
  });
  if (error) throw new Error(asError(error, "Could not save this event"));
  return data as EventRow;
}

export async function adminMintKiosk(eventId: string, label = "") {
  const { data, error } = await supabase.rpc("gp_admin_mint_kiosk", {
    p_event_id: eventId,
    p_label: label,
  });
  if (error) throw new Error(asError(error, "Could not mint a kiosk link"));
  return data as { id: string; event_id: string; label: string; token: string; created_at: string };
}

export async function adminRevokeKiosk(id: string) {
  const { error } = await supabase.rpc("gp_admin_revoke_kiosk", { p_id: id });
  if (error) throw new Error(asError(error, "Could not revoke this kiosk link"));
}

export async function adminListKioskLinks() {
  const { data, error } = await supabase.rpc("gp_admin_list_kiosk_links");
  if (error) throw new Error(asError(error, "Could not load kiosk links"));
  return (data ?? []) as KioskLinkRow[];
}

export async function adminListUsers() {
  const { data, error } = await supabase.rpc("gp_admin_list_users");
  if (error) throw new Error(asError(error, "Could not load users"));
  return (data ?? []) as AdminUserRow[];
}

export async function adminSetUserActive(userId: string, active: boolean) {
  const { error } = await supabase.rpc("gp_admin_set_user_active", {
    p_user_id: userId,
    p_active: active,
  });
  if (error) throw new Error(asError(error, "Could not update this user"));
}

export async function adminListTickets() {
  const { data, error } = await supabase.rpc("gp_admin_list_tickets");
  if (error) throw new Error(asError(error, "Could not load tickets"));
  return (data ?? []) as TicketRow[];
}

export async function adminRevokeTicket(ticketId: string) {
  const { error } = await supabase.rpc("gp_admin_revoke_ticket", { p_ticket_id: ticketId });
  if (error) throw new Error(asError(error, "Could not revoke this ticket"));
}

export async function adminListListings() {
  const { data, error } = await supabase.rpc("gp_admin_list_listings");
  if (error) throw new Error(asError(error, "Could not load listings"));
  return (data ?? []) as ListingRow[];
}

export async function adminCancelListing(listingId: string) {
  const { error } = await supabase.rpc("gp_admin_cancel_listing", { p_listing_id: listingId });
  if (error) throw new Error(asError(error, "Could not cancel this listing"));
}

export async function adminListPayments() {
  const { data, error } = await supabase.rpc("gp_admin_list_payments");
  if (error) throw new Error(asError(error, "Could not load payments"));
  return (data ?? []) as PaymentRow[];
}

export async function adminSetPayment(paymentId: string, status: PaymentStatus) {
  const { error } = await supabase.rpc("gp_admin_set_payment", {
    p_payment_id: paymentId,
    p_status: status,
  });
  if (error) throw new Error(asError(error, "Could not update this payment"));
}

export async function adminListScans() {
  const { data, error } = await supabase.rpc("gp_admin_list_scans");
  if (error) throw new Error(asError(error, "Could not load gate scans"));
  return (data ?? []) as GateScanRow[];
}

export async function adminListReviews() {
  const { data, error } = await supabase.rpc("gp_admin_list_reviews");
  if (error) throw new Error(asError(error, "Could not load review snapshots"));
  return (data ?? []) as FaceReviewRow[];
}

export async function reviewUpload(input: {
  reviewId: string;
  slot: "start" | "flash" | "result";
  blob: Blob;
  kioskToken?: string;
}) {
  if (!supabaseUrl || !supabasePublishableKey) {
    throw new Error("Could not upload review stills");
  }
  const { data: sessionData } = await supabase.auth.getSession();
  const token = sessionData.session?.access_token || supabasePublishableKey;
  const headers: Record<string, string> = {
    apikey: supabasePublishableKey,
    authorization: `Bearer ${token}`,
    "content-type": input.blob.type || "image/jpeg",
    "x-review-id": input.reviewId,
    "x-review-slot": input.slot,
  };
  if (input.kioskToken) headers["x-kiosk-token"] = input.kioskToken;
  const response = await fetch(`${supabaseUrl}/functions/v1/review-upload`, {
    method: "POST",
    headers,
    body: input.blob,
  });
  const payload = (await response.json().catch(() => ({}))) as { key?: string; error?: string };
  if (!response.ok || payload.error) {
    throw new Error(payload.error || "Could not upload review stills");
  }
  return payload as { key: string };
}

export function reviewSaveError(caught: unknown) {
  const detail = caught instanceof Error ? caught.message.replace(/\s+/g, " ").slice(0, 140) : "";
  return detail ? `Review snapshots could not be saved. ${detail}` : "Review snapshots could not be saved.";
}

export async function saveReviewStills(input: {
  ticketId?: string | null;
  eventId?: string | null;
  captureKind: CaptureKind;
  outcome: "pass" | "fail";
  purpose: string;
  kioskToken?: string;
  stills?: ReviewStills;
}) {
  const created = await createFaceReview(input);
  const slots = [
    ["start", input.stills?.start],
    ["flash", input.stills?.flash],
    ["result", input.stills?.result],
  ] as const;
  for (const [slot, blob] of slots) {
    if (!blob) continue;
    await reviewUpload({ reviewId: created.id, slot, blob, kioskToken: input.kioskToken });
  }
  return created;
}

export async function reviewUrl(reviewId: string, slot: "start" | "flash" | "result") {
  const { data, error } = await supabase.functions.invoke("review-url", {
    body: { review_id: reviewId, slot },
  });
  if (error) {
    const fromBody = await functionErrorMessage(error);
    throw new Error(fromBody || asError(error, "Could not open this still"));
  }
  const payload = data as { url?: string; error?: string };
  if (payload?.error || !payload?.url) throw new Error(payload?.error || "Could not open this still");
  return payload.url;
}
