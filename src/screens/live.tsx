import { FormEvent, useEffect, useMemo, useState } from "react";
import { reviewSaveError } from "../lib/api";
import type { FaceCaptureResult } from "../lib/face";
import {
  BUYER_FEE_HKD,
  formatEventWhen,
  hoursUntil,
  qrPayload,
  SELLER_FEE_HKD,
  statusLabel,
  ticketIdFromQr,
  ticketTypeFromCase,
  type EventRow,
  type GateCheckResult,
  type GateScanRow,
  type PaymentRow,
  type ProfileRow,
  type TicketRow,
  type TicketType,
  type TransferRow,
} from "../lib/types";
import {
  AlertIcon,
  ArrowIcon,
  CheckIcon,
  ClockIcon,
  FaceScanIcon,
  AppHeader,
  LiveFlowHeader,
  LoadingBlock,
  LockIcon,
  ShieldIcon,
  StatusBanner,
  TicketMark,
} from "../ui/chrome";
import { FaceCapture } from "./FaceCapture";

async function persistServerReview(
  result: FaceCaptureResult,
  outcome: "pass" | "fail",
  extra: { ticketId?: string | null; eventId?: string | null; purpose: string; kioskToken?: string },
) {
  if (!result.stills) return;
  const api = await import("../lib/api");
  await api.saveReviewStills({
    ticketId: extra.ticketId,
    eventId: extra.eventId,
    captureKind: result.kind,
    outcome,
    purpose: extra.purpose,
    kioskToken: extra.kioskToken,
    stills: result.stills,
  });
}

const ticketTypeOptions: Array<{ value: TicketType; label: string; title: string; hint: string }> = [
  { value: "e_ticket", label: "CASE 1", title: "E-ticket", hint: "External QR" },
  { value: "physical_uncollected", label: "CASE 2", title: "Physical not collected yet", hint: "72h cutoff" },
  { value: "physical_in_hand", label: "CASE 3", title: "Physical already in hand", hint: "15-min meetup" },
];

