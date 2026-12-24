import { FormEvent, useEffect, useMemo, useState } from "react";
import * as api from "../lib/api";
import {
  formatEventWhen,
  roleLabel,
  type EventRow,
  type FaceReviewRow,
  type GateScanRow,
  type KioskLinkRow,
  type ListingRow,
  type PaymentRow,
  type TicketRow,
  type AdminUserRow,
} from "../lib/types";
import { ArrowIcon, LiveFlowHeader, LoadingBlock, StatusBanner } from "../ui/chrome";

type AdminTab =
  | "events"
  | "kiosk"
  | "users"
  | "tickets"
  | "listings"
  | "payments"
  | "scans"
  | "reviews";

const TABS: Array<{ id: AdminTab; label: string }> = [
  { id: "events", label: "Events" },
  { id: "kiosk", label: "Kiosk links" },
  { id: "users", label: "Users" },
  { id: "tickets", label: "Tickets" },
  { id: "listings", label: "Listings" },
  { id: "payments", label: "Payments" },
  { id: "scans", label: "Scans" },
  { id: "reviews", label: "Review snapshots" },
];

export function AdminConsole({
  onAccount,
  onHome,
}: {
  onAccount: () => void;
  onHome: () => void;
}) {
  const [tab, setTab] = useState<AdminTab>("events");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [events, setEvents] = useState<EventRow[]>([]);
  const [links, setLinks] = useState<KioskLinkRow[]>([]);
  const [users, setUsers] = useState<AdminUserRow[]>([]);
  const [tickets, setTickets] = useState<TicketRow[]>([]);
  const [listings, setListings] = useState<ListingRow[]>([]);
  const [payments, setPayments] = useState<PaymentRow[]>([]);
  const [scans, setScans] = useState<GateScanRow[]>([]);
  const [reviews, setReviews] = useState<FaceReviewRow[]>([]);
  const [mintedUrl, setMintedUrl] = useState("");

  async function reload() {
    setBusy(true);
    setError("");
    try {
      const [nextEvents, nextLinks, nextUsers, nextTickets, nextListings, nextPayments, nextScans] =
        await Promise.all([
          api.loadEvents(),
          api.adminListKioskLinks(),
          api.adminListUsers(),
          api.adminListTickets(),
          api.adminListListings(),
          api.adminListPayments(),
          api.adminListScans(),
        ]);
      setEvents(nextEvents);
      setLinks(nextLinks);
      setUsers(nextUsers);
      setTickets(nextTickets);
      setListings(nextListings);
      setPayments(nextPayments);
      setScans(nextScans);
      try {
        setReviews(await api.adminListReviews());
      } catch {
        setReviews([]);
      }
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Could not load the admin console");
    } finally {
      setBusy(false);
    }
  }

  useEffect(() => {
    void reload();
  }, []);

  function flash(message: string) {
    setNotice(message);
    window.setTimeout(() => setNotice(""), 2800);
  }

  return (
    <div className="screen admin-screen">
      <LiveFlowHeader title="Admin" onBack={onHome} onHome={onAccount} />
      <main className="admin-main">
        <p className="eyebrow">LOGIN-ONLY OPERATOR</p>
        <h1>Events, kiosk links, and live rows.</h1>
        <p className="admin-lede">
          One admin does everything for now. Events can also be inserted from the Supabase SQL
          editor. Public sign-up never creates this role.
        </p>
        <div className="admin-tabs" role="tablist">
          {TABS.map((item) => (
            <button
              key={item.id}
              type="button"
              role="tab"
              aria-selected={tab === item.id}
              className={tab === item.id ? "is-on" : ""}
              onClick={() => setTab(item.id)}
            >
              {item.label}
            </button>
          ))}
        </div>
        {error && <StatusBanner tone="error">{error}</StatusBanner>}
        {notice && <StatusBanner tone="ok">{notice}</StatusBanner>}
        {busy && !events.length ? (
          <LoadingBlock label="Loading admin…" />
        ) : (
          <>
            {tab === "events" && (
              <EventsPanel
                events={events}
                onSaved={async () => {
                  await reload();
                  flash("Event saved");
                }}
              />
            )}
            {tab === "kiosk" && (
              <KioskPanel
                events={events}
                links={links}
                mintedUrl={mintedUrl}
                onMinted={(url) => {
                  setMintedUrl(url);
                  flash("Copy this kiosk URL now. The token is shown once.");
                  void reload();
                }}
                onRevoked={async () => {
                  await reload();
                  flash("Kiosk link revoked");
                }}
              />
            )}
            {tab === "users" && (
              <UsersPanel
                users={users}
                onToggle={async (user, active) => {
                  await api.adminSetUserActive(user.id, active);
                  await reload();
                  flash(active ? "User reactivated" : "User deactivated");
                }}
              />
            )}
            {tab === "tickets" && (
              <TicketsPanel
                tickets={tickets}
                onRevoke={async (ticket) => {
                  await api.adminRevokeTicket(ticket.id);
                  await reload();
                  flash("Ticket QR revoked and marked used");
                }}
              />
            )}
            {tab === "listings" && (
              <ListingsPanel
                listings={listings}
                onCancel={async (listing) => {
                  await api.adminCancelListing(listing.id);
                  await reload();
                  flash("Listing cancelled");
                }}
              />
            )}
            {tab === "payments" && (
              <PaymentsPanel
                payments={payments}
                onSet={async (payment, status) => {
                  await api.adminSetPayment(payment.id, status);
                  await reload();
                  flash(status === "released" ? "Payout released" : "Payment refunded");
                }}
              />
            )}
            {tab === "scans" && <ScansPanel scans={scans} />}
            {tab === "reviews" && <ReviewsPanel reviews={reviews} />}
          </>
        )}
      </main>
    </div>
  );
}

