export type TicketType = "e_ticket" | "physical_uncollected" | "physical_in_hand";
export type TicketStatus =
  | "registered"
  | "face_bound"
  | "listed"
  | "transfer_pending"
  | "owned"
  | "used"
  | "refunded";
export type ListingStatus = "active" | "reserved" | "locked" | "sold" | "cancelled";
export type TransferStatus = "pending" | "completed" | "expired" | "cancelled";
export type PaymentStatus = "held" | "released" | "refunded";
export type CaptureKind = "camera" | "demo";
export type AccountRole = "seller" | "buyer" | "gate_staff" | "admin";
export type DemoParty = "seller" | "buyer" | "gate_staff";

export type ProfileRow = {
  id: string;
  display_name: string;
  face_enrolled: boolean;
  role: AccountRole;
  is_demo: boolean;
  deactivated_at?: string | null;
};

export type GateScanRow = {
  id: string;
  ticket_id: string | null;
  presented_qr: string;
  scanner_id: string | null;
  result: "admitted" | "rejected";
  reason: string;
  face_check_passed: boolean;
  created_at: string;
};

export function homeFor(role?: AccountRole) {
  if (role === "admin") return "admin" as const;
  if (role === "gate_staff") return "liveGate" as const;
  return "arrival" as const;
}

export function roleLabel(role?: AccountRole, isDemo = false) {
  if (role === "admin") return "Admin";
  if (role === "gate_staff") return isDemo ? "Demo gate staff" : "Gate staff";
  if (role === "seller") return isDemo ? "Demo seller" : "Seller";
  if (role === "buyer") return isDemo ? "Demo buyer" : "Buyer";
  return "Account";
}

export type EventRow = {
  id: string;
  name: string;
  venue: string;
  location: string | null;
  starts_at: string;
  photo_url: string | null;
  primary_platform: string;
  backup_face_entry: boolean;
  face_value_hkd: number;
};

export type TicketRow = {
  id: string;
  event_id: string;
  owner_id: string;
  ticket_reference: string;
  ticket_type: TicketType;
  status: TicketStatus;
  section: string;
  row_label: string;
  seat: string;
  source: string;
  face_value_hkd: number;
  qr_token: string;
  qr_generation: number;
  event_name: string;
  venue: string;
  event_starts_at: string;
  photo_url: string | null;
  created_at: string;
};

export type ListingRow = {
  id: string;
  ticket_id: string;
  seller_id: string;
  seller_display_name: string;
  price_hkd: number;
  status: ListingStatus;
  created_at: string;
  tickets?: TicketRow | TicketRow[] | null;
};

export type TransferRow = {
  id: string;
  listing_id: string;
  ticket_id: string;
  seller_id: string;
  buyer_id: string;
  seller_display_name: string;
  buyer_display_name: string;
  window_seconds: number | null;
  window_expires_at: string | null;
  seller_face_verified_at: string | null;
  buyer_face_verified_at: string | null;
  seller_qr_at_start: string;
  revoked_seller_qr: string | null;
  buyer_qr_after: string | null;
  status: TransferStatus;
  created_at: string;
  completed_at: string | null;
};

export type PaymentRow = {
  id: string;
  transfer_id: string;
  listing_id: string;
  ticket_id: string;
  buyer_id: string;
  seller_id: string;
  ticket_price_hkd: number;
  buyer_fee_hkd: number;
  seller_fee_hkd: number;
  status: PaymentStatus;
  held_until: string;
  created_at: string;
  settled_at: string | null;
};

export type KioskLinkRow = {
  id: string;
  event_id: string;
  event_name: string;
  label: string;
  created_at: string;
  expires_at: string | null;
  revoked_at: string | null;
};

export type KioskSession = {
  event_id: string;
  event_name: string;
  venue: string;
  starts_at: string;
};

export type AdminUserRow = {
  id: string;
  display_name: string;
  role: AccountRole;
  is_demo: boolean;
  face_enrolled: boolean;
  deactivated_at: string | null;
  created_at: string;
};

export type FaceReviewRow = {
  id: string;
  ticket_id: string | null;
  event_id: string | null;
  user_id: string | null;
  capture_kind: CaptureKind;
  outcome: "pass" | "fail";
  purpose: string;
  r2_prefix: string;
  created_at: string;
  delete_after: string | null;
};

export type GateCheckResult = {
  result: "admitted" | "rejected";
  reason: string;
  face_check_passed: boolean;
  ticket_id?: string | null;
  status?: TicketStatus | null;
};

export const BUYER_FEE_HKD = 30;
export const SELLER_FEE_HKD = 0;

export function qrPayload(ticketId: string, token: string) {
  return `GP1.${ticketId}.${token}`;
}

export function ticketIdFromQr(payload: string) {
  const parts = payload.trim().split(".");
  if (parts.length < 3 || parts[0] !== "GP1" || !parts[1]) return null;
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(parts[1])) {
    return null;
  }
  return parts[1];
}

export function ticketTypeFromCase(ticketCase: 1 | 2 | 3): TicketType {
  if (ticketCase === 1) return "e_ticket";
  if (ticketCase === 2) return "physical_uncollected";
  return "physical_in_hand";
}

export function ticketCaseFromType(type: TicketType): 1 | 2 | 3 {
  if (type === "e_ticket") return 1;
  if (type === "physical_uncollected") return 2;
  return 3;
}

export function hoursUntil(iso: string) {
  return (new Date(iso).getTime() - Date.now()) / 36e5;
}

export function formatEventWhen(iso: string) {
  const date = new Date(iso);
  return date.toLocaleString("en-HK", {
    day: "2-digit",
    month: "short",
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
  });
}

export function statusLabel(status: TicketStatus) {
  switch (status) {
    case "registered":
      return "Registered · bind a face to use at the gate";
    case "face_bound":
      return "Face-bound · gate-ready";
    case "listed":
      return "Listed · HK$0 seller fee";
    case "transfer_pending":
      return "Transfer pending · live face check";
    case "owned":
      return "Owned · face-bound";
    case "used":
      return "Used at the gate";
    case "refunded":
      return "Refunded if entry fails";
    default:
      return status;
  }
}