export function AuthScreen({
  onBack,
  onSignedIn,
}: {
  onBack: () => void;
  onSignedIn: (role?: import("../lib/types").AccountRole) => void;
}) {
  const [mode, setMode] = useState<"in" | "up">("in");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [signupRole, setSignupRole] = useState<"seller" | "buyer">("buyer");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [info, setInfo] = useState("");

  async function submit(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError("");
    setInfo("");
    try {
      const api = await import("../lib/api");
      if (mode === "up") {
        const result = await api.signUp(
          email,
          password,
          displayName || email.split("@")[0],
          signupRole,
        );
        if (result.session) onSignedIn(signupRole);
        else setInfo("Check email confirmation if your project requires it, then sign in.");
      } else {
        const signed = await api.signIn(email, password);
        const profile = signed.user?.id ? await api.loadProfile(signed.user.id) : null;
        if (profile?.deactivated_at) {
          await api.signOut();
          throw new Error("This account is deactivated");
        }
        onSignedIn(profile?.role);
      }
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Could not continue");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="screen register-screen">
      <LiveFlowHeader title={mode === "in" ? "Sign in" : "Create account"} onBack={onBack} onHome={onBack} />
      <main className="auth-main px-4 pb-8 pt-5">
        <p className="font-['Space_Grotesk'] text-[8px] font-bold tracking-[0.12em] text-[#477069]">
          VENUE-SIDE · GATEPASS ACCOUNT
        </p>
        <h1 className="mt-1.5 font-['Space_Grotesk'] text-[29px] font-semibold leading-[1.02] tracking-[-0.045em] text-[#07182e]">
          {mode === "in" ? "Sign in to GatePass." : "Create a normal account."}
        </h1>
        <p className="mt-2.5 max-w-[335px] text-[9px] leading-[1.5] text-[#637370] md:max-w-[440px]">
          Sign up as a seller or a buyer. That role stays on this account. Admin is login-only and
          never created here. Cover Demo seller, Demo buyer, and Kiosk are shared live accounts.
        </p>
        <div className="mt-4 grid grid-cols-2 rounded-full border border-[#d5dfdd] bg-white p-0.5">
          {(
            [
              ["in", "Sign in"],
              ["up", "Sign up"],
            ] as const
          ).map(([value, label]) => (
            <button
              key={value}
              type="button"
              aria-pressed={mode === value}
              onClick={() => setMode(value)}
              className={`rounded-full py-1.5 text-[8px] font-bold ${
                mode === value ? "bg-[#07182e] text-[#4df5bf]" : "text-[#5f716d]"
              }`}
            >
              {label}
            </button>
          ))}
        </div>
        <form className="mt-4 grid gap-2" onSubmit={submit}>
          {mode === "up" && (
            <>
            <label className="grid gap-1 text-[8px] font-bold text-[#477069]">
              DISPLAY NAME
              <input
                className="rounded-[3px] border border-[#d5dfdd] bg-white px-3 py-2.5 text-[12px] font-medium text-[#07182e]"
                value={displayName}
                onChange={(event) => setDisplayName(event.target.value)}
                placeholder="Seller A"
              />
            </label>
            <fieldset className="grid gap-1 text-[8px] font-bold text-[#477069]">
              ACCOUNT ROLE
              <div className="grid grid-cols-2 gap-1.5">
                {(["seller", "buyer"] as const).map((value) => (
                  <button
                    key={value}
                    type="button"
                    aria-pressed={signupRole === value}
                    onClick={() => setSignupRole(value)}
                    className={`rounded-[3px] border py-2 text-[9px] font-bold ${
                      signupRole === value
                        ? "border-[#07182e] bg-[#07182e] text-[#4df5bf]"
                        : "border-[#d5dfdd] bg-white text-[#5f716d]"
                    }`}
                  >
                    {value === "seller" ? "Seller" : "Buyer"}
                  </button>
                ))}
              </div>
              <span className="font-medium text-[#637370]">
                You cannot change this later. Admin is not available on sign-up.
              </span>
            </fieldset>
            </>
          )}
          <label className="grid gap-1 text-[8px] font-bold text-[#477069]">
            EMAIL
            <input
              type="email"
              required
              autoComplete="email"
              className="rounded-[3px] border border-[#d5dfdd] bg-white px-3 py-2.5 text-[12px] font-medium text-[#07182e]"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              placeholder="seller@gatepass.demo"
            />
          </label>
          <label className="grid gap-1 text-[8px] font-bold text-[#477069]">
            PASSWORD
            <input
              type="password"
              required
              minLength={8}
              autoComplete={mode === "in" ? "current-password" : "new-password"}
              className="rounded-[3px] border border-[#d5dfdd] bg-white px-3 py-2.5 text-[12px] font-medium text-[#07182e]"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
            />
          </label>
          {error && <StatusBanner tone="error">{error}</StatusBanner>}
          {info && <StatusBanner tone="ok">{info}</StatusBanner>}
          <button className="wide-primary" disabled={busy} type="submit">
            {busy ? "Please wait…" : mode === "in" ? "Sign in" : "Create account"} <ArrowIcon />
          </button>
        </form>
      </main>
    </div>
  );
}

export function LiveRegisterScreen({
  userId,
  isDemo = false,
  events,
  initialEventName,
  onBack,
  onHome,
  onRegistered,
}: {
  userId: string;
  isDemo?: boolean;
  events: EventRow[];
  initialEventName: string;
  onBack: () => void;
  onHome: () => void;
  onRegistered: (ticket: TicketRow) => void;
}) {
  const preset = events.find((event) => event.name === initialEventName) ?? events[0];
  const [eventName, setEventName] = useState(preset?.name ?? "");
  const [venue, setVenue] = useState(preset?.venue ?? "");
  const [startsAt, setStartsAt] = useState(toLocalInput(preset?.starts_at));
  const [section, setSection] = useState("Floor B");
  const [row, setRow] = useState("12");
  const [seat, setSeat] = useState("18");
  const [ticketType, setTicketType] = useState<TicketType>("e_ticket");
  const [ticketReference, setTicketReference] = useState("");
  const [source, setSource] = useState(preset?.primary_platform ?? "External");
  const [consent, setConsent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [reviewNotice, setReviewNotice] = useState("");
  const [created, setCreated] = useState<TicketRow | null>(null);
  const [pendingBind, setPendingBind] = useState<TicketRow | null>(null);

  function applyEvent(event: EventRow) {
    setEventName(event.name);
    setVenue(event.venue);
    setStartsAt(toLocalInput(event.starts_at));
    setSource(event.primary_platform);
  }

  async function submit(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      const api = await import("../lib/api");
      const ticket = await api.registerTicket({
        eventName,
        venue,
        startsAt: new Date(startsAt).toISOString(),
        section,
        row,
        seat,
        ticketType,
        ticketReference,
        source,
        faceValue: Number(preset?.face_value_hkd ?? 0),
      });
      setCreated(ticket);
      setPendingBind(ticket);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Could not register this ticket");
    } finally {
      setBusy(false);
    }
  }

  async function finishBind(capture: FaceCaptureResult) {
    if (!pendingBind) return;
    setBusy(true);
    setError("");
    setReviewNotice("");
    try {
      const api = await import("../lib/api");
      const ticket = await api.bindFace({
        ticketId: pendingBind.id,
        consent,
        captureKind: capture.kind,
        derivedReference: capture.derivedReference,
        embedding: capture.embedding,
      });
      try {
        await persistServerReview(capture, "pass", {
          ticketId: ticket.id,
          eventId: ticket.event_id,
          purpose: "bind",
        });
      } catch (uploadCaught) {
        setReviewNotice(reviewSaveError(uploadCaught));
      }
      onRegistered(ticket);
    } catch (caught) {
      try {
        await persistServerReview(capture, "fail", {
          ticketId: pendingBind.id,
          eventId: pendingBind.event_id,
          purpose: "bind",
        });
      } catch (uploadCaught) {
        setReviewNotice(reviewSaveError(uploadCaught));
      }
      setError(caught instanceof Error ? caught.message : "Face bind failed");
    } finally {
      setBusy(false);
    }
  }

  if (created) {
    return (
      <div className="screen register-screen">
        <LiveFlowHeader title="Register ticket" onBack={onBack} onHome={onHome} />
        <main className="gate-main">
          <div className="gate-check">
            <ShieldIcon />
          </div>
          <p className="eyebrow">Registered · not yet gate-ready</p>
          <h1>Ticket saved. Bind a face next.</h1>
          <p className="gate-copy">
            You registered your already-bought ticket. It is venue-side only until a face bind
            succeeds — a copied QR cannot be used at the gate.
          </p>
          <section className="gate-panel">
            <div className="gate-panel-head">
              <span>TICKET REFERENCE</span>
              <em>REGISTERED</em>
            </div>
            <div className="gate-kv">
              <span>Reference</span>
              <strong>{created.ticket_reference}</strong>
            </div>
            <div className="gate-kv">
              <span>Seat</span>
              <strong>
                {created.section} · {created.row_label} · {created.seat}
              </strong>
            </div>
            <div className="gate-kv">
              <span>Status</span>
              <strong>{statusLabel(created.status)}</strong>
            </div>
          </section>
          {error && <StatusBanner tone="error">{error}</StatusBanner>}
          {reviewNotice && <StatusBanner>{reviewNotice}</StatusBanner>}
          <FaceCapture
            userId={userId}
            subjectId={created.id}
            isDemo={isDemo}
            purpose="bind"
            ticketId={created.id}
            eventId={created.event_id}
            consent={consent}
            onConsent={setConsent}
            onCaptured={finishBind}
            heading="Face bind for this ticket"
          />
          <button className="bind-timeout" disabled={busy} onClick={() => onRegistered(created)}>
            Skip bind for now · ticket stays registered
          </button>
        </main>
      </div>
    );
  }

  return (
    <div className="screen register-screen">
      <LiveFlowHeader title="Register tickets" onBack={onBack} onHome={onHome} />
      <main className="px-4 pb-8 pt-5">
        <p className="font-['Space_Grotesk'] text-[8px] font-bold tracking-[0.12em] text-[#477069]">
          REGISTER YOUR ALREADY-BOUGHT TICKET
        </p>
        <h1 className="mt-1.5 font-['Space_Grotesk'] text-[29px] font-semibold leading-[1.02] tracking-[-0.045em] text-[#07182e]">
          Bring your ticket.
          <br />
          Bind your face.
        </h1>
        <p className="mt-2.5 max-w-[335px] text-[9px] leading-[1.5] text-[#637370] md:max-w-[440px]">
          Register your already-bought ticket from Cityline, URBTIX, HKTIX, or anywhere else. GatePass
          is venue-side and does not call those platforms.
        </p>

        <div className="-mx-4 mt-4 flex gap-2 overflow-x-auto px-4 pb-1 [scrollbar-width:none] md:mx-0 md:grid md:grid-cols-3 md:px-0">
          {events.map((event) => {
            const active = event.name === eventName;
            return (
              <button
                key={event.id}
                type="button"
                aria-pressed={active}
                onClick={() => applyEvent(event)}
                className={`w-[118px] shrink-0 rounded-[3px_3px_12px_3px] border p-2.5 text-left md:w-auto ${
                  active ? "border-[#07182e] bg-[#07182e] text-white" : "border-[#d5dfdd] bg-white"
                }`}
              >
                <small className={`block text-[6.5px] font-bold ${active ? "text-[#4df5bf]" : "text-[#2f7965]"}`}>
                  {formatEventWhen(event.starts_at)}
                </small>
                <strong className="mt-1.5 block truncate font-['Space_Grotesk'] text-[11px]">{event.name}</strong>
              </button>
            );
          })}
        </div>

        <form className="register-form mt-4 grid gap-2" onSubmit={submit}>
          <Field label="EVENT" value={eventName} onChange={setEventName} required />
          <Field label="VENUE" value={venue} onChange={setVenue} required />
          <label className="grid gap-1 text-[8px] font-bold text-[#477069]">
            DATE AND TIME
            <input
              type="datetime-local"
              required
              className="rounded-[3px] border border-[#d5dfdd] bg-white px-3 py-2.5 text-[12px] font-medium text-[#07182e]"
              value={startsAt}
              onChange={(event) => setStartsAt(event.target.value)}
            />
          </label>
          <div className="register-seat grid grid-cols-3 gap-1.5">
            <Field label="SECTION" value={section} onChange={setSection} required />
            <Field label="ROW" value={row} onChange={setRow} />
            <Field label="SEAT" value={seat} onChange={setSeat} />
          </div>
          <Field
            label="TICKET REFERENCE"
            value={ticketReference}
            onChange={setTicketReference}
            placeholder="Stands in for the official ticket"
            required
          />
          <label className="grid gap-1 text-[8px] font-bold text-[#477069]">
            BOUGHT ON
            <input
              className="rounded-[3px] border border-[#d5dfdd] bg-white px-3 py-2.5 text-[12px] font-medium text-[#07182e]"
              value={source}
              onChange={(event) => setSource(event.target.value)}
            />
          </label>

          <p className="mt-2 font-['Space_Grotesk'] text-[7px] font-bold tracking-[0.1em] text-[#477069]">
            TICKET TYPE
          </p>
          <div className="grid grid-cols-3 gap-1.5">
            {ticketTypeOptions.map((option) => (
              <button
                key={option.value}
                type="button"
                className={`case-option${ticketType === option.value ? " is-active" : ""}`}
                onClick={() => setTicketType(option.value)}
              >
                <small>{option.label}</small>
                <strong>{option.title}</strong>
                <em>{option.hint}</em>
              </button>
            ))}
          </div>
          {ticketType === "physical_uncollected" && (
            <StatusBanner>
              New resale of an uncollected physical ticket is blocked inside 72 hours before the
              event.
            </StatusBanner>
          )}
          {error && <StatusBanner tone="error">{error}</StatusBanner>}
          <button className="wide-primary" disabled={busy} type="submit">
            {busy ? "Saving…" : "Register your already-bought ticket"} <ArrowIcon />
          </button>
          <p className="mt-1 text-center text-[7px] text-[#71807d]">
            After registration, the ticket is not usable at the gate until the face bind succeeds.
          </p>
        </form>
      </main>
    </div>
  );
}

function Field({
  label,
  value,
  onChange,
  placeholder,
  required,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  required?: boolean;
}) {
  return (
    <label className="grid gap-1 text-[8px] font-bold text-[#477069]">
      {label}
      <input
        required={required}
        placeholder={placeholder}
        className="rounded-[3px] border border-[#d5dfdd] bg-white px-3 py-2.5 text-[12px] font-medium text-[#07182e]"
        value={value}
        onChange={(event) => onChange(event.target.value)}
      />
    </label>
  );
}

function toLocalInput(iso?: string) {
  if (!iso) return "";
  const date = new Date(iso);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

export function LiveFaceBindScreen({
  userId,
  isDemo = false,
  ticket,
  onBack,
  onHome,
  onBound,
}: {
  userId: string;
  isDemo?: boolean;
  ticket: TicketRow;
  onBack: () => void;
  onHome: () => void;
  onBound: (ticket: TicketRow) => void;
}) {
  const [consent, setConsent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [reviewNotice, setReviewNotice] = useState("");

  async function captured(result: FaceCaptureResult) {
    setBusy(true);
    setError("");
    setReviewNotice("");
    try {
      const api = await import("../lib/api");
      const next = await api.bindFace({
        ticketId: ticket.id,
        consent,
        captureKind: result.kind,
        derivedReference: result.derivedReference,
        embedding: result.embedding,
      });
      try {
        await persistServerReview(result, "pass", {
          ticketId: next.id,
          eventId: next.event_id,
          purpose: "bind",
        });
      } catch (uploadCaught) {
        setReviewNotice(reviewSaveError(uploadCaught));
      }
      onBound(next);
    } catch (caught) {
      try {
        await persistServerReview(result, "fail", {
          ticketId: ticket.id,
          eventId: ticket.event_id,
          purpose: "bind",
        });
      } catch (uploadCaught) {
        setReviewNotice(reviewSaveError(uploadCaught));
      }
      setError(caught instanceof Error ? caught.message : "Face bind failed");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="screen bind-screen">
      <LiveFlowHeader title="Face bind" onBack={onBack} onHome={onHome} />
      <main className="bind-main">
        <p className="eyebrow">Venue-side · Face-bound</p>
        <h1>Bind this pass to a face.</h1>
        <p className="bind-intro">
          {ticket.event_name} · {ticket.section} · {ticket.row_label} · {ticket.seat}. Until this
          succeeds, the ticket stays registered and cannot be used at the gate.
        </p>
        {error && <StatusBanner tone="error">{error}</StatusBanner>}
        {reviewNotice && <StatusBanner>{reviewNotice}</StatusBanner>}
        <FaceCapture
          userId={userId}
          subjectId={ticket.id}
          isDemo={isDemo}
          purpose="bind"
          ticketId={ticket.id}
          eventId={ticket.event_id}
          consent={consent}
          onConsent={setConsent}
          onCaptured={captured}
        />
        {busy && <LoadingBlock label="Saving face bind…" />}
      </main>
    </div>
  );
}

export function LivePayScreen({
  listingPrice,
  sellerName,
  ticketType,
  cutoffHours,
  onBack,
  onHome,
  onPay,
  busy,
  error,
}: {
  listingPrice: number;
  sellerName: string;
  ticketType: TicketType;
  cutoffHours: number;
  onBack: () => void;
  onHome: () => void;
  onPay: () => void;
  busy: boolean;
  error: string;
}) {
  const total = listingPrice + BUYER_FEE_HKD;
  return (
    <div className="screen resale-screen">
      <LiveFlowHeader title="Simulated payment" onBack={onBack} onHome={onHome} />
      <main className="detail-main">
        <p className="eyebrow">Reserve this face-bound listing</p>
        <h1>Pay the listing price plus HK$30.</h1>
        <p className="mt-2 text-[9px] leading-[1.5] text-[#637370]">
          Simulated only. Payment is held until 24 hours after the show. Refunded if entry fails.
          HK$0 seller fee. HK$30 buyer fee.
        </p>
        <section className="price-breakdown mt-4">
          <div>
            <span>Seller’s listing price</span>
            <strong>HK${listingPrice}</strong>
          </div>
          <div>
            <span>HK$30 buyer fee</span>
            <strong>HK${BUYER_FEE_HKD}</strong>
          </div>
          <div>
            <span>HK$0 seller fee</span>
            <strong className="!text-[#1f7a60]">HK${SELLER_FEE_HKD}</strong>
          </div>
          <div className="total-line">
            <span>You pay (held)</span>
            <strong>HK${total}</strong>
          </div>
        </section>
        <div className="escrow-callout">
          <LockIcon />
          <span>
            <strong>Payment held until 24 hours after the show</strong>
            Seller {sellerName} is paid only after that point if entry succeeded. Refunded if entry
            fails.
          </span>
        </div>
        {ticketType === "physical_in_hand" && (
          <StatusBanner>
            Physical already in hand: both people must pass a live face check within 15 minutes.
          </StatusBanner>
        )}
        {ticketType === "physical_uncollected" && cutoffHours < 72 && (
          <StatusBanner tone="error">
            Uncollected physical tickets cannot start a new resale inside 72 hours before the event.
            Cutoff shown: {Math.max(0, cutoffHours).toFixed(1)} hours left.
          </StatusBanner>
        )}
        {error && <StatusBanner tone="error">{error}</StatusBanner>}
        <button className="wide-primary" disabled={busy} onClick={onPay}>
          {busy ? "Holding payment…" : `Simulate pay HK$${total} (held)`} <ArrowIcon />
        </button>
      </main>
    </div>
  );
}

export function LiveHandoverScreen({
  userId,
  isDemo = false,
  transfer,
  ticket,
  role,
  onBack,
  onHome,
  onChanged,
}: {
  userId: string;
  isDemo?: boolean;
  transfer: TransferRow;
  ticket: TicketRow;
  role: "seller" | "buyer" | "other";
  onBack: () => void;
  onHome: () => void;
  onChanged: () => void;
}) {
  const [consent, setConsent] = useState(false);
  const [now, setNow] = useState(Date.now());
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [reviewNotice, setReviewNotice] = useState("");
  const timed = Boolean(transfer.window_expires_at);
  const remainingMs = transfer.window_expires_at
    ? new Date(transfer.window_expires_at).getTime() - now
    : 0;
  const expired = timed && remainingMs <= 0 && transfer.status === "pending";
  const minutes = Math.max(0, Math.floor(remainingMs / 60000));
  const seconds = String(Math.max(0, Math.floor((remainingMs % 60000) / 1000))).padStart(2, "0");

  useEffect(() => {
    if (!timed || transfer.status !== "pending") return;
    const timer = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, [timed, transfer.status]);

  async function captured(result: FaceCaptureResult) {
    setBusy(true);
    setError("");
    setReviewNotice("");
    const purpose = role === "seller" ? "resale_seller" : "resale_buyer";
    try {
      const api = await import("../lib/api");
      await api.transferFaceCheck({
        transferId: transfer.id,
        consent,
        embedding: result.embedding,
        captureKind: result.kind,
        derivedReference: result.derivedReference,
      });
      try {
        await persistServerReview(result, "pass", {
          ticketId: ticket.id,
          eventId: ticket.event_id,
          purpose,
        });
      } catch (uploadCaught) {
        setReviewNotice(reviewSaveError(uploadCaught));
      }
      onChanged();
    } catch (caught) {
      try {
        await persistServerReview(result, "fail", {
          ticketId: ticket.id,
          eventId: ticket.event_id,
          purpose,
        });
      } catch (uploadCaught) {
        setReviewNotice(reviewSaveError(uploadCaught));
      }
      setError(caught instanceof Error ? caught.message : "Face check failed");
      onChanged();
    } finally {
      setBusy(false);
    }
  }

  async function expire(simulate: boolean) {
    setBusy(true);
    setError("");
    try {
      const api = await import("../lib/api");
      if (simulate) await api.simulateWindowExpiry(transfer.id);
      else await api.expireTransfer(transfer.id);
      onChanged();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Could not expire");
    } finally {
      setBusy(false);
    }
  }

  const sellerDone = Boolean(transfer.seller_face_verified_at);
  const buyerDone = Boolean(transfer.buyer_face_verified_at);

  return (
    <div className="screen bind-screen">
      <LiveFlowHeader title="Live face check" onBack={onBack} onHome={onHome} />
      <main className="handover-main px-4 pb-8 pt-5">
        <p className="font-['Space_Grotesk'] text-[8px] font-bold tracking-[0.12em] text-[#477069]">
          {timed ? "15-MINUTE LIVE WINDOW" : "DUAL FACE CHECK"}
        </p>
        <h1 className="mt-1.5 font-['Space_Grotesk'] text-[26px] font-semibold leading-[1.05] text-[#07182e]">
          Ownership moves only after both people pass.
        </h1>
        <p className="mt-2 text-[9px] leading-[1.5] text-[#637370]">
          {ticket.event_name} · {ticket.section} {ticket.row_label} {ticket.seat}. Each party
          completes only their own face check. In the shared demo, switch Demo seller and Demo buyer
          without signing out.
        </p>
        {timed && transfer.status === "pending" && (
          <section className="mt-3 rounded-[3px_3px_14px_3px] border border-[#cbdad6] bg-white p-3">
            <span className="flex items-center gap-1.5 font-['Space_Grotesk'] text-[7px] font-bold text-[#2f7965]">
              <ClockIcon className="h-3.5 w-3.5" /> WINDOW
            </span>
            <strong className="mt-1 block font-['Space_Grotesk'] text-[22px] text-[#07182e]">
              {expired ? "00:00" : `${minutes}:${seconds}`}
            </strong>
          </section>
        )}
        <div className="mt-3 grid grid-cols-2 gap-2">
          {[
            { key: "seller", name: transfer.seller_display_name, done: sellerDone },
            { key: "buyer", name: transfer.buyer_display_name, done: buyerDone },
          ].map((party) => (
            <section
              key={party.key}
              className={`rounded-[3px_3px_14px_3px] border p-3 text-center ${
                party.done ? "border-[#9adbc6] bg-[#edfff9]" : "border-[#d5dfdd] bg-white"
              }`}
            >
              <small className="block text-[7px] font-bold tracking-[0.1em] text-[#477069]">
                {party.key.toUpperCase()}
              </small>
              <strong className="mt-1 block text-[12px]">{party.name || party.key}</strong>
              <p className="mt-2 text-[8px] font-bold text-[#1f7a60]">
                {party.done ? "Live face verified" : role === party.key ? "Your turn" : "Waiting"}
              </p>
            </section>
          ))}
        </div>
        {transfer.status === "completed" && (
          <StatusBanner tone="ok">
            Ownership moved. The seller’s previous QR is revoked. Payment held until 24 hours after
            the show.
          </StatusBanner>
        )}
        {transfer.status === "expired" && (
          <StatusBanner tone="error">
            Window expired. Transfer cancelled and the held payment was refunded.
          </StatusBanner>
        )}
        {error && <StatusBanner tone="error">{error}</StatusBanner>}
        {reviewNotice && <StatusBanner>{reviewNotice}</StatusBanner>}
        {transfer.status === "pending" && role !== "other" && !expired && (
          <FaceCapture
            userId={userId}
            subjectId={transfer.id}
            isDemo={isDemo}
            purpose={role === "seller" ? "resale_seller" : "resale_buyer"}
            ticketId={ticket.id}
            eventId={ticket.event_id}
            consent={consent}
            onConsent={setConsent}
            onCaptured={captured}
            heading={role === "seller" ? "Seller live face check" : "Buyer live face check"}
          />
        )}
        {transfer.status === "pending" && role === "other" && (
          <StatusBanner>
            This account is not a party to this transfer. Use the matching seller or buyer identity.
          </StatusBanner>
        )}
        {busy && <LoadingBlock label="Saving…" />}
        {timed && transfer.status === "pending" && (
          <>
            {expired && (
              <button className="wide-primary" onClick={() => expire(false)}>
                Cancel transfer · refund held payment <ArrowIcon />
              </button>
            )}
            <button className="bind-timeout" onClick={() => expire(true)}>
              Simulate 15-minute expiry
            </button>
          </>
        )}
      </main>
    </div>
  );
}

export function LiveGateScreen({
  userId,
  isDemo = false,
  eventName,
  eventId,
  presetQr,
  kioskToken,
  onBack,
  onHome,
  onChecked,
  onHistory,
  onAccount,
}: {
  userId: string;
  isDemo?: boolean;
  eventName?: string;
  eventId?: string;
  presetQr: string;
  kioskToken?: string;
  onBack: () => void;
  onHome: () => void;
  onChecked?: () => void;
  onHistory?: () => void;
  onAccount?: () => void;
}) {
  const [payload, setPayload] = useState(presetQr);
  const [consent, setConsent] = useState(false);
  const [capture, setCapture] = useState<FaceCaptureResult | null>(null);
  const [result, setResult] = useState<GateCheckResult | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [reviewNotice, setReviewNotice] = useState("");
  const parsedTicketId = ticketIdFromQr(payload);

  useEffect(() => {
    setPayload(presetQr);
    setResult(null);
  }, [presetQr]);

  async function runCheck() {
    if (!capture) {
      setError("Complete a live face check first");
      return;
    }
    setBusy(true);
    setError("");
    setReviewNotice("");
    try {
      const api = await import("../lib/api");
      const next = await api.gateCheck({
        qrPayload: payload.trim(),
        consent,
        captureKind: capture.kind,
        derivedReference: capture.derivedReference,
        kioskToken,
        embedding: capture.embedding,
      });
      setResult(next);
      try {
        await persistServerReview(capture, next.result === "admitted" ? "pass" : "fail", {
          ticketId: next.ticket_id ?? parsedTicketId,
          eventId: eventId ?? null,
          purpose: "gate",
          kioskToken,
        });
      } catch (uploadCaught) {
        setReviewNotice(reviewSaveError(uploadCaught));
      }
      onChecked?.();
    } catch (caught) {
      try {
        await persistServerReview(capture, "fail", {
          ticketId: parsedTicketId,
          eventId: eventId ?? null,
          purpose: "gate",
          kioskToken,
        });
      } catch (uploadCaught) {
        setReviewNotice(reviewSaveError(uploadCaught));
      }
      setError(caught instanceof Error ? caught.message : "Gate check failed");
    } finally {
      setBusy(false);
    }
  }

  const admitted = result?.result === "admitted";

  return (
    <div className="screen gate-screen">
      {onHistory && onAccount ? (
        <AppHeader links={[{ label: "History", onClick: onHistory }]} onAccount={onAccount} />
      ) : (
        <LiveFlowHeader title="Venue kiosk" onBack={onBack} onHome={onHome} />
      )}
      <main className="gate-main gate-main--check">
        <div className={`gate-check${result && !admitted ? " is-reject" : ""}`}>
          {admitted ? <CheckIcon /> : result ? <AlertIcon /> : <FaceScanIcon />}
        </div>
        <p className="eyebrow">{eventName ? `${eventName} · event kiosk` : "Gate staff · venue-side"}</p>
        <h1>
          {result ? (admitted ? "Entry verified." : "Entry blocked.") : "Present QR + face."}
        </h1>
        <p className="gate-copy">
          Admit only the current face-bound owner. A copied or previous-owner QR is rejected, and the
          scan is recorded.
        </p>
        <label className="grid w-full gap-1 text-left text-[8px] font-bold text-[#477069]">
          PRESENTED QR
          <textarea
            className="min-h-[72px] rounded-[3px] border border-[#d5dfdd] bg-white px-3 py-2 text-[11px] font-medium text-[#07182e]"
            value={payload}
            onChange={(event) => setPayload(event.target.value)}
            placeholder="GP1.ticket-id.token"
          />
        </label>
        <div className="gate-side">
          <FaceCapture
            userId={userId}
            subjectId={payload || "gate"}
            isDemo={isDemo}
            purpose="gate"
            ticketId={parsedTicketId ?? undefined}
            eventId={eventId}
            kioskToken={kioskToken}
            consent={consent}
            onConsent={setConsent}
            onCaptured={setCapture}
            heading="Gate face check"
          />
          {capture && <StatusBanner tone="ok">Face capture saved as a derived reference.</StatusBanner>}
          {error && <StatusBanner tone="error">{error}</StatusBanner>}
          {reviewNotice && <StatusBanner>{reviewNotice}</StatusBanner>}
          {result && (
            <section className={`gate-panel${admitted ? "" : " is-backup"}`}>
              <div className="gate-panel-head">
                <span>SCAN RESULT</span>
                <em>{result.result.toUpperCase()}</em>
              </div>
              <p className="gate-note">{result.reason}</p>
            </section>
          )}
          <button className="wide-primary" disabled={busy} onClick={runCheck}>
            {busy ? "Checking…" : "Run gate check"} <ArrowIcon />
          </button>
        </div>
      </main>
    </div>
  );
}

export function LivePassQr({
  ticketId,
  token,
  revoked,
}: {
  ticketId: string;
  token: string;
  revoked?: boolean;
}) {
  const payload = qrPayload(ticketId, token);
  const seed = Number.parseInt(token.slice(0, 6), 16) % 97;
  const cells = useMemo(() => {
    return Array.from({ length: 21 * 21 }, (_, index) => {
      const x = index % 21;
      const y = Math.floor(index / 21);
      const finder = (x < 7 && y < 7) || (x > 13 && y < 7) || (x < 7 && y > 13);
      const finderOn =
        finder &&
        (x % 7 === 0 || x % 7 === 6 || y % 7 === 0 || y % 7 === 6 || (x % 7 >= 2 && x % 7 <= 4 && y % 7 >= 2 && y % 7 <= 4));
      const dataOn = !finder && (x * 17 + y * 31 + seed * 13 + x * y) % 7 < 3;
      return finderOn || dataOn;
    });
  }, [seed]);

  return (
    <section className="qr-pass">
      <div className="qr-wrap">
        <svg className="dynamic-qr" viewBox="-2 -2 25 25" aria-label="Face-bound pass QR">
          <rect x="-2" y="-2" width="25" height="25" fill="white" />
          {cells.map(
            (active, index) =>
              active && (
                <rect
                  key={index}
                  x={index % 21}
                  y={Math.floor(index / 21)}
                  width="1"
                  height="1"
                  fill="#07182e"
                />
              ),
          )}
        </svg>
      </div>
      <span className="qr-flag">
        <FaceScanIcon /> {revoked ? "REVOKED QR · WILL FAIL AT GATE" : "FACE-BOUND QR · CURRENT OWNER"}
      </span>
      <p className="mt-2 break-all px-3 text-center font-mono text-[8px] text-[#5f716d]">{payload}</p>
    </section>
  );
}

export function PaymentStateCard({
  payment,
  role,
  onSimulate24h,
  busy,
}: {
  payment: PaymentRow;
  role: "buyer" | "seller";
  onSimulate24h: () => void;
  busy: boolean;
}) {
  const label =
    payment.status === "held"
      ? "Payment held until 24 hours after the show"
      : payment.status === "released"
        ? "Seller payout released"
        : "Refunded if entry fails";
  return (
    <section className="mt-3 rounded-[3px_3px_14px_3px] border border-[#d5dfdd] bg-white p-3.5">
      <small className="block font-['Space_Grotesk'] text-[7px] font-bold tracking-[0.1em] text-[#477069]">
        {role === "seller" ? "SELLER PAYOUT" : "BUYER PAYMENT"} · {payment.status.toUpperCase()}
      </small>
      <strong className="mt-1.5 block font-['Space_Grotesk'] text-[13px] text-[#07182e]">{label}</strong>
      <p className="mt-1 text-[8px] leading-[1.4] text-[#61716e]">
        Ticket HK${payment.ticket_price_hkd} · HK$30 buyer fee · HK$0 seller fee · held until{" "}
        {new Date(payment.held_until).toLocaleString("en-HK")}
      </p>
      {payment.status === "held" && (
        <button className="bind-timeout" disabled={busy} onClick={onSimulate24h}>
          Tester: simulate 24 hours after the show
        </button>
      )}
    </section>
  );
}

export function AccountScreen({
  profile,
  email,
  onSignOut,
  onHome,
  onGate,
  onHistory,
}: {
  profile: ProfileRow | null;
  email?: string;
  onSignOut: () => void;
  onHome: () => void;
  onGate?: () => void;
  onHistory?: () => void;
}) {
  const partyLabel = profile
    ? profile.role === "admin"
      ? "Admin"
      : profile.is_demo
        ? profile.role === "seller"
          ? "Demo seller"
          : profile.role === "gate_staff"
            ? "Demo gate staff"
            : "Demo buyer"
        : profile.role === "seller"
          ? "Seller"
          : profile.role === "gate_staff"
            ? "Gate staff"
            : "Buyer"
    : "Account";
  return (
    <div className="screen register-screen">
      <LiveFlowHeader title="Account" onBack={onHome} onHome={onHome} />
      <main className="px-4 pb-8 pt-5">
        <p className="font-['Space_Grotesk'] text-[8px] font-bold tracking-[0.12em] text-[#477069]">
          {profile?.is_demo ? "LIVE SHARED ACCOUNT" : "SIGNED-IN ACCOUNT"}
        </p>
        <h1 className="mt-1.5 font-['Space_Grotesk'] text-[26px] font-semibold text-[#07182e]">
          {profile?.display_name || "GatePass"}
        </h1>
        <section className="mt-4 rounded-[3px_3px_14px_3px] border border-[#d5dfdd] bg-white p-3.5">
          <div className="gate-kv">
            <span>Identity</span>
            <strong>{partyLabel}</strong>
          </div>
          <div className="gate-kv">
            <span>Face enrolled</span>
            <strong>{profile?.face_enrolled ? "Yes" : "Not yet"}</strong>
          </div>
          <div className="gate-kv">
            <span>Email</span>
            <strong>{email || "—"}</strong>
          </div>
        </section>
        <p className="mt-3 text-[8px] leading-[1.45] text-[#61716e]">
          {profile?.role === "admin"
            ? "Login-only operator. Events, kiosk links, users, tickets, listings, payments, scans, and review snapshots."
            : profile?.role === "gate_staff"
            ? "Venue kiosk account. Scans write to the live gate_scans table. Shared demo can switch party without signing out."
            : profile?.is_demo
              ? "This is a real shared demo account on the live database. Use the switcher to change Demo seller, Demo buyer, or Demo gate staff without signing out."
              : profile?.role === "seller"
                ? "Seller account. Register already-bought tickets, bind a face, and list for resale. You cannot switch to buyer from this account."
                : "Buyer account. Browse face-bound listings and pay. You cannot register or list from this account."}
        </p>
        {profile?.role === "gate_staff" && onHistory && (
          <button className="wallet-list-action mt-3" onClick={onHistory}>
            Scan history
          </button>
        )}
        <button className="wide-primary" onClick={onSignOut}>
          {profile?.is_demo ? "Leave demo" : "Sign out"} <ArrowIcon />
        </button>
      </main>
    </div>
  );
}

export function TransferListScreen({
  transfers,
  userId,
  side: _side,
  onBack,
  onHome,
  onOpen,
}: {
  transfers: TransferRow[];
  userId: string;
  side?: "seller" | "buyer" | "both";
  onBack: () => void;
  onHome: () => void;
  onOpen: (transfer: TransferRow) => void;
}) {
  const mine = transfers.filter((row) => row.seller_id === userId || row.buyer_id === userId);
  return (
    <div className="screen wallet-screen">
      <LiveFlowHeader title="Transfers" onBack={onBack} onHome={onHome} />
      <main className="wallet-main">
        <p className="eyebrow">Face-bound handover</p>
        <h1>Your sales and purchases.</h1>
        <p className="mt-2 text-[9px] leading-[1.5] text-[#637370]">
          Complete the live face check on your side of each transfer. Switch demo identity only when
          you want to act as the other shared test party.
        </p>
        {mine.length === 0 && (
          <div className="mt-4 rounded-[3px_3px_16px_3px] border border-dashed border-[#b9c8c4] bg-white px-6 py-8 text-center">
            <strong className="block font-['Space_Grotesk'] text-[13px]">No transfers yet</strong>
          </div>
        )}
        <div className="mt-3 grid gap-2 md:grid-cols-2">
          {mine.map((row) => {
            const selling = row.seller_id === userId;
            return (
            <button
              key={row.id}
              className="wallet-pass-card"
              onClick={() => onOpen(row)}
            >
              <div className="wallet-pass-copy">
                <span className="verified-pass">
                  <ShieldIcon /> {row.status.toUpperCase()} · {selling ? "SELLING" : "BUYING"}
                </span>
                <h2>{selling ? row.buyer_display_name : row.seller_display_name}</h2>
                <p>
                  Seller {row.seller_face_verified_at ? "checked" : "waiting"} · Buyer{" "}
                  {row.buyer_face_verified_at ? "checked" : "waiting"}
                </p>
              </div>
              <ArrowIcon />
            </button>
            );
          })}
        </div>
      </main>
    </div>
  );
}

export function GateHistoryScreen({
  scans,
  onBack,
  onHome,
}: {
  scans: GateScanRow[];
  onBack: () => void;
  onHome: () => void;
}) {
  return (
    <div className="screen gate-screen">
      <LiveFlowHeader title="Scan history" onBack={onBack} onHome={onHome} />
      <main className="gate-main gate-main--history">
        <p className="eyebrow">Venue-side kiosk</p>
        <h1>Recorded scans.</h1>
        {scans.length === 0 && <StatusBanner>No scans recorded yet.</StatusBanner>}
        <div className="mt-3 grid w-full gap-2 md:grid-cols-2">
          {scans.map((scan) => (
            <section key={scan.id} className="gate-panel text-left">
              <div className="gate-panel-head">
                <span>{new Date(scan.created_at).toLocaleString("en-HK")}</span>
                <em>{scan.result.toUpperCase()}</em>
              </div>
              <p className="gate-note">{scan.reason}</p>
            </section>
          ))}
        </div>
      </main>
    </div>
  );
}

export function MissingConfigScreen() {
  return (
    <div className="screen cover-screen">
      <main className="cover-main">
        <TicketMark />
        <h1 className="mt-6 font-['Space_Grotesk'] text-[28px]">
          Add Supabase keys
          <small>Vercel env / .env.local</small>
        </h1>
        <p className="mt-3 text-[10px] leading-[1.5] text-[#637370]">
          Set VITE_SUPABASE_URL and VITE_SUPABASE_PUBLISHABLE_KEY in the Vercel project
          (Production), then Redeploy. Locally, put them in .env.local and restart Vite.
        </p>
      </main>
    </div>
  );
}

export function hoursLeft(startsAt: string) {
  return hoursUntil(startsAt);
}

export { ticketTypeFromCase };