function EventsPanel({
  events,
  onSaved,
}: {
  events: EventRow[];
  onSaved: () => Promise<void>;
}) {
  const [editing, setEditing] = useState<EventRow | null>(null);
  const [name, setName] = useState("");
  const [venue, setVenue] = useState("");
  const [location, setLocation] = useState("");
  const [startsAt, setStartsAt] = useState("");
  const [photoUrl, setPhotoUrl] = useState("");
  const [platform, setPlatform] = useState("External");
  const [faceValue, setFaceValue] = useState("880");
  const [backup, setBackup] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  function fill(event?: EventRow | null) {
    setEditing(event ?? null);
    setName(event?.name ?? "");
    setVenue(event?.venue ?? "");
    setLocation(event?.location ?? "");
    setStartsAt(event ? toLocalInput(event.starts_at) : "");
    setPhotoUrl(event?.photo_url ?? "");
    setPlatform(event?.primary_platform ?? "External");
    setFaceValue(String(event?.face_value_hkd ?? 880));
    setBackup(event?.backup_face_entry ?? false);
  }

  async function submit(form: FormEvent) {
    form.preventDefault();
    setBusy(true);
    setError("");
    try {
      await api.adminUpsertEvent({
        id: editing?.id ?? null,
        name,
        venue,
        location,
        startsAt: new Date(startsAt).toISOString(),
        photoUrl,
        primaryPlatform: platform,
        backupFaceEntry: backup,
        faceValueHkd: Number(faceValue) || 0,
      });
      fill(null);
      await onSaved();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Could not save");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="admin-grid">
      <form className="admin-card" onSubmit={submit}>
        <strong>{editing ? "Edit event" : "New event"}</strong>
        <label>
          Name
          <input required value={name} onChange={(event) => setName(event.target.value)} />
        </label>
        <label>
          Venue
          <input required value={venue} onChange={(event) => setVenue(event.target.value)} />
        </label>
        <label>
          Location
          <input value={location} onChange={(event) => setLocation(event.target.value)} />
        </label>
        <label>
          Starts at
          <input
            type="datetime-local"
            required
            value={startsAt}
            onChange={(event) => setStartsAt(event.target.value)}
          />
        </label>
        <label>
          Photo URL
          <input value={photoUrl} onChange={(event) => setPhotoUrl(event.target.value)} />
        </label>
        <label>
          Primary platform
          <input value={platform} onChange={(event) => setPlatform(event.target.value)} />
        </label>
        <label>
          Face value HKD
          <input value={faceValue} onChange={(event) => setFaceValue(event.target.value)} />
        </label>
        <label className="admin-check">
          <input
            type="checkbox"
            checked={backup}
            onChange={(event) => setBackup(event.target.checked)}
          />
          Backup face entry
        </label>
        {error && <StatusBanner tone="error">{error}</StatusBanner>}
        <div className="admin-row-actions">
          <button className="wide-primary" disabled={busy} type="submit">
            {busy ? "Saving…" : editing ? "Save event" : "Create event"} <ArrowIcon />
          </button>
          {editing && (
            <button type="button" className="admin-ghost" onClick={() => fill(null)}>
              Cancel
            </button>
          )}
        </div>
      </form>
      <div className="admin-table-wrap">
        <table className="admin-table">
          <thead>
            <tr>
              <th>Event</th>
              <th>When</th>
              <th>Venue</th>
              <th />
            </tr>
          </thead>
          <tbody>
            {events.map((event) => (
              <tr key={event.id}>
                <td>
                  <strong>{event.name}</strong>
                  <small>{event.primary_platform}</small>
                </td>
                <td>{formatEventWhen(event.starts_at)}</td>
                <td>{event.venue}</td>
                <td>
                  <button type="button" onClick={() => fill(event)}>
                    Edit
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function KioskPanel({
  events,
  links,
  mintedUrl,
  onMinted,
  onRevoked,
}: {
  events: EventRow[];
  links: KioskLinkRow[];
  mintedUrl: string;
  onMinted: (url: string) => void;
  onRevoked: () => Promise<void>;
}) {
  const [eventId, setEventId] = useState(events[0]?.id ?? "");
  const [label, setLabel] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!eventId && events[0]) setEventId(events[0].id);
  }, [events, eventId]);

  async function mint() {
    if (!eventId) return;
    setBusy(true);
    setError("");
    try {
      const minted = await api.adminMintKiosk(eventId, label);
      const url = `${window.location.origin}/kiosk/${minted.token}`;
      onMinted(url);
      setLabel("");
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Could not mint");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="admin-grid">
      <section className="admin-card">
        <strong>Mint a per-event kiosk URL</strong>
        <p>Plaintext token is shown once. The database stores only a hash.</p>
        <label>
          Event
          <select value={eventId} onChange={(event) => setEventId(event.target.value)}>
            {events.map((event) => (
              <option key={event.id} value={event.id}>
                {event.name}
              </option>
            ))}
          </select>
        </label>
        <label>
          Label
          <input
            value={label}
            onChange={(event) => setLabel(event.target.value)}
            placeholder="Gate A"
          />
        </label>
        {error && <StatusBanner tone="error">{error}</StatusBanner>}
        {mintedUrl && (
          <p className="admin-secret">
            {mintedUrl}
            <button type="button" onClick={() => void navigator.clipboard.writeText(mintedUrl)}>
              Copy
            </button>
          </p>
        )}
        <button className="wide-primary" type="button" disabled={busy || !eventId} onClick={() => void mint()}>
          {busy ? "Minting…" : "Mint kiosk link"} <ArrowIcon />
        </button>
      </section>
      <div className="admin-table-wrap">
        <table className="admin-table">
          <thead>
            <tr>
              <th>Event</th>
              <th>Label</th>
              <th>Created</th>
              <th>Status</th>
              <th />
            </tr>
          </thead>
          <tbody>
            {links.map((link) => (
              <tr key={link.id}>
                <td>{link.event_name}</td>
                <td>{link.label || "—"}</td>
                <td>{formatEventWhen(link.created_at)}</td>
                <td>{link.revoked_at ? "Revoked" : "Active"}</td>
                <td>
                  {!link.revoked_at && (
                    <button
                      type="button"
                      onClick={() =>
                        void api.adminRevokeKiosk(link.id).then(onRevoked).catch((caught) => {
                          setError(caught instanceof Error ? caught.message : "Could not revoke");
                        })
                      }
                    >
                      Revoke
                    </button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function UsersPanel({
  users,
  onToggle,
}: {
  users: AdminUserRow[];
  onToggle: (user: AdminUserRow, active: boolean) => Promise<void>;
}) {
  return (
    <div className="admin-table-wrap">
      <table className="admin-table">
        <thead>
          <tr>
            <th>User</th>
            <th>Role</th>
            <th>Face</th>
            <th>Status</th>
            <th />
          </tr>
        </thead>
        <tbody>
          {users.map((user) => (
            <tr key={user.id}>
              <td>
                <strong>{user.display_name}</strong>
                <small>{user.is_demo ? "Shared demo" : user.id.slice(0, 8)}</small>
              </td>
              <td>{roleLabel(user.role, user.is_demo)}</td>
              <td>{user.face_enrolled ? "Yes" : "No"}</td>
              <td>{user.deactivated_at ? "Deactivated" : "Active"}</td>
              <td>
                {user.role !== "admin" && (
                  <button
                    type="button"
                    onClick={() => void onToggle(user, Boolean(user.deactivated_at))}
                  >
                    {user.deactivated_at ? "Reactivate" : "Deactivate"}
                  </button>
                )}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function TicketsPanel({
  tickets,
  onRevoke,
}: {
  tickets: TicketRow[];
  onRevoke: (ticket: TicketRow) => Promise<void>;
}) {
  return (
    <div className="admin-table-wrap">
      <table className="admin-table">
        <thead>
          <tr>
            <th>Ticket</th>
            <th>Event</th>
            <th>Status</th>
            <th />
          </tr>
        </thead>
        <tbody>
          {tickets.map((ticket) => (
            <tr key={ticket.id}>
              <td>
                <strong>
                  {ticket.section} {ticket.row_label}
                  {ticket.seat}
                </strong>
                <small>{ticket.ticket_reference}</small>
              </td>
              <td>{ticket.event_name}</td>
              <td>{ticket.status}</td>
              <td>
                {ticket.status !== "used" && ticket.status !== "refunded" && (
                  <button type="button" onClick={() => void onRevoke(ticket)}>
                    Revoke QR
                  </button>
                )}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function ListingsPanel({
  listings,
  onCancel,
}: {
  listings: ListingRow[];
  onCancel: (listing: ListingRow) => Promise<void>;
}) {
  return (
    <div className="admin-table-wrap">
      <table className="admin-table">
        <thead>
          <tr>
            <th>Seller</th>
            <th>Price</th>
            <th>Status</th>
            <th />
          </tr>
        </thead>
        <tbody>
          {listings.map((listing) => (
            <tr key={listing.id}>
              <td>{listing.seller_display_name}</td>
              <td>HK${listing.price_hkd}</td>
              <td>{listing.status}</td>
              <td>
                {listing.status !== "cancelled" && listing.status !== "sold" && (
                  <button type="button" onClick={() => void onCancel(listing)}>
                    Cancel
                  </button>
                )}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function PaymentsPanel({
  payments,
  onSet,
}: {
  payments: PaymentRow[];
  onSet: (payment: PaymentRow, status: "released" | "refunded") => Promise<void>;
}) {
  return (
    <div className="admin-table-wrap">
      <table className="admin-table">
        <thead>
          <tr>
            <th>Amount</th>
            <th>Held until</th>
            <th>Status</th>
            <th />
          </tr>
        </thead>
        <tbody>
          {payments.map((payment) => (
            <tr key={payment.id}>
              <td>
                HK${payment.ticket_price_hkd} + HK${payment.buyer_fee_hkd} fee
              </td>
              <td>{formatEventWhen(payment.held_until)}</td>
              <td>{payment.status}</td>
              <td>
                {payment.status === "held" && (
                  <span className="admin-row-actions">
                    <button type="button" onClick={() => void onSet(payment, "released")}>
                      Release
                    </button>
                    <button type="button" onClick={() => void onSet(payment, "refunded")}>
                      Refund
                    </button>
                  </span>
                )}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function ScansPanel({ scans }: { scans: GateScanRow[] }) {
  return (
    <div className="admin-table-wrap">
      <table className="admin-table">
        <thead>
          <tr>
            <th>Result</th>
            <th>Reason</th>
            <th>When</th>
          </tr>
        </thead>
        <tbody>
          {scans.map((scan) => (
            <tr key={scan.id}>
              <td>{scan.result}</td>
              <td>{scan.reason}</td>
              <td>{formatEventWhen(scan.created_at)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function ReviewsPanel({ reviews }: { reviews: FaceReviewRow[] }) {
  const [urls, setUrls] = useState<Record<string, string>>({});
  const [error, setError] = useState("");

  async function openStill(review: FaceReviewRow, slot: "start" | "flash" | "result") {
    setError("");
    try {
      const url = await api.reviewUrl(review.id, slot);
      setUrls((current) => ({ ...current, [`${review.id}:${slot}`]: url }));
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Could not open this still");
    }
  }

  const grouped = useMemo(() => reviews, [reviews]);

  return (
    <div className="admin-table-wrap">
      {error && <StatusBanner tone="error">{error}</StatusBanner>}
      {!grouped.length && (
        <p className="admin-lede">No review snapshots yet. Completed face checks upload three stills.</p>
      )}
      <table className="admin-table">
        <thead>
          <tr>
            <th>Check</th>
            <th>Outcome</th>
            <th>When</th>
            <th>Stills</th>
          </tr>
        </thead>
        <tbody>
          {grouped.map((review) => (
            <tr key={review.id}>
              <td>
                <strong>{review.purpose}</strong>
                <small>{review.capture_kind}</small>
              </td>
              <td>{review.outcome}</td>
              <td>{formatEventWhen(review.created_at)}</td>
              <td>
                {(["start", "flash", "result"] as const).map((slot) => {
                  const key = `${review.id}:${slot}`;
                  const href = urls[key];
                  return href ? (
                    <a key={slot} href={href} target="_blank" rel="noreferrer">
                      {slot}
                    </a>
                  ) : (
                    <button key={slot} type="button" onClick={() => void openStill(review, slot)}>
                      {slot}
                    </button>
                  );
                })}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function toLocalInput(iso?: string) {
  if (!iso) return "";
  const date = new Date(iso);
  const pad = (value: number) => String(value).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}
