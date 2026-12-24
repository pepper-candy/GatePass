import { FormEvent, Fragment, useEffect, useRef, useState } from "react";
import type { Session } from "@supabase/supabase-js";
import * as api from "./lib/api";
import { supabase, supabaseConfigured } from "./lib/supabase";
import {
  formatEventWhen,
  homeFor,
  hoursUntil,
  qrPayload,
  statusLabel,
  ticketCaseFromType,
  type AccountRole,
  type EventRow,
  type GateScanRow,
  type ListingRow,
  type PaymentRow,
  type ProfileRow,
  type TicketRow,
  type TransferRow,
} from "./lib/types";
import {
  AccountScreen,
  AuthScreen,
  BuyerHomeScreen,
  GateHistoryScreen,
  LiveFaceBindScreen,
  LiveGateScreen,
  LiveHandoverScreen,
  LivePayScreen,
  LivePassQr,
  LiveRegisterScreen,
  MissingConfigScreen,
  PaymentStateCard,
  SellerHomeScreen,
  TransferListScreen,
} from "./screens/live";
import { DemoSwitcher, LoadingBlock, RoleTabBar, StatusBanner } from "./ui/chrome";

type IconProps = { className?: string };

const photos = {
  hero: "https://images.unsplash.com/photo-1583795484071-3c453e3a7c71?auto=format&fit=crop&w=1200&q=88",
  event:
    "https://images.unsplash.com/photo-1615040828700-db6eb9616c6f?auto=format&fit=crop&w=800&q=86",
  related: [
    "https://images.unsplash.com/photo-1499364615650-ec38552f4f34?auto=format&fit=crop&w=500&q=82",
    "https://images.unsplash.com/photo-1546707012-c46675f12716?auto=format&fit=crop&w=500&q=82",
    "https://images.unsplash.com/photo-1509824227185-9c5a01ceba0d?auto=format&fit=crop&w=500&q=82",
    "https://images.unsplash.com/photo-1574282775995-e87dc2a0c4fd?auto=format&fit=crop&w=500&q=82",
    "https://images.unsplash.com/photo-1609800029525-b91fdea39774?auto=format&fit=crop&w=500&q=82",
    "https://images.unsplash.com/photo-1429514513361-8fa32282fd5f?auto=format&fit=crop&w=500&q=82",
  ],
};

function MenuIcon({ className = "" }: IconProps) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path
        d="M4 7h16M4 12h16M4 17h16"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
      />
    </svg>
  );
}

function SearchIcon({ className = "" }: IconProps) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <circle cx="10.8" cy="10.8" r="6.4" stroke="currentColor" strokeWidth="1.8" />
      <path d="m16 16 4 4" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
    </svg>
  );
}

function UserIcon({ className = "" }: IconProps) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <circle cx="12" cy="8" r="3.2" stroke="currentColor" strokeWidth="1.7" />
      <path
        d="M5.7 19c.6-3.1 2.9-5 6.3-5s5.7 1.9 6.3 5"
        stroke="currentColor"
        strokeWidth="1.7"
        strokeLinecap="round"
      />
    </svg>
  );
}

function ArrowIcon({ className = "" }: IconProps) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path
        d="M5 12h14m-5-5 5 5-5 5"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function BackIcon({ className = "" }: IconProps) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path
        d="m14.5 5-7 7 7 7"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function ShieldIcon({ className = "" }: IconProps) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path
        d="M12 3.7 19 6v5.4c0 4.2-2.6 7.4-7 9-4.4-1.6-7-4.8-7-9V6l7-2.3Z"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinejoin="round"
      />
      <path
        d="m8.8 12.1 2.1 2.1 4.4-4.5"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function LockIcon({ className = "" }: IconProps) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <rect x="5" y="10" width="14" height="10" rx="2" stroke="currentColor" strokeWidth="1.6" />
      <path d="M8.5 10V7.5a3.5 3.5 0 0 1 7 0V10" stroke="currentColor" strokeWidth="1.6" />
    </svg>
  );
}

function CheckIcon({ className = "" }: IconProps) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path
        d="m5.5 12.5 4.2 4.2 8.8-9.2"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function FaceScanIcon({ className = "" }: IconProps) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path
        d="M4 8.5v-2A2.5 2.5 0 0 1 6.5 4h2M15.5 4h2A2.5 2.5 0 0 1 20 6.5v2M20 15.5v2a2.5 2.5 0 0 1-2.5 2.5h-2M8.5 20h-2A2.5 2.5 0 0 1 4 17.5v-2"
        stroke="currentColor"
        strokeWidth="1.7"
        strokeLinecap="round"
      />
      <circle cx="9.4" cy="10.4" r="1" fill="currentColor" />
      <circle cx="14.6" cy="10.4" r="1" fill="currentColor" />
      <path
        d="M9.2 14.4c1.6 1.4 4 1.4 5.6 0"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinecap="round"
      />
    </svg>
  );
}

function ClockIcon({ className = "" }: IconProps) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <circle cx="12" cy="12" r="7.6" stroke="currentColor" strokeWidth="1.7" />
      <path
        d="M12 8v4.3l2.8 1.8"
        stroke="currentColor"
        strokeWidth="1.7"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function UploadIcon({ className = "" }: IconProps) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path
        d="M12 15V5m-4 4 4-4 4 4"
        stroke="currentColor"
        strokeWidth="1.7"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M5 14.5v3A2.5 2.5 0 0 0 7.5 20h9a2.5 2.5 0 0 0 2.5-2.5v-3"
        stroke="currentColor"
        strokeWidth="1.7"
        strokeLinecap="round"
      />
    </svg>
  );
}

function SendIcon({ className = "" }: IconProps) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path
        d="M20 4 10.5 13.5M20 4l-6 16-3.5-6.5L4 10l16-6Z"
        stroke="currentColor"
        strokeWidth="1.7"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function PlusIcon({ className = "" }: IconProps) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path d="M12 5v14M5 12h14" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
    </svg>
  );
}

function AlertIcon({ className = "" }: IconProps) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path
        d="M12 4.5 20.5 19h-17L12 4.5Z"
        stroke="currentColor"
        strokeWidth="1.7"
        strokeLinejoin="round"
      />
      <path d="M12 10v4" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" />
      <circle cx="12" cy="16.6" r=".95" fill="currentColor" />
    </svg>
  );
}

function TicketMark({ light = false }: { light?: boolean }) {
  return (
    <div className={`ticket-mark ${light ? "ticket-mark--light" : ""}`} aria-label="GatePass">
      <svg viewBox="0 0 28 28" fill="none" aria-hidden="true">
        <path
          d="M4.8 7.5A2.7 2.7 0 0 1 7.5 4.8h13A2.7 2.7 0 0 1 23.2 7.5v3.3a3.3 3.3 0 0 0 0 6.4v3.3a2.7 2.7 0 0 1-2.7 2.7h-13a2.7 2.7 0 0 1-2.7-2.7v-3.3a3.3 3.3 0 0 0 0-6.4V7.5Z"
          fill="currentColor"
        />
        <path d="M14 8.2v11.6" stroke="white" strokeWidth="1.5" strokeDasharray="2.2 2.2" />
      </svg>
      <span>GatePass</span>
    </div>
  );
}

function ArrivalHeader({
  signedIn,
  onSignIn,
  onResale,
  onMyTicket,
}: {
  signedIn: boolean;
  onSignIn: () => void;
  onResale: () => void;
  onMyTicket: () => void;
}) {
  return (
    <header className="arrival-header">
      <TicketMark />
      <nav className="arrival-nav" aria-label="Main navigation">
        <button onClick={onResale}>Sell</button>
        <button onClick={onMyTicket}>Wallet</button>
        <button className="sign-in" onClick={onSignIn}>
          {signedIn ? "Account" : "Sign in"}
        </button>
      </nav>
    </header>
  );
}

const levelHeadline: Record<number, string> = {
  1: "Level 2 at 50 Credit waives your seller deposit.",
  2: "Reach 75 Credit for Lv3 · the top unpaid queue rank.",
  3: "Top unpaid rank · eligible for Lv4 Verified Guardian.",
  4: "Verified Guardian · matched before Lv3 in resale.",
};

function ArrivalScreen({
  fanClubLevel,
  signedIn,
  onSearch,
  onSignIn,
  onResale,
  onMyTicket,
  onBenefits,
  onRegister,
}: {
  fanClubLevel: number;
  signedIn: boolean;
  onSearch: (query: string) => void;
  onSignIn: () => void;
  onResale: () => void;
  onMyTicket: () => void;
  onBenefits: () => void;
  onRegister: () => void;
}) {
  const [query, setQuery] = useState("");
  const level = clubLevels[fanClubLevel - 1] ?? clubLevels[2];
  const credit = demoCreditByLevel[fanClubLevel] ?? 76;

  function submit(event: FormEvent) {
    event.preventDefault();
    onSearch(query.trim() || "live music");
  }

  return (
    <div className="screen arrival-screen">
      <ArrivalHeader signedIn={signedIn} onSignIn={onSignIn} onResale={onResale} onMyTicket={onMyTicket} />
      <main className="arrival-main">
        <div className="arrival-copy">
          <p className="eyebrow">Venue-side · Face-bound resale</p>
          <h1>Bought it anywhere. Enter as you.</h1>
        </div>
        <p className="mt-2.5 max-w-[330px] text-[9px] leading-[1.5] text-[#637370]">
          Register your already-bought ticket from Cityline, URBTIX or HKTIX. A venue-side, face-bound
          check means a copied QR can’t take your seat. Payment held until 24 hours after the show.
          Refunded if entry fails. HK$0 seller fee. HK$30 buyer fee.
        </p>

        <div className="mt-4 grid grid-cols-2 gap-2">
          <button
            className="rounded-[3px_3px_14px_3px] border border-[#07182e] bg-[#07182e] p-3 text-left text-white transition-transform active:scale-[0.98]"
            onClick={onRegister}
          >
            <span className="flex items-center justify-between">
              <FaceScanIcon className="h-5 w-5 text-[#4df5bf]" />
              <small className="rounded-full border border-[#4df5bf]/40 px-1.5 py-0.5 font-['Space_Grotesk'] text-[6px] font-bold tracking-[0.08em] text-[#4df5bf]">
                UP TO 3
              </small>
            </span>
            <strong className="mt-3 block font-['Space_Grotesk'] text-[13px] leading-[1.05] tracking-[-0.02em]">
              Register ticket
            </strong>
            <small className="mt-1 block text-[7px] leading-[1.35] text-[#a9bcc0]">
              Register your already-bought ticket
            </small>
          </button>
          <button
            className="rounded-[3px_3px_14px_3px] border border-[#cbdad6] bg-white p-3 text-left text-[#07182e] transition-transform active:scale-[0.98]"
            onClick={onResale}
          >
            <span className="flex items-center justify-between">
              <SendIcon className="h-5 w-5 text-[#2f7965]" />
              <small className="rounded-full bg-[#edfff9] px-1.5 py-0.5 font-['Space_Grotesk'] text-[6px] font-bold tracking-[0.08em] text-[#1f7a60]">
                HK$0 SELLER FEE · HK$30 BUYER FEE
              </small>
            </span>
            <strong className="mt-3 block font-['Space_Grotesk'] text-[13px] leading-[1.05] tracking-[-0.02em]">
              Sell or transfer
            </strong>
            <small className="mt-1 block text-[7px] leading-[1.35] text-[#687875]">
              Face-bound resale &amp; friend transfers
            </small>
          </button>
        </div>

        <section className="mt-3 rounded-[3px_3px_16px_3px] border border-[#cbdad6] bg-white p-3.5 shadow-[0_8px_22px_rgba(7,24,46,0.05)]">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <span className="grid h-9 w-9 place-items-center rounded-full bg-[#07182e] text-[#4df5bf]">
                <ShieldIcon className="h-5 w-5" />
              </span>
              <span>
                <small className="block font-['Space_Grotesk'] text-[7px] font-bold tracking-[0.12em] text-[#477069]">
                  VERIFIED FAN CLUB · {FAN_CLUB_NAME.toUpperCase()}
                </small>
                <strong className="mt-1 block font-['Space_Grotesk'] text-[13px] leading-none text-[#07182e]">
                  Level {level.level} · {level.name}
                </strong>
              </span>
            </div>
            <button
              className="border-b border-[#78908a] pb-0.5 text-[7px] font-bold text-[#526963]"
              onClick={onBenefits}
            >
              Queue priority
            </button>
          </div>
          <div className="mt-3 grid grid-cols-[92px_1fr] items-center gap-3">
            <div className="relative h-[108px] overflow-hidden rounded-[3px_3px_12px_3px] bg-[#07182e]">
              {/* Candy dropping into the jar */}
              <span className="absolute left-[44px] top-1 z-10 h-2.5 w-2.5 animate-bounce rounded-full bg-[#ffb3c7] shadow-[inset_-1px_-1px_0_rgba(0,0,0,0.12)]" />
              {/* Sparkle */}
              <span className="absolute right-3 top-3 z-10 h-1.5 w-1.5 animate-ping rounded-full bg-[#4df5bf]" />
              <span className="absolute left-3 top-6 z-10 h-1 w-1 animate-pulse rounded-full bg-white" />
              <div className="absolute left-[9px] top-[10px] h-[132px] w-[104px] origin-top-left scale-[0.72]">
                <CandyJar exp={credit} target={100} level={level.level} effects />
              </div>
            </div>

            <div>
              <div className="flex items-center justify-between">
                <span className="font-['Space_Grotesk'] text-[7px] font-bold tracking-[0.1em] text-[#637572]">
                  CLUB CREDIT JAR
                </span>
                <span className="animate-pulse rounded-full bg-[#edfff9] px-1.5 py-0.5 text-[7px] font-bold text-[#2f7965]">
                  +8 SYNCED
                </span>
              </div>
              <strong className="mt-1.5 block font-['Space_Grotesk'] text-[24px] leading-none text-[#07182e]">
                {credit}
                <span className="text-[11px] text-[#7b8986]"> / 100</span>
              </strong>
              <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-[#dfe8e5]">
                <div
                  className="h-full rounded-full bg-[linear-gradient(90deg,#4df5bf,#8fc2ff,#ffb3c7)] transition-[width] duration-1000"
                  style={{ width: `${credit}%` }}
                />
              </div>
              <p className="mt-2 text-[7px] leading-[1.4] text-[#6f7f7b]">
                {levelHeadline[level.level]}
              </p>
            </div>
          </div>
        </section>

        <form className="search-pill" onSubmit={submit}>
          <SearchIcon />
          <input
            aria-label="Search concerts, singers, or venues"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Search artist, concert, or venue"
          />
          <button type="submit" aria-label="Submit search">
            <ArrowIcon />
          </button>
        </form>
        <p className="search-hint">Find a concert to register or browse verified resale</p>

        <button className="hero-card" onClick={() => onSearch("Neon Harbour Live")}>
          <style>{`
            .hero-slide, .hero-count-step { animation: hero-cycle 12s infinite both; }
            .hero-slide-2, .hero-count-step-2 { animation-delay: 4s; }
            .hero-slide-3, .hero-count-step-3 { animation-delay: 8s; }
            .hero-slide { opacity: 0; }
            .hero-slide-1 { opacity: 1; }
            @keyframes hero-cycle {
              0% { opacity: 0; }
              4% { opacity: 1; }
              33% { opacity: 1; }
              37% { opacity: 0; }
              100% { opacity: 0; }
            }
            @media (prefers-reduced-motion: reduce) {
              .hero-slide, .hero-count-step { animation: none; }
              .hero-slide-2, .hero-slide-3, .hero-count-step-2, .hero-count-step-3 { opacity: 0; }
            }
          `}</style>
          <img
            className="hero-slide hero-slide-1"
            src={photos.hero}
            alt="A concert crowd watching a brightly lit stage"
          />
          <img
            className="hero-slide hero-slide-2"
            src={photos.event}
            alt="Performers under blue stage lights"
          />
          <img
            className="hero-slide hero-slide-3"
            src={photos.related[0]}
            alt="A band playing live on stage"
          />
          <span className="hero-shade" />
          <span className="hero-content">
            <span className="hero-kicker">
              <span /> Featured in Hong Kong
            </span>
            <strong>
              Live belongs
              <br />
              to real fans.
            </strong>
            <span className="hero-link">
              Browse verified resale <ArrowIcon />
            </span>
          </span>
          <span className="hero-count" aria-label="Slideshow, 3 photos">
            <span className="grid">
              {["01", "02", "03"].map((number, index) => (
                <span
                  className={`hero-count-step hero-count-step-${index + 1} col-start-1 row-start-1`}
                  key={number}
                >
                  {number} / 03
                </span>
              ))}
            </span>
          </span>
        </button>

        <div className="trust-row" aria-label="Face check principles">
          <span>Consented face check</span>
          <i />
          <span>No HKID</span>
          <i />
          <span>PDPO-aware</span>
        </div>
      </main>
    </div>
  );
}

type TicketCase = 1 | 2 | 3;

type EventData = {
  name: string;
  venue: string;
  location: string;
  date: string;
  dateNumber: string;
  month: string;
  day: string;
  time: string;
  price: number;
  soldOut: boolean;
  photo: string;
  /** External primary platform the fan bought from — GatePass never sells primary tickets. */
  primaryPlatform: string;
  /** Concert-dependent venue policy for lost physical tickets. */
  backupFaceEntry: boolean;
};

const featuredEvent: EventData = {
  name: "Neon Harbour Live",
  venue: "AsiaWorld–Arena",
  location: "Chek Lap Kok",
  date: "24 NOV",
  dateNumber: "24",
  month: "NOV",
  day: "SUN",
  time: "8:00 PM",
  price: 680,
  soldOut: true,
  photo: photos.event,
  primaryPlatform: "Cityline",
  backupFaceEntry: true,
};

const relatedEvents: EventData[] = [
  {
    name: "Harbour Lights",
    venue: "AsiaWorld–Expo",
    location: "Chek Lap Kok",
    date: "18 OCT",
    dateNumber: "18",
    month: "OCT",
    day: "SAT",
    time: "7:30 PM",
    price: 480,
    soldOut: false,
    photo: photos.related[0],
    primaryPlatform: "Cityline",
    backupFaceEntry: false,
  },
  {
    name: "Mira Chen",
    venue: "Hong Kong Coliseum",
    location: "Hung Hom",
    date: "02 NOV",
    dateNumber: "02",
    month: "NOV",
    day: "SUN",
    time: "8:15 PM",
    price: 780,
    soldOut: true,
    photo: photos.related[1],
    primaryPlatform: "URBTIX",
    backupFaceEntry: true,
  },
  {
    name: "Afterglow",
    venue: "KITEC Music Zone",
    location: "Kowloon Bay",
    date: "14 NOV",
    dateNumber: "14",
    month: "NOV",
    day: "FRI",
    time: "8:00 PM",
    price: 420,
    soldOut: false,
    photo: photos.related[2],
    primaryPlatform: "Trip.com",
    backupFaceEntry: false,
  },
  {
    name: "The Paper Kites",
    venue: "The Box, Freespace",
    location: "West Kowloon",
    date: "23 NOV",
    dateNumber: "23",
    month: "NOV",
    day: "SUN",
    time: "7:45 PM",
    price: 560,
    soldOut: false,
    photo: photos.related[3],
    primaryPlatform: "URBTIX",
    backupFaceEntry: true,
  },
  {
    name: "City Echoes",
    venue: "MacPherson Stadium",
    location: "Mong Kok",
    date: "06 DEC",
    dateNumber: "06",
    month: "DEC",
    day: "SAT",
    time: "8:15 PM",
    price: 380,
    soldOut: true,
    photo: photos.related[4],
    primaryPlatform: "URBTIX",
    backupFaceEntry: false,
  },
  {
    name: "Night & Day",
    venue: "Queen Elizabeth Stadium",
    location: "Wan Chai",
    date: "19 DEC",
    dateNumber: "19",
    month: "DEC",
    day: "FRI",
    time: "8:30 PM",
    price: 620,
    soldOut: false,
    photo: photos.related[5],
    primaryPlatform: "URBTIX",
    backupFaceEntry: true,
  },
];

const allEvents: EventData[] = [featuredEvent, ...relatedEvents];

// Locked system parameters.
const MAX_TICKETS_PER_CONCERT = 3;
const BUYER_HANDLING_FEE = 30;
const SELLER_FEE = 0;
const FAN_CLUB_NAME = "Neon Harbour FC";
const demoCreditByLevel: Record<number, number> = { 1: 35, 2: 62, 3: 76, 4: 82 };

/** Unverified seller pre-authorisation: 10% of listing price, min HK$100 / max HK$200. */
function sellerDepositFor(price: number) {
  return Math.min(200, Math.max(100, Math.round(price * 0.1)));
}

/** Deterministic short hex string for demo hashes, tokens and barcode IDs. */
function shortHash(seed: string) {
  let hash = 2166136261;
  for (let index = 0; index < seed.length; index += 1) {
    hash ^= seed.charCodeAt(index);
    hash = Math.imul(hash, 16777619);
  }
  return (hash >>> 0).toString(16).padStart(8, "0");
}

const ticketCaseInfo: Record<
  TicketCase,
  { label: string; title: string; short: string; hint: string; rule: string }
> = {
  1: {
    label: "CASE 1",
    title: "Online E-Ticket",
    short: "E-ticket",
    hint: "External QR",
    rule: "The external QR string stays unchanged. Seller A and Buyer B both complete face scans, then the venue gate list moves this barcode to Face_Hash_B.",
  },
  2: {
    label: "CASE 2",
    title: "Physical — Not Collected",
    short: "Physical · not collected",
    hint: "T-72h cutoff",
    rule: "Digital transfer closes at T-72h; after it, Seller A is out of the loop. From T-72h to T-24h only Buyer B collects the stub, with certification + face check.",
  },
  3: {
    label: "CASE 3",
    title: "Physical — In Hand",
    short: "Physical · in hand",
    hint: "15-min meetup",
    rule: "A buyer request locks the ticket (Queue code + Face). At the meetup, A and B must both complete face scans within 15 minutes to prove a live handover.",
  },
};

function EventHeader({
  onBack,
  onNotice,
}: {
  onBack: () => void;
  onNotice: (message: string) => void;
}) {
  return (
    <header className="event-header">
      <button className="icon-button" aria-label="Back to home" onClick={onBack}>
        <BackIcon />
      </button>
      <TicketMark />
      <div className="event-actions">
        <button className="icon-button" aria-label="Search" onClick={onBack}>
          <SearchIcon />
        </button>
        <button
          className="profile-button"
          aria-label="Profile"
          onClick={() => onNotice("Open Sign in from Home")}
        >
          <UserIcon />
        </button>
      </div>
    </header>
  );
}

function EventScreen({
  event,
  heldCount,
  onBack,
  onNotice,
  onBrowseResale,
  onSellResale,
  onRegister,
  onSelectEvent,
}: {
  event: EventData;
  heldCount: number;
  onBack: () => void;
  onNotice: (message: string) => void;
  onBrowseResale: () => void;
  onSellResale: () => void;
  onRegister: () => void;
  onSelectEvent: (event: EventData) => void;
}) {
  return (
    <div className="screen event-screen">
      <EventHeader onBack={onBack} onNotice={onNotice} />
      <main className="event-main">
        <p className="breadcrumb">HOME / LIVE MUSIC / HONG KONG</p>

        <section className="event-spotlight">
          <div className="event-info">
            <span className={`event-badge ${event.soldOut ? "is-sold-out" : ""}`}>
              {event.soldOut ? "PRIMARY SOLD OUT" : "PRIMARY ON SALE"}
            </span>
            <h1>{event.name}</h1>
            <div className="event-date">
              <strong>{event.dateNumber}</strong>
              <span>
                {event.month}
                <br />
                {event.day}
              </span>
            </div>
            <p className="event-time">{event.time}</p>
            <p className="event-venue">
              {event.venue}
              <br />
              {event.location}
            </p>
          </div>
          <div className="event-art">
            <img src={event.photo} alt={`${event.name} live event`} />
            <div className="price-tag">
              <span>FACE VALUE</span>
              <strong>HK${event.price}</strong>
            </div>
          </div>
        </section>
        <p className="mt-2 px-1 text-[7px] leading-[1.45] text-[#6c7c79]">
          Primary tickets are sold by {event.primaryPlatform}, not GatePass. We protect them after
          purchase — from resale to the venue gate.
        </p>

        <section className="mt-2.5 overflow-hidden rounded-[3px_3px_14px_3px] border border-[#d5dfdd] bg-white">
          <div className="flex items-center gap-2.5 px-3 py-2.5">
            <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-[#07182e] text-[#4df5bf]">
              <FaceScanIcon className="h-[18px] w-[18px]" />
            </span>
            <span className="min-w-0">
              <small className="block truncate font-['Space_Grotesk'] text-[6.5px] font-bold tracking-[0.1em] text-[#477069]">
                VENUE PARTNER · {event.venue.toUpperCase()}
              </small>
              <strong className="mt-1 block text-[9px] leading-[1.3] text-[#07182e]">
                Face kiosk at the gate · copied QRs are redirected
              </strong>
            </span>
          </div>
          <div className="flex items-center justify-between gap-2 border-t border-[#e1e8e6] bg-[#f6faf9] px-3 py-2">
            <span className="font-['Space_Grotesk'] text-[6.5px] font-bold tracking-[0.1em] text-[#6b7b78]">
              CONCERT POLICY
            </span>
            <BackupPolicyBadge enabled={event.backupFaceEntry} />
          </div>
        </section>

        <div className="mt-2.5 grid grid-cols-2 gap-2">
          <button className="event-cta event-cta--ghost" onClick={onRegister}>
            <strong>Register Your Ticket (Up to 3)</strong>
            <small>
              {heldCount} / {MAX_TICKETS_PER_CONCERT} held · scan external QR
            </small>
          </button>
          <button className="event-cta" onClick={onBrowseResale}>
            <strong>
              Browse Verified Resale <ArrowIcon />
            </strong>
            <small>Face-bound · +HK${BUYER_HANDLING_FEE} handling</small>
          </button>
        </div>
        <button className="event-sell-link" onClick={onSellResale}>
          Already registered? Sell or transfer · seller fee HK${SELLER_FEE} <ArrowIcon />
        </button>

        <section className="similar-section">
          <div className="section-heading">
            <div>
              <p className="eyebrow">More on stage</p>
              <h2>You may also like</h2>
            </div>
            <button onClick={() => onNotice("All events coming soon")}>View all</button>
          </div>
          <div className="event-grid">
            {relatedEvents.map((relatedEvent) => (
              <button
                className={`mini-card ${relatedEvent.name === event.name ? "is-current" : ""}`}
                key={relatedEvent.name}
                onClick={() => {
                  onSelectEvent(relatedEvent);
                  document.querySelector(".event-screen")?.scrollTo({ top: 0, behavior: "smooth" });
                }}
              >
                <div className="mini-image">
                  <img src={relatedEvent.photo} alt="" />
                  <span>{relatedEvent.date}</span>
                </div>
                <div className="mini-copy">
                  <strong>{relatedEvent.name}</strong>
                  <span>{relatedEvent.venue}</span>
                  <small className={relatedEvent.soldOut ? "sold" : ""}>
                    {relatedEvent.soldOut
                      ? "Primary sold out · Resale"
                      : `Face HK$${relatedEvent.price} · ${relatedEvent.primaryPlatform}`}
                  </small>
                </div>
              </button>
            ))}
          </div>
        </section>
      </main>
    </div>
  );
}

function FlowHeader({
  title,
  onBack,
  onHome,
}: {
  title: string;
  onBack: () => void;
  onHome: () => void;
}) {
  return (
    <header className="flow-header">
      <button className="icon-button" aria-label="Go back" onClick={onBack}>
        <BackIcon />
      </button>
      <div>
        <TicketMark />
        <span>{title}</span>
        <small className="flow-proxy">Venue-side proxy · Anti-fraud</small>
      </div>
      <button className="flow-home" onClick={onHome}>
        Home
      </button>
    </header>
  );
}

function BackupPolicyBadge({
  enabled,
  tone = "light",
}: {
  enabled: boolean;
  tone?: "light" | "dark";
}) {
  const palette = enabled
    ? tone === "dark"
      ? "border-[#4df5bf]/50 bg-[#4df5bf]/10 text-[#4df5bf]"
      : "border-[#9adbc6] bg-[#edfff9] text-[#1f7a60]"
    : tone === "dark"
      ? "border-[#ffd36b]/50 bg-[#ffd36b]/10 text-[#ffd36b]"
      : "border-[#ecd29b] bg-[#fff8e8] text-[#8a5a00]";
  return (
    <span
      className={`inline-flex shrink-0 items-center gap-1 rounded-full border px-2 py-1 font-['Space_Grotesk'] text-[6.5px] font-bold tracking-[0.06em] ${palette}`}
    >
      {enabled ? <FaceScanIcon className="h-3 w-3" /> : <AlertIcon className="h-3 w-3" />}
      {enabled ? "BACKUP FACE ENTRY: ENABLED" : "PHYSICAL STUB STRICTLY REQUIRED"}
    </span>
  );
}

function CaseBadge({ ticketCase }: { ticketCase: TicketCase }) {
  const info = ticketCaseInfo[ticketCase];
  return (
    <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-[#07182e] px-2 py-1 font-['Space_Grotesk'] text-[6.5px] font-bold tracking-[0.06em] text-[#4df5bf]">
      {info.label} · {info.short.toUpperCase()}
    </span>
  );
}

function FaceRing({
  state,
  size = 64,
  label,
}: {
  state: "idle" | "scanning" | "done";
  size?: number;
  label?: string;
}) {
  return (
    <span
      className={`face-ring is-${state}`}
      style={{ width: size, height: size }}
      role={label ? "img" : undefined}
      aria-label={label}
    >
      <span className="face-ring-view">{state === "done" ? <CheckIcon /> : <UserIcon />}</span>
    </span>
  );
}

type ClubLevel = {
  level: number;
  name: string;
  unlock: string;
  queueRank: string;
  queueNote: string;
  depositWaived: boolean;
  price: string | null;
  perkTier: string;
  perks: string[];
  benefits: string[];
};

// Fan Credit only affects the Resale Priority Queue — no primary-sale perks.
const clubLevels: ClubLevel[] = [
  {
    level: 1,
    name: "Member",
    unlock: "Club-verified member",
    queueRank: "4th",
    queueNote: "After Lv2–Lv4",
    depositWaived: false,
    price: null,
    perkTier: "Digital keepsake",
    perks: ["Attendance POAP", "Gate & queue alerts"],
    benefits: [
      "Face-bound resale access",
      "Same-level FCFS in queue",
      "Hold up to 3 tickets / concert",
      "Seller deposit: 10% pre-auth",
    ],
  },
  {
    level: 2,
    name: "Active Fan",
    unlock: "Club syncs at 50 Credit",
    queueRank: "3rd",
    queueNote: "Ahead of Lv1",
    depositWaived: true,
    price: null,
    perkTier: "Club lanyard pickup",
    perks: ["Woven lanyard & holder", "Holographic postcard"],
    benefits: [
      "Seller deposit waived (HK$0)",
      "Matched ahead of Lv1",
      "Face-bound friend transfers",
      "Early resale alerts",
    ],
  },
  {
    level: 3,
    name: "Core Fan",
    unlock: "Club syncs at 75 Credit",
    queueRank: "2nd",
    queueNote: "Top unpaid rank",
    depositWaived: true,
    price: null,
    perkTier: "Official tote & poster",
    perks: ["Canvas concert tote", "Numbered mini poster"],
    benefits: [
      "Top unpaid queue rank",
      "Matched ahead of Lv1–Lv2",
      "Seller deposit waived (HK$0)",
      "Unlocks Level 4 eligibility",
    ],
  },
  {
    level: 4,
    name: "Verified Guardian",
    unlock: "Lv3 required · paid pass",
    queueRank: "1st",
    queueNote: "Matched before Lv3",
    depositWaived: true,
    price: "HK$28/mo · HK$198/yr",
    perkTier: "Guardian perk desk",
    perks: ["Engraved member card", "Priority perk pickup"],
    benefits: [
      "Matched before Lv3 · FCFS within Lv4",
      "Anti-bot & identity pass",
      "Seller deposit waived (HK$0)",
      "Lv3 prerequisite — no pay-to-skip",
    ],
  },
];

function CandyJar({
  exp,
  target,
  level,
  effects = false,
}: {
  exp: number;
  target: number;
  level?: number;
  effects?: boolean;
}) {
  // Lv1–Lv3 come from club-synced Credit; Lv4 is a paid pass, so it only appears when passed explicitly.
  const currentLevel = level ?? (exp >= 75 ? 3 : exp >= 50 ? 2 : 1);
  const styles = {
    1: {
      w: 29,
      r: 5,
      rb: 8,
      lid: "#9fb1bd",
      lidDark: "#7f939f",
      tint: "rgba(159,177,189,.12)",
      colors: ["#ffffff", "#b9c7d1", "#8fc2ff"],
    },
    2: {
      w: 34,
      r: 9,
      rb: 14,
      lid: "#8fc2ff",
      lidDark: "#6aa6eb",
      tint: "rgba(143,194,255,.12)",
      colors: ["#ffffff", "#8fc2ff", "#ffb3c7", "#b9fbe4"],
    },
    3: {
      w: 37,
      r: 9,
      rb: 13,
      lid: "#4df5bf",
      lidDark: "#37c99a",
      tint: "rgba(77,245,191,.12)",
      colors: ["#4df5bf", "#ffffff", "#8fc2ff", "#ffb3c7", "#b9fbe4"],
    },
    4: {
      w: 40,
      r: 14,
      rb: 20,
      lid: "#ffd36b",
      lidDark: "#e5ac2c",
      tint: "rgba(255,211,107,.14)",
      colors: ["#ffd36b", "#4df5bf", "#ffffff", "#ffb3c7", "#8fc2ff"],
    },
  }[currentLevel]!;

  const progress = Math.min(exp / target, 1);
  const left = 52 - styles.w;
  const width = styles.w * 2;
  const bottom = 124;
  const innerTop = 36;
  const innerBottom = 122;
  const fillTop = innerBottom - (innerBottom - innerTop) * progress;
  const bodyPath = (top: number) =>
    `M${left + styles.r} ${top}h${width - styles.r * 2}q${styles.r} 0 ${styles.r} ${styles.r}v${
      bottom - top - styles.r - styles.rb
    }q0 ${styles.rb} -${styles.rb} ${styles.rb}H${left + styles.rb}q-${styles.rb} 0 -${styles.rb} -${
      styles.rb
    }V${top + styles.r}q0 -${styles.r} ${styles.r} -${styles.r}Z`;
  const clipId = `jar-inside-${currentLevel}`;

  const candies: Array<{ x: number; y: number; color: string; wrapped: boolean }> = [];
  const columns = Math.floor((width - 12) / 11.5);
  for (let row = 0; row < 8; row += 1) {
    for (let col = 0; col <= columns; col += 1) {
      const x = left + 8 + col * 11.5 + (row % 2 ? 5.5 : 0);
      const y = 116 - row * 10.5 + ((col * 7) % 3);
      if (x > left + width - 6 || y < fillTop + 4) continue;
      candies.push({
        x,
        y,
        color: styles.colors[(row * 3 + col) % styles.colors.length],
        wrapped: currentLevel > 1 && (row + col) % 4 === 0,
      });
    }
  }

  const nextLabel =
    currentLevel >= 4 ? "MAX" : currentLevel === 3 ? "LV4 PASS" : `LV ${currentLevel + 1}`;
  const nextThreshold = [50, 75, 75, target][currentLevel - 1] ?? target;
  const markerY = innerBottom - (innerBottom - innerTop) * Math.min(nextThreshold / target, 1);

  return (
    <svg
      className="candy-jar"
      viewBox="0 0 104 132"
      role="img"
      aria-label={`Level ${currentLevel} candy jar ${Math.round(progress * 100)} percent full: ${exp} of ${target} Credit`}
    >
      <defs>
        <clipPath id={clipId}>
          <path d={bodyPath(34)} />
        </clipPath>
      </defs>

      {currentLevel === 4 && (
        <ellipse cx="52" cy="78" rx="50" ry="56" fill="rgba(255,211,107,.12)" />
      )}

      {/* Animated level effects are enabled only for the selected Arrival card instance. */}
      {effects && currentLevel === 1 && (
        <g aria-hidden="true" fill="#d9f3ff">
          <circle cx="32" cy="111" r="2">
            <animate attributeName="cy" values="111;70;111" dur="3.2s" repeatCount="indefinite" />
            <animate attributeName="opacity" values="0;.8;0" dur="3.2s" repeatCount="indefinite" />
          </circle>
          <circle cx="70" cy="102" r="1.5">
            <animate
              attributeName="cy"
              values="102;61;102"
              dur="3.2s"
              begin=".9s"
              repeatCount="indefinite"
            />
            <animate
              attributeName="opacity"
              values="0;.65;0"
              dur="3.2s"
              begin=".9s"
              repeatCount="indefinite"
            />
          </circle>
        </g>
      )}
      {effects && currentLevel === 2 && (
        <g aria-hidden="true">
          <circle cx="34" cy="20" r="3.5" fill="#ffb3c7">
            <animate attributeName="cy" values="15;29;15" dur="1.8s" repeatCount="indefinite" />
            <animate attributeName="opacity" values="0;1;0" dur="1.8s" repeatCount="indefinite" />
          </circle>
          <circle cx="70" cy="18" r="3" fill="#8fc2ff">
            <animate
              attributeName="cy"
              values="13;28;13"
              dur="1.8s"
              begin=".6s"
              repeatCount="indefinite"
            />
            <animate
              attributeName="opacity"
              values="0;1;0"
              dur="1.8s"
              begin=".6s"
              repeatCount="indefinite"
            />
          </circle>
        </g>
      )}
      {effects && currentLevel === 3 && (
        <g aria-hidden="true" fill="#4df5bf">
          <path d="M14 54l1.6 4.2 4.2 1.6-4.2 1.6-1.6 4.2-1.6-4.2-4.2-1.6 4.2-1.6Z">
            <animate
              attributeName="opacity"
              values=".15;1;.15"
              dur="1.6s"
              repeatCount="indefinite"
            />
          </path>
          <path d="M90 78l1.3 3.4 3.4 1.3-3.4 1.3-1.3 3.4-1.3-3.4-3.4-1.3 3.4-1.3Z">
            <animate
              attributeName="opacity"
              values=".15;1;.15"
              dur="1.6s"
              begin=".8s"
              repeatCount="indefinite"
            />
          </path>
          <ellipse cx="52" cy="78" rx="42" ry="49" fill="none" stroke="#4df5bf" strokeWidth=".8">
            <animate attributeName="opacity" values="0;.5;0" dur="2.4s" repeatCount="indefinite" />
            <animate attributeName="rx" values="38;48;38" dur="2.4s" repeatCount="indefinite" />
            <animate attributeName="ry" values="44;55;44" dur="2.4s" repeatCount="indefinite" />
          </ellipse>
        </g>
      )}
      {effects && currentLevel === 4 && (
        <g aria-hidden="true" fill="none" stroke="#ffd36b">
          <ellipse cx="52" cy="75" rx="45" ry="52" strokeWidth="1.2">
            <animate
              attributeName="opacity"
              values=".1;.8;.1"
              dur="1.8s"
              repeatCount="indefinite"
            />
            <animate attributeName="rx" values="40;51;40" dur="1.8s" repeatCount="indefinite" />
            <animate attributeName="ry" values="47;59;47" dur="1.8s" repeatCount="indefinite" />
          </ellipse>
          <circle cx="52" cy="4" r="3" fill="#fff3c9" stroke="none">
            <animate attributeName="r" values="1.5;4;1.5" dur="1.2s" repeatCount="indefinite" />
            <animate attributeName="opacity" values=".4;1;.4" dur="1.2s" repeatCount="indefinite" />
          </circle>
        </g>
      )}
      <ellipse cx="52" cy="127" rx={styles.w + 8} ry="4" fill="rgba(0,0,0,.25)" />

      {/* Lid */}
      <rect x={52 - styles.w + 4} y="10" width={width - 8} height="11" rx="4" fill={styles.lid} />
      <rect
        x={52 - styles.w + 8}
        y="19"
        width={width - 16}
        height="9"
        rx="2"
        fill={styles.lidDark}
      />

      {/* Jar body */}
      <path
        d={bodyPath(30)}
        fill="rgba(255,255,255,.08)"
        stroke={currentLevel === 4 ? "#ffd36b" : "rgba(255,255,255,.65)"}
        strokeWidth="2"
      />

      <g clipPath={`url(#${clipId})`} className="candy-fill">
        <rect
          x={left}
          y={fillTop}
          width={width}
          height={innerBottom - fillTop + 4}
          fill={styles.tint}
        />
        {candies.map((candy, index) => (
          <g key={index} transform={`translate(${candy.x} ${candy.y})`}>
            {candy.wrapped && (
              <>
                <path d="M-9 -3 -5 0 -9 3Z" fill={candy.color} opacity=".8" />
                <path d="M9 -3 5 0 9 3Z" fill={candy.color} opacity=".8" />
              </>
            )}
            <circle r="5.2" fill={candy.color} />
            <circle cx="-1.7" cy="-1.8" r="1.4" fill="white" opacity=".75" />
          </g>
        ))}
      </g>

      {/* Level 2: ribbon bow */}
      {currentLevel === 2 && (
        <g>
          <rect x={left} y="30" width={width} height="4" fill="#ffb3c7" />
          <path d="M52 32 43 26v12Z M52 32 61 26v12Z" fill="#ffb3c7" />
          <circle cx="52" cy="32" r="2.5" fill="#ff8fae" />
        </g>
      )}

      {/* Level 3: trusted label tag */}
      {currentLevel === 3 && (
        <g>
          <rect x="36" y="90" width="32" height="15" rx="3" fill="#07182e" stroke="#4df5bf" />
          <text x="52" y="100" textAnchor="middle" fill="#4df5bf" fontSize="6.5" fontWeight="700">
            ★ LV 3
          </text>
        </g>
      )}

      {/* Level 4: crown and sparkles */}
      {currentLevel === 4 && (
        <g>
          <path
            d="M40 10 43 1l6 6 3-7 3 7 6-6 3 9Z"
            fill="#ffd36b"
            stroke="#e5ac2c"
            strokeWidth=".8"
          />
          <circle cx="52" cy="2.5" r="1.4" fill="#ffffff" />
          <path d="M8 40l1.5 4 4 1.5-4 1.5L8 51l-1.5-4-4-1.5 4-1.5Z" fill="#ffd36b" />
          <path d="M96 64l1.2 3 3 1.2-3 1.2-1.2 3-1.2-3-3-1.2 3-1.2Z" fill="#ffffff" />
          <rect x="32" y="90" width="40" height="15" rx="3" fill="#07182e" stroke="#ffd36b" />
          <text x="52" y="100" textAnchor="middle" fill="#ffd36b" fontSize="6" fontWeight="700">
            GUARDIAN
          </text>
        </g>
      )}

      <line
        x1={left + 2}
        x2={left + width - 2}
        y1={markerY}
        y2={markerY}
        stroke={styles.lid}
        strokeDasharray="3 3"
        strokeWidth="1"
      />
      <text
        x={left + width}
        y={markerY - 3}
        textAnchor="end"
        fill={styles.lid}
        fontSize="6"
        fontWeight="700"
      >
        {nextLabel}
      </text>
      <path
        d={`M${left + 5} 42v58`}
        stroke="white"
        strokeLinecap="round"
        strokeWidth="3"
        opacity=".22"
      />
    </svg>
  );
}

const levelProgressCopy: Record<number, string> = {
  1: "Your club syncs Level 2 at 50 Credit — that waives your seller deposit.",
  2: "Reach 75 Credit for Level 3 · Core Fan, the top unpaid queue rank.",
  3: "Top unpaid rank reached. Level 4 Verified Guardian is now unlockable.",
  4: "Verified Guardian active — matched before Lv3. Same-level FCFS still applies.",
};

function ClubBenefitsScreen({
  demoLevel,
  onChangeDemoLevel,
  onBack,
  onHome,
  onEarn,
  onNotice,
}: {
  demoLevel: number;
  onChangeDemoLevel: (level: number) => void;
  onBack: () => void;
  onHome: () => void;
  onEarn: () => void;
  onNotice: (message: string) => void;
}) {
  const current = clubLevels[demoLevel - 1];
  const credit = demoCreditByLevel[demoLevel];

  function toggleGuardian() {
    if (demoLevel === 3) {
      onChangeDemoLevel(4);
      onNotice("Verified Guardian active · HK$28/mo (demo)");
    } else if (demoLevel === 4) {
      onChangeDemoLevel(3);
      onNotice("Guardian pass paused · back to Level 3");
    }
  }

  return (
    <div className="screen benefits-screen">
      <FlowHeader title="Fan Club Priority" onBack={onBack} onHome={onHome} />
      <main className="px-4 pb-8 pt-5">
        <p className="font-['Space_Grotesk'] text-[8px] font-bold tracking-[0.12em] text-[#477069]">
          VERIFIED FAN CLUB PORTAL · RESALE ONLY
        </p>
        <h1 className="mt-1.5 font-['Space_Grotesk'] text-[30px] font-semibold leading-[1.02] tracking-[-0.045em] text-[#07182e]">
          Real fans,
          <br />
          first in the queue.
        </h1>
        <p className="mt-2.5 max-w-[335px] text-[9px] leading-[1.5] text-[#637370]">
          Your Verified Official Fan Club scores attendance, IG/TikTok and fan projects with its own
          rubric, then syncs Lv1–Lv3 here. Levels only decide your place in the Resale Priority
          Queue — there are no primary-sale perks.
        </p>

        <section className="mt-3.5 rounded-[3px_3px_14px_3px] border border-[#d5dfdd] bg-white p-3">
          <div className="flex items-center justify-between gap-2">
            <span className="font-['Space_Grotesk'] text-[7px] font-bold tracking-[0.1em] text-[#2f7965]">
              RESALE PRIORITY QUEUE
            </span>
            <span className="text-[7px] font-bold text-[#6b7b78]">
              Same level = first-come, first-served
            </span>
          </div>
          <div className="mt-2.5 flex items-center gap-1">
            {[4, 3, 2, 1].map((lv, index) => (
              <Fragment key={lv}>
                <span
                  className={`flex-1 rounded-[3px] border py-1.5 text-center font-['Space_Grotesk'] transition-colors ${
                    lv === demoLevel
                      ? "border-[#07182e] bg-[#07182e] text-[#4df5bf]"
                      : "border-[#d9e2e0] bg-[#f6f9f8] text-[#07182e]"
                  }`}
                >
                  <strong className="block text-[11px] leading-none">LV {lv}</strong>
                  <small className="mt-1 block text-[5.5px] font-bold tracking-[0.06em] opacity-80">
                    {clubLevels[lv - 1].name.toUpperCase()}
                  </small>
                </span>
                {index < 3 && <ArrowIcon className="h-3 w-3 shrink-0 text-[#8aa19b]" />}
              </Fragment>
            ))}
          </div>
        </section>

        <section className="mt-3 rounded-[3px_3px_18px_3px] bg-[#07182e] p-4 text-white">
          <div className="flex items-start justify-between gap-2">
            <span>
              <small className="font-['Space_Grotesk'] text-[7px] font-bold tracking-[0.1em] text-[#4df5bf]">
                SYNCED BY {FAN_CLUB_NAME.toUpperCase()}
              </small>
              <strong className="mt-1.5 block font-['Space_Grotesk'] text-[18px] leading-none">
                Level {demoLevel} · {current.name}
              </strong>
            </span>
            <span className="shrink-0 rounded-full border border-[#4df5bf]/50 px-2.5 py-1 font-['Space_Grotesk'] text-[8px] font-bold text-[#4df5bf]">
              {current.queueRank.toUpperCase()} IN QUEUE
            </span>
          </div>
          <div className="mt-3 grid grid-cols-[104px_1fr] items-center gap-3">
            <button
              type="button"
              className="group relative cursor-pointer rounded-xl outline-none focus-visible:ring-2 focus-visible:ring-[#4df5bf] focus-visible:ring-offset-2 focus-visible:ring-offset-[#07182e]"
              onClick={() => onChangeDemoLevel(demoLevel === 4 ? 1 : demoLevel + 1)}
              aria-label={`Preview next Fan Club level. Currently Level ${demoLevel} with ${credit} Credit`}
            >
              <CandyJar exp={credit} target={100} level={demoLevel} effects />
              <span className="mt-1 block font-['Space_Grotesk'] text-[6px] font-bold tracking-[0.08em] text-[#a9b9ba] transition-colors group-hover:text-[#4df5bf]">
                TAP TO PREVIEW LEVELS
              </span>
            </button>
            <div>
              <small className="font-['Space_Grotesk'] text-[7px] font-bold tracking-[0.1em] text-[#a9b9ba]">
                CLUB CREDIT · SYNCED
              </small>
              <strong className="mt-1.5 block font-['Space_Grotesk'] text-[30px] leading-none">
                {credit}
                <span className="text-[13px] text-[#a9b9ba]"> / 100</span>
              </strong>
              <p className="mt-2 text-[8px] leading-[1.45] text-[#c3d0d1]">
                {levelProgressCopy[demoLevel]}
              </p>
              <div className="mt-3 flex flex-wrap gap-1.5">
                <span className="rounded-full bg-[#4df5bf] px-2 py-1 text-[7px] font-bold text-[#07182e]">
                  {current.queueNote}
                </span>
                <span className="rounded-full border border-[#4df5bf]/40 px-2 py-1 text-[7px] font-bold text-[#4df5bf]">
                  {current.depositWaived ? "Deposit waived · HK$0" : "Deposit 10% · HK$100–200"}
                </span>
              </div>
              <div className="mt-2.5 rounded-[3px_3px_10px_3px] border border-[#24425c] bg-[#0d2440] px-2.5 py-2">
                <span className="block font-['Space_Grotesk'] text-[6.5px] font-bold tracking-[0.1em] text-[#4df5bf]">
                  VENUE PERK · VERIFIED BY THE SAME FACE CHECK
                </span>
                <p className="mt-1 text-[7.5px] leading-[1.35] text-[#d5e2e3]">
                  {current.perkTier}: {current.perks.join(" · ")}
                </p>
              </div>
            </div>
          </div>
        </section>

        <div className="mt-4 grid gap-2">
          {clubLevels.map((item) => {
            const isCurrent = item.level === demoLevel;
            const isUnlocked = item.level <= demoLevel;
            const isGuardian = item.level === 4;
            return (
              <section
                className={`rounded-[3px_3px_14px_3px] border p-3.5 transition-colors ${
                  isCurrent ? "border-[#4c8b79] bg-[#edfff9]" : "border-[#d5dfdd] bg-white"
                }`}
                key={item.level}
              >
                <div className="flex items-start justify-between">
                  <div className="flex items-center gap-2.5">
                    <span
                      className={`grid h-8 w-8 place-items-center rounded-full font-['Space_Grotesk'] text-[10px] font-bold ${
                        isUnlocked
                          ? isGuardian
                            ? "bg-[#ffd36b] text-[#07182e]"
                            : "bg-[#07182e] text-[#4df5bf]"
                          : "bg-[#e5ecea] text-[#788683]"
                      }`}
                    >
                      {item.level}
                    </span>
                    <span>
                      <strong className="block font-['Space_Grotesk'] text-[13px] leading-none text-[#07182e]">
                        {item.name}
                      </strong>
                      <small className="mt-1 block text-[7px] text-[#6c7a77]">{item.unlock}</small>
                    </span>
                  </div>
                  <span className="text-right">
                    <strong className="block font-['Space_Grotesk'] text-[16px] leading-none text-[#07182e]">
                      {item.queueRank}
                    </strong>
                    <small className="mt-1 block text-[6px] font-bold text-[#677773]">
                      IN QUEUE · {item.depositWaived ? "DEPOSIT WAIVED" : "10% DEPOSIT"}
                    </small>
                  </span>
                </div>
                <div className="mt-3 grid grid-cols-2 gap-1.5 border-t border-[#d9e3e0] pt-2.5">
                  {item.benefits.map((benefit) => (
                    <span
                      className="flex items-center gap-1.5 text-[7px] leading-[1.3] text-[#536963]"
                      key={benefit}
                    >
                      <ShieldIcon className="h-3.5 w-3.5 shrink-0 text-[#2f7965]" />
                      {benefit}
                    </span>
                  ))}
                </div>
                <div
                  className={`mt-2.5 rounded-[3px_3px_10px_3px] border p-2.5 ${
                    isCurrent ? "border-[#9adbc6] bg-white" : "border-[#e1e9e7] bg-[#f6faf9]"
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-['Space_Grotesk'] text-[7px] font-bold tracking-[0.09em] text-[#2f7965]">
                      VENUE PERK · {item.perkTier.toUpperCase()}
                    </span>
                    <span className="inline-flex items-center gap-1 rounded-full bg-[#07182e] px-1.5 py-0.5 font-['Space_Grotesk'] text-[6px] font-bold text-[#4df5bf]">
                      <FaceScanIcon className="h-2.5 w-2.5" /> FACE CHECK
                    </span>
                  </div>
                  <div className="mt-1.5 flex flex-wrap gap-1">
                    {item.perks.map((perk) => (
                      <span
                        key={perk}
                        className="rounded-full border border-[#cfe0dc] bg-white px-2 py-0.5 text-[7px] font-medium text-[#07182e]"
                      >
                        {perk}
                      </span>
                    ))}
                  </div>
                </div>
                {isGuardian && (
                  <div className="mt-2.5 flex items-center justify-between gap-2 rounded-[3px_3px_10px_3px] border border-[#ecd29b] bg-[#fff8e8] p-2.5">
                    <span>
                      <small className="block font-['Space_Grotesk'] text-[6.5px] font-bold tracking-[0.1em] text-[#8a5a00]">
                        ANTI-BOT &amp; IDENTITY PASS
                      </small>
                      <strong className="mt-1 block font-['Space_Grotesk'] text-[13px] leading-none text-[#07182e]">
                        HK$28<span className="text-[9px]">/mo</span>{" "}
                        <span className="text-[8px] font-medium text-[#7a6a4a]">or HK$198/yr</span>
                      </strong>
                      <small className="mt-1 block text-[6.5px] text-[#7a6a4a]">
                        Must earn Level 3 first — no pay-to-skip
                      </small>
                    </span>
                    <button
                      type="button"
                      disabled={demoLevel < 3}
                      onClick={toggleGuardian}
                      className={`shrink-0 rounded-full px-2.5 py-1.5 font-['Space_Grotesk'] text-[7px] font-bold tracking-[0.06em] transition-colors ${
                        demoLevel === 4
                          ? "bg-[#ffd36b] text-[#07182e]"
                          : demoLevel === 3
                            ? "bg-[#07182e] text-[#ffd36b]"
                            : "cursor-not-allowed border border-[#e4d6b4] bg-white text-[#a8997a]"
                      }`}
                    >
                      {demoLevel === 4
                        ? "ACTIVE · PAUSE"
                        : demoLevel === 3
                          ? "ACTIVATE"
                          : "EARN LV3 FIRST"}
                    </button>
                  </div>
                )}
                {isCurrent && (
                  <p className="mt-2.5 font-['Space_Grotesk'] text-[7px] font-bold tracking-[0.08em] text-[#2f7965]">
                    CURRENT LEVEL
                  </p>
                )}
              </section>
            );
          })}
        </div>

        <section className="mt-4 rounded-[3px_3px_14px_3px] border border-[#d4dfdd] bg-white p-3.5">
          <div className="flex items-center justify-between gap-2">
            <span className="font-['Space_Grotesk'] text-[8px] font-bold tracking-[0.08em] text-[#07182e]">
              VERIFIED OFFICIAL FAN CLUB PORTAL
            </span>
            <span className="rounded-full bg-[#07182e] px-2 py-0.5 font-['Space_Grotesk'] text-[6.5px] font-bold text-[#4df5bf]">
              HK$300 / YR BADGE
            </span>
          </div>
          <p className="mt-1.5 text-[8px] leading-[1.45] text-[#61716e]">
            Clubs hold a verified portal badge, run their own rubric and sync Lv1–Lv3. GatePass
            receives only the synced level.
          </p>
          <div className="mt-2.5 grid grid-cols-3 gap-1.5">
            {[
              ["Attendance", "Face-check logged"],
              ["IG / TikTok", "Club-reviewed"],
              ["Fan projects", "Club-run"],
            ].map(([label, detail]) => (
              <span
                key={label}
                className="rounded-[3px_3px_8px_3px] border border-[#e1e8e6] bg-[#f6faf9] p-2"
              >
                <strong className="block font-['Space_Grotesk'] text-[9px] text-[#07182e]">
                  {label}
                </strong>
                <small className="mt-0.5 block text-[6.5px] text-[#61716e]">{detail}</small>
              </span>
            ))}
          </div>
        </section>

        <button className="wide-primary" onClick={onEarn}>
          See how clubs score Credit <ArrowIcon />
        </button>
      </main>
    </div>
  );
}

type QueueRequest = { name: string; level: number; time: string };

type ResaleListing = {
  id: number;
  listingId?: string;
  ticketId?: string;
  section: string;
  row: string;
  seat: string;
  /** Seller price as a share of the event's face value (face value shown to buyers for reference). */
  priceRatio: number;
  price: number;
  seller: string;
  /** Verified Fan Club level; 0 = no club (unverified seller). */
  sellerLevel: number;
  score: number;
  ticketCase: TicketCase;
  badges: string[];
  transfers: number;
  listedAt: string;
  requests: QueueRequest[];
};

const resaleListings: ResaleListing[] = [
  {
    id: 1,
    section: "Floor B",
    row: "12",
    seat: "18",
    priceRatio: 1,
    price: 680,
    seller: "M. Chan",
    sellerLevel: 3,
    score: 82,
    ticketCase: 1,
    badges: ["Fan Club Lv3", "Deposit waived"],
    transfers: 14,
    listedAt: "12 SEP",
    requests: [
      { name: "Buyer B", level: 3, time: "20:01:05" },
      { name: "Buyer E", level: 2, time: "20:00:52" },
    ],
  },
  {
    id: 2,
    section: "Lower 14",
    row: "F",
    seat: "09",
    priceRatio: 0.85,
    price: 580,
    seller: "K. Wong",
    sellerLevel: 2,
    score: 62,
    ticketCase: 2,
    badges: ["Fan Club Lv2", "Deposit waived"],
    transfers: 9,
    listedAt: "14 SEP",
    requests: [{ name: "Buyer F", level: 1, time: "19:58:40" }],
  },
  {
    id: 3,
    section: "Lower 16",
    row: "H",
    seat: "22",
    priceRatio: 0.85,
    price: 580,
    seller: "A. Lee",
    sellerLevel: 0,
    score: 34,
    ticketCase: 3,
    badges: ["Unverified seller", "Deposit held"],
    transfers: 3,
    listedAt: "16 SEP",
    requests: [],
  },
  {
    id: 4,
    section: "Upper 31",
    row: "C",
    seat: "11",
    priceRatio: 0.6,
    price: 410,
    seller: "J. Ho",
    sellerLevel: 4,
    score: 88,
    ticketCase: 1,
    badges: ["Guardian Lv4", "Deposit waived"],
    transfers: 21,
    listedAt: "18 SEP",
    requests: [
      { name: "Buyer D", level: 4, time: "20:01:31" },
      { name: "Buyer C", level: 3, time: "20:01:09" },
    ],
  },
];

function withListingPrice(listing: ResaleListing, event: EventData): ResaleListing {
  return {
    ...listing,
    price: Math.max(100, Math.round((event.price * listing.priceRatio) / 10) * 10),
  };
}

/** A new request arrives last, so it queues behind every request at the same or a higher level. */
function queuePosition(requests: QueueRequest[], level: number) {
  return requests.filter((request) => request.level >= level).length + 1;
}

function sellerLevelLabel(level: number) {
  return level === 0
    ? "No fan club · Unverified"
    : `Fan Club Lv${level} · ${clubLevels[level - 1].name}`;
}

function ResaleBrowseScreen({
  event,
  fanClubLevel,
  listings,
  onBack,
  onHome,
  onSelect,
}: {
  event: EventData;
  fanClubLevel: number;
  listings?: ResaleListing[];
  onBack: () => void;
  onHome: () => void;
  onSelect: (listing: ResaleListing) => void;
}) {
  const [priceSort, setPriceSort] = useState<"asc" | "desc">("asc");
  const [caseFilter, setCaseFilter] = useState<TicketCase | "all">("all");
  const [queueOpen, setQueueOpen] = useState(false);
  const level = clubLevels[fanClubLevel - 1];
  const pricedListings = listings ?? resaleListings.map((listing) => withListingPrice(listing, event));
  const sortedListings = pricedListings
    .filter((listing) => caseFilter === "all" || listing.ticketCase === caseFilter)
    .sort((a, b) =>
      a.price === b.price
        ? a.id - b.id
        : priceSort === "asc"
          ? a.price - b.price
          : b.price - a.price,
    );

  return (
    <div className="screen resale-screen">
      <FlowHeader title="Verified Resale" onBack={onBack} onHome={onHome} />
      <main className="resale-main">
        <section className="resale-event">
          <div>
            <p>
              {event.date} · {event.venue.toUpperCase()}
            </p>
            <h1>{event.name}</h1>
            <span>{pricedListings.length} face-bound seats listed</span>
          </div>
          <img src={event.photo} alt="" />
        </section>

        <div className="mt-2 flex items-center justify-between gap-2">
          <span className="font-['Space_Grotesk'] text-[6.5px] font-bold tracking-[0.1em] text-[#6b7b78]">
            CONCERT POLICY
          </span>
          <BackupPolicyBadge enabled={event.backupFaceEntry} />
        </div>

        <div className="policy-strip">
          <div>
            <FaceScanIcon />
            <span>
              <strong>Face-bound resale</strong>
              Seller A + Buyer B face-scan
            </span>
          </div>
          <div>
            <LockIcon />
            <span>
              <strong>Payment held until 24 hours after the show</strong>
              Refunded if entry fails
            </span>
          </div>
        </div>
        <div className="mt-[7px] grid grid-cols-3 divide-x divide-[#e1e8e6] border border-[#d5dfdd] bg-white">
          {[
            ["HK$0 SELLER FEE", `HK$${SELLER_FEE}`],
            ["HK$30 BUYER FEE", `HK$${BUYER_HANDLING_FEE} / ticket`],
            ["SHOW CANCELLED", "100% refund"],
          ].map(([label, value]) => (
            <span className="px-2 py-2" key={label}>
              <small className="block font-['Space_Grotesk'] text-[6px] font-bold tracking-[0.1em] text-[#7a8986]">
                {label}
              </small>
              <strong className="mt-1 block text-[9px] text-[#07182e]">{value}</strong>
            </span>
          ))}
        </div>

        <button
          className="mt-2.5 flex w-full items-center gap-3 rounded-[3px_3px_14px_3px] bg-[#07182e] p-3 text-left text-white transition-transform active:scale-[0.99]"
          onClick={() => setQueueOpen(true)}
        >
          <span
            className={`grid h-9 w-9 shrink-0 place-items-center rounded-full border font-['Space_Grotesk'] text-[10px] font-bold ${
              fanClubLevel === 4
                ? "border-[#ffd36b]/60 text-[#ffd36b]"
                : "border-[#4df5bf]/40 text-[#4df5bf]"
            }`}
          >
            LV{fanClubLevel}
          </span>
          <span className="min-w-0 flex-1">
            <small className="block font-['Space_Grotesk'] text-[6.5px] font-bold tracking-[0.1em] text-[#4df5bf]">
              RESALE PRIORITY QUEUE
            </small>
            <strong className="mt-1 block font-['Space_Grotesk'] text-[12px] leading-tight">
              Lv4 before Lv3 · same level FCFS
            </strong>
            <small className="mt-1 block text-[7px] text-[#a9bcc0]">
              You’re Level {fanClubLevel} · {level.name} — see how buyers get matched
            </small>
          </span>
          <ArrowIcon className="h-4 w-4 shrink-0 text-[#4df5bf]" />
        </button>

        <div className="resale-list-heading">
          <div>
            <p className="eyebrow">Verified fan exchange</p>
            <h2>Choose a seat</h2>
          </div>
          <span
            className="flex rounded-full border border-[#d5dfdd] bg-white p-0.5"
            role="group"
            aria-label="Sort by price"
          >
            {(
              [
                ["asc", "PRICE ↑", "Low to high"],
                ["desc", "PRICE ↓", "High to low"],
              ] as const
            ).map(([value, label, description]) => (
              <button
                key={value}
                type="button"
                aria-pressed={priceSort === value}
                aria-label={`Sort price ${description.toLowerCase()}`}
                onClick={() => setPriceSort(value)}
                className={`rounded-full px-2.5 py-1.5 transition-colors ${
                  priceSort === value ? "bg-[#07182e] text-[#4df5bf]" : "text-[#6b7b7d]"
                }`}
              >
                {label}
              </button>
            ))}
          </span>
        </div>

        <div className="mb-2.5 flex gap-1.5" role="group" aria-label="Filter by ticket case">
          {(["all", 1, 2, 3] as const).map((value) => (
            <button
              key={value}
              type="button"
              aria-pressed={caseFilter === value}
              onClick={() => setCaseFilter(value)}
              className={`rounded-full border px-2.5 py-1 font-['Space_Grotesk'] text-[7px] font-bold tracking-[0.06em] transition-colors ${
                caseFilter === value
                  ? "border-[#07182e] bg-[#07182e] text-[#4df5bf]"
                  : "border-[#d5dfdd] bg-white text-[#5f716d]"
              }`}
            >
              {value === "all" ? "ALL CASES" : `CASE ${value}`}
            </button>
          ))}
        </div>

        {sortedListings.length === 0 && (
          <div className="mt-3 rounded-[3px_3px_16px_3px] border border-dashed border-[#b9c8c4] bg-white px-6 py-8 text-center">
            <strong className="block font-['Space_Grotesk'] text-[13px] text-[#07182e]">
              No face-bound listings yet
            </strong>
            <p className="mt-1.5 text-[8px] leading-[1.4] text-[#687875]">
              List a face-bound ticket from Wallet. HK$0 seller fee. HK$30 buyer fee.
            </p>
          </div>
        )}
        <div className="listing-list">
          {sortedListings.map((listing) => (
            <button className="listing-row" key={listing.id} onClick={() => onSelect(listing)}>
              <div className="seat-block">
                <span>SECTION</span>
                <strong>{listing.section}</strong>
              </div>
              <div className="row-seat">
                <span>
                  ROW <strong>{listing.row}</strong>
                </span>
                <span>
                  SEAT <strong>{listing.seat}</strong>
                </span>
              </div>
              <div className="listing-price">
                <strong>HK${listing.price}</strong>
                <span>+HK${BUYER_HANDLING_FEE} handling</span>
              </div>
              <div className="seller-chip">
                <FaceScanIcon />
                {ticketCaseInfo[listing.ticketCase].label} ·{" "}
                {ticketCaseInfo[listing.ticketCase].short}
              </div>
              <div className="inline-badges">
                {listing.badges.slice(0, 2).map((badge) => (
                  <span key={badge}>{badge}</span>
                ))}
              </div>
              <ArrowIcon />
            </button>
          ))}
        </div>
        <p className="resale-footnote">
          Original face value HK${event.price} is shown on every listing. Seller payouts release 24
          hours after the show ends.
        </p>
      </main>
      {queueOpen && <ResaleQueueDemo onClose={() => setQueueOpen(false)} />}
    </div>
  );
}

const queueDemoBuyers = [
  { id: "E", name: "Buyer E", level: 2, time: "20:00:52" },
  { id: "B", name: "Buyer B", level: 3, time: "20:01:05" },
  { id: "C", name: "Buyer C", level: 3, time: "20:01:09" },
  { id: "D", name: "Buyer D", level: 4, time: "20:01:31" },
];

const levelChipTone: Record<number, string> = {
  1: "bg-[#e5ecea] text-[#4f625e]",
  2: "bg-[#dcebff] text-[#2f5f9a]",
  3: "bg-[#d9fff1] text-[#16775c]",
  4: "bg-[#fff1c7] text-[#8a5a00]",
};

function ResaleQueueDemo({ onClose }: { onClose: () => void }) {
  const [sorted, setSorted] = useState(false);
  const [matched, setMatched] = useState(0);
  const priority = [...queueDemoBuyers].sort(
    (a, b) => b.level - a.level || a.time.localeCompare(b.time),
  );
  const order = sorted ? priority : queueDemoBuyers;
  const rowHeight = 52;
  const allMatched = matched >= priority.length;

  const explanation = !sorted
    ? "Requests in arrival order. Buyer E asked first — but level is checked before time."
    : [
        "Priority rule applied: Lv4 first, then Lv3 by request time, then Lv2.",
        "Resale ticket 1 → Buyer D. Lv4 goes before Lv3, even though D requested last.",
        "Resale ticket 2 → Buyer B. Same level as C, but B asked 4 seconds earlier (FCFS).",
        "Resale ticket 3 → Buyer C, the next Lv3 request in line.",
        "Resale ticket 4 → Buyer E. Lv2 is served after every Lv4 and Lv3 request.",
      ][matched];

  function advance() {
    if (!sorted) {
      setSorted(true);
      return;
    }
    if (allMatched) {
      setSorted(false);
      setMatched(0);
      return;
    }
    setMatched((current) => current + 1);
  }

  return (
    <div className="sheet-backdrop" role="presentation" onClick={onClose}>
      <section
        className="seller-sheet max-h-[92%] overflow-y-auto"
        role="dialog"
        aria-modal="true"
        aria-labelledby="queue-demo-title"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="sheet-handle" />
        <div className="sheet-heading">
          <div>
            <p className="eyebrow">Resale priority queue</p>
            <h2 id="queue-demo-title">Who gets matched first?</h2>
          </div>
          <button onClick={onClose}>Close</button>
        </div>

        <div className="mt-3.5 grid grid-cols-2 rounded-full border border-[#d5dfdd] bg-white p-0.5">
          {(["ARRIVAL ORDER", "PRIORITY ORDER"] as const).map((label, index) => {
            const active = sorted === (index === 1);
            return (
              <button
                key={label}
                type="button"
                aria-pressed={active}
                onClick={() => {
                  setSorted(index === 1);
                  setMatched(0);
                }}
                className={`rounded-full py-1.5 font-['Space_Grotesk'] text-[7px] font-bold tracking-[0.08em] transition-colors ${
                  active ? "bg-[#07182e] text-[#4df5bf]" : "text-[#6b7b7d]"
                }`}
              >
                {label}
              </button>
            );
          })}
        </div>

        <div className="relative mt-3" style={{ height: rowHeight * queueDemoBuyers.length - 6 }}>
          {queueDemoBuyers.map((buyer) => {
            const position = order.indexOf(buyer);
            const matchRank = priority.indexOf(buyer);
            const isMatched = sorted && matchRank < matched;
            const isNext = sorted && matchRank === matched;
            return (
              <div
                key={buyer.id}
                className={`queue-row${isMatched ? " is-matched" : ""}${isNext ? " is-next" : ""}`}
                style={{ transform: `translateY(${position * rowHeight}px)` }}
              >
                <span className="queue-rank">#{position + 1}</span>
                <span className="queue-avatar">{buyer.id}</span>
                <span className="min-w-0 flex-1">
                  <strong>{buyer.name}</strong>
                  <small>Requested {buyer.time}</small>
                </span>
                <span
                  className={`rounded-full px-1.5 py-0.5 font-['Space_Grotesk'] text-[7px] font-bold ${levelChipTone[buyer.level]}`}
                >
                  LV {buyer.level}
                </span>
                <span className="queue-status">
                  {isMatched ? `MATCHED · T${matchRank + 1}` : isNext ? "NEXT" : "WAITING"}
                </span>
              </div>
            );
          })}
        </div>

        <p
          className="mt-3 min-h-[34px] border-l-[3px] border-[#4df5bf] bg-[#eaf1ef] px-3 py-2 text-[8px] leading-[1.4] text-[#3f5a54]"
          aria-live="polite"
        >
          {explanation}
        </p>

        <div className="mt-3 grid gap-1.5">
          {[
            ["1", "Higher level first", "Lv4 → Lv3 → Lv2 → Lv1"],
            ["2", "Same level", "First-come, first-served"],
            ["3", "Lv4 Verified Guardian", "HK$28/mo · must earn Lv3 first"],
          ].map(([number, title, detail]) => (
            <div
              key={number}
              className="flex items-center gap-2.5 border border-[#d5dfdd] bg-white px-2.5 py-2"
            >
              <span className="grid h-5 w-5 shrink-0 place-items-center rounded-full bg-[#07182e] font-['Space_Grotesk'] text-[8px] font-bold text-[#4df5bf]">
                {number}
              </span>
              <strong className="flex-1 text-[9px] text-[#07182e]">{title}</strong>
              <small className="text-[7.5px] font-bold text-[#2f7965]">{detail}</small>
            </div>
          ))}
        </div>

        <button className="wide-primary" onClick={advance}>
          {!sorted
            ? "Apply priority rule"
            : allMatched
              ? "Reset demo"
              : `Match resale ticket ${matched + 1}`}{" "}
          <ArrowIcon />
        </button>
      </section>
    </div>
  );
}

function ListingDetailScreen({
  listing,
  event,
  fanClubLevel,
  onBack,
  onHome,
  onBuy,
  onEarnCredit,
}: {
  listing: ResaleListing;
  event: EventData;
  fanClubLevel: number;
  onBack: () => void;
  onHome: () => void;
  onBuy: () => void;
  onEarnCredit: () => void;
}) {
  const [profileOpen, setProfileOpen] = useState(false);
  const depositWaived = listing.sellerLevel >= 2;
  const deposit = sellerDepositFor(listing.price);
  const total = listing.price + BUYER_HANDLING_FEE;
  const position = queuePosition(listing.requests, fanClubLevel);
  const queueSize = listing.requests.length + 1;
  const caseInfo = ticketCaseInfo[listing.ticketCase];
  return (
    <div className="screen resale-screen">
      <FlowHeader title="Seat details" onBack={onBack} onHome={onHome} />
      <main className="detail-main">
        <p className="eyebrow">
          {event.name} · {event.date}
        </p>
        <h1>
          One face-bound seat.
          <br />
          Nothing hidden.
        </h1>
        <div className="-mt-2.5 mb-3 flex flex-wrap gap-1.5">
          <CaseBadge ticketCase={listing.ticketCase} />
          <BackupPolicyBadge enabled={event.backupFaceEntry} />
        </div>

        <section className="seat-ticket">
          <div className="seat-ticket-top">
            <span>
              SECTION<strong>{listing.section}</strong>
            </span>
            <span>
              ROW<strong>{listing.row}</strong>
            </span>
            <span>
              SEAT<strong>{listing.seat}</strong>
            </span>
          </div>
          <div className="seat-map !h-auto !bg-[#07182e] !p-0">
            {(() => {
              const config = venueMaps[getVenueKind(event.venue)];
              const normalizedSection = listing.section.toLowerCase();
              const zoneId =
                normalizedSection.includes("upper") || normalizedSection.includes("balcony")
                  ? "balcony"
                  : normalizedSection.includes("floor")
                    ? "premium"
                    : "standard";
              const selectedZone =
                config.zones.find((zone) => zone.id === zoneId) ?? config.zones[0];
              const [markerX, markerY] = selectedZone.marker;
              const stageCenterX = config.stage.x + config.stage.width / 2;
              const stageBottomY = config.stage.y + config.stage.height;

              return (
                <>
                  <div className="flex items-start justify-between border-b border-[#294159] px-3.5 py-3 text-left">
                    <span>
                      <small className="block font-['Space_Grotesk'] text-[7px] font-bold tracking-[0.1em] text-[#4df5bf]">
                        {event.venue.toUpperCase()} SEAT MAP
                      </small>
                      <strong className="mt-1.5 block font-['Space_Grotesk'] text-[13px] leading-none text-white">
                        {listing.section} · Row {listing.row} · Seat {listing.seat}
                      </strong>
                    </span>
                    <span className="rounded-full bg-[#183550] px-2 py-1.5 font-['Space_Grotesk'] text-[7px] font-bold text-[#4df5bf]">
                      LISTING LOCATION
                    </span>
                  </div>

                  <div className="px-2.5 pb-2 pt-3">
                    <svg
                      className="h-auto w-full"
                      viewBox="0 0 340 220"
                      role="img"
                      aria-label={`${event.venue} resale map showing ${listing.section}, row ${listing.row}, seat ${listing.seat}`}
                    >
                      <path d={config.outline} fill="#0b2039" stroke="#203e5d" strokeWidth="2" />

                      {config.decorative.map((zone) => (
                        <g key={zone.label}>
                          <path d={zone.path} fill="#102b48" stroke="#40576d" strokeWidth="1.2" />
                          <text
                            x={zone.x}
                            y={zone.y}
                            fill="#71879a"
                            fontSize="6"
                            fontWeight="700"
                            textAnchor="middle"
                          >
                            {zone.label}
                          </text>
                        </g>
                      ))}

                      {config.zones.map((zone) => {
                        const active = zone.id === selectedZone.id;
                        return (
                          <g key={zone.id}>
                            <path
                              d={zone.path}
                              fill={active ? "#31d9ad" : "#102b48"}
                              stroke={active ? "#4df5bf" : "#40576d"}
                              strokeWidth={active ? 2 : 1.2}
                            />
                            <text
                              x={zone.labelX}
                              y={zone.labelY}
                              fill={active ? "#07182e" : "#71879a"}
                              fontSize="6.5"
                              fontWeight="700"
                              textAnchor="middle"
                            >
                              {active ? listing.section.toUpperCase() : "NO LISTING"}
                            </text>
                            {active && (
                              <text
                                x={zone.labelX}
                                y={zone.labelY + 11}
                                fill="#07182e"
                                fontSize="5.5"
                                textAnchor="middle"
                              >
                                HK${listing.price}
                              </text>
                            )}
                          </g>
                        );
                      })}

                      <rect
                        x={config.stage.x}
                        y={config.stage.y}
                        width={config.stage.width}
                        height={config.stage.height}
                        rx="7"
                        fill="#283348"
                        stroke="#91a2ba"
                        strokeWidth="1.5"
                      />
                      <text
                        x={stageCenterX}
                        y={config.stage.y + config.stage.height / 2 + 3}
                        fill="white"
                        fontSize="8"
                        fontWeight="700"
                        textAnchor="middle"
                      >
                        {config.stage.label}
                      </text>

                      <path
                        d={`M${stageCenterX} ${stageBottomY} ${markerX} ${markerY}`}
                        fill="none"
                        stroke="#4df5bf"
                        strokeDasharray="4 4"
                        strokeWidth="1.2"
                      />
                      <circle cx={markerX} cy={markerY} r="9" fill="white" opacity=".95" />
                      <circle
                        cx={markerX}
                        cy={markerY}
                        r="5.5"
                        fill="#07182e"
                        stroke="#4df5bf"
                        strokeWidth="2"
                      />
                      <circle cx={markerX} cy={markerY} r="1.8" fill="#4df5bf" />
                    </svg>
                    <p className="px-2 pb-1 text-center text-[7px] leading-[1.4] text-[#9eb0bd]">
                      Only this resale listing is highlighted in mint
                    </p>
                  </div>
                </>
              );
            })()}
          </div>
          <button className="seller-line" onClick={() => setProfileOpen(true)}>
            <span className="seller-avatar">{listing.seller.charAt(0)}</span>
            <span>
              <strong>{sellerLevelLabel(listing.sellerLevel)}</strong>
              {listing.seller} · {listing.transfers} clean face-bound handovers
            </span>
            <ShieldIcon />
          </button>
        </section>

        <section className="mt-[11px] rounded-[3px_3px_14px_3px] border border-[#d5dfdd] bg-white p-3.5">
          <div className="flex items-center justify-between gap-2">
            <span className="font-['Space_Grotesk'] text-[7px] font-bold tracking-[0.1em] text-[#2f7965]">
              HOW THIS HANDOVER WORKS · {caseInfo.label}
            </span>
            <span className="text-[7px] font-bold text-[#07182e]">{caseInfo.title}</span>
          </div>
          <p className="mt-1.5 text-[8px] leading-[1.45] text-[#536963]">{caseInfo.rule}</p>
        </section>

        <section className="price-breakdown">
          <div>
            <span>Seller’s listing price</span>
            <strong>HK${listing.price}</strong>
          </div>
          <div>
            <span>Buyer handling fee (flat, per ticket)</span>
            <strong>HK${BUYER_HANDLING_FEE}</strong>
          </div>
          <div>
            <span>Seller fee</span>
            <strong className="!text-[#1f7a60]">HK${SELLER_FEE}</strong>
          </div>
          <div className="total-line">
            <span>You pay into escrow</span>
            <strong>HK${total}</strong>
          </div>
          <p>
            <ShieldIcon /> Original face value HK${event.price} shown for reference · bought via{" "}
            {event.primaryPlatform}
          </p>
        </section>

        <div className="escrow-callout">
          <LockIcon />
          <span>
            <strong>Payment held until 24 hours after the show</strong>
            Simulated payment only. HK$0 seller fee. HK$30 buyer fee. Refunded if entry fails.
          </span>
        </div>

        <div className="face-rule">
          <ShieldIcon />
          <span>
            <strong>
              {depositWaived
                ? "Seller deposit: Waived (HK$0) — Verified Fan Club Lv2+"
                : `Seller deposit: HK$${deposit} pre-auth on seller’s card`}
            </strong>
            {depositWaived
              ? "This seller’s club level waives the refundable card hold."
              : "Unverified seller · 10% hold (HK$100–$200), forfeited if fraud is confirmed."}
          </span>
        </div>

        <div className="prepay-reassurance">
          <ShieldIcon />
          <span>
            Priority queue: you’d be #{position} of {queueSize} · Lv{fanClubLevel} · Lv4 before Lv3,
            same level FCFS
          </span>
        </div>

        <button className="wide-primary" onClick={onBuy}>
          {listing.ticketCase === 3
            ? `Reserve · 15-min face check · HK$${total}`
            : `Pay HK$${total} (held)`}{" "}
          <ArrowIcon />
        </button>
      </main>
      {profileOpen && (
        <SellerProfileSheet
          listing={listing}
          onClose={() => setProfileOpen(false)}
          onEarnCredit={onEarnCredit}
        />
      )}
    </div>
  );
}

function SellerProfileSheet({
  listing,
  onClose,
  onEarnCredit,
}: {
  listing: ResaleListing;
  onClose: () => void;
  onEarnCredit: () => void;
}) {
  const circumference = 2 * Math.PI * 42;
  const scoreOffset = circumference * (1 - listing.score / 100);
  const depositWaived = listing.sellerLevel >= 2;
  const deposit = sellerDepositFor(listing.price);
  const earned: Record<string, boolean> = {
    "Face-bound ID": true,
    "Fan Club verified": listing.sellerLevel >= 1,
    "Deposit waived": depositWaived,
    "Clean handovers": listing.transfers >= 5,
  };

  return (
    <div className="sheet-backdrop" role="presentation" onClick={onClose}>
      <section
        className="seller-sheet max-h-[92%] overflow-y-auto"
        role="dialog"
        aria-modal="true"
        aria-labelledby="seller-profile-title"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="sheet-handle" />
        <div className="sheet-heading">
          <div>
            <p className="eyebrow">
              {listing.sellerLevel >= 1 ? "Verified Fan Club seller" : "Unverified seller"}
            </p>
            <h2 id="seller-profile-title">{listing.seller}</h2>
          </div>
          <button aria-label="Close seller profile" onClick={onClose}>
            Close
          </button>
        </div>

        <div className="credit-summary">
          <div className="score-ring">
            <svg viewBox="0 0 100 100" aria-label={`Club Credit ${listing.score} out of 100`}>
              <circle cx="50" cy="50" r="42" />
              <circle
                className="score-progress"
                cx="50"
                cy="50"
                r="42"
                strokeDasharray={circumference}
                strokeDashoffset={scoreOffset}
              />
            </svg>
            <span>
              <strong>{listing.score}</strong>/ 100
            </span>
          </div>
          <div>
            <strong>{sellerLevelLabel(listing.sellerLevel)}</strong>
            <p>
              {listing.transfers} clean face-bound handovers with no kiosk rejections or cancelled
              meetups.
            </p>
            <small>Queue &amp; deposit context, not a public ranking.</small>
          </div>
        </div>

        <div className="profile-badges">
          {Object.entries(earned).map(([badge, isEarned]) => (
            <span className={isEarned ? "earned" : ""} key={badge}>
              <ShieldIcon /> {badge}
            </span>
          ))}
        </div>

        <div className="escrow-callout">
          <LockIcon />
          <span>
            <strong>
              {depositWaived
                ? "Seller deposit: Waived (HK$0)"
                : `Seller deposit: HK$${deposit} pre-auth held`}
            </strong>
            {depositWaived
              ? "Verified Fan Club Lv2+ sellers list without a card hold."
              : "10% refundable card hold (HK$100–$200). Released 24h after the show; forfeited only if fraud is confirmed."}
          </span>
        </div>

        <div className="how-credit">
          <strong>How Fan Credit works</strong>
          <p>
            Verified Official Fan Clubs score attendance, IG/TikTok and fan projects, then sync
            Lv1–Lv3. Level 4 Verified Guardian (HK$28/mo) requires Lv3 first. Levels set resale
            queue priority only — Lv4 before Lv3, same level FCFS.
          </p>
        </div>

        <button
          className="wide-primary"
          onClick={() => {
            onClose();
            onEarnCredit();
          }}
        >
          Explore Fan Credit <ArrowIcon />
        </button>
      </section>
    </div>
  );
}

// Clubs own their scoring rubric; GatePass only displays the synced result.
const creditQuests = [
  {
    number: "01",
    title: "Attend → POAP",
    detail:
      "Your consented kiosk face check logs attendance and issues a non-transferable keepsake.",
    credit: "+8",
    state: "Ready at kiosk",
    rubric: "Attendance",
  },
  {
    number: "02",
    title: "Volunteer shift",
    detail: "Support an approved fan-project or venue community shift.",
    credit: "+15",
    state: "3 nearby",
    rubric: "Fan project",
  },
  {
    number: "03",
    title: "Promote your idol",
    detail: "Post approved IG / TikTok material. Your club reviews it against its own rubric.",
    credit: "+8",
    state: "Create material",
    rubric: "IG / TikTok",
  },
  {
    number: "04",
    title: "Club fan project",
    detail: "Contribute to a club-run banner, cupsleeve or birthday support project.",
    credit: "+10",
    state: "2 open projects",
    rubric: "Fan project",
  },
];

type VolunteerEvent = {
  id: string;
  title: string;
  organiser: string;
  date: string;
  time: string;
  venue: string;
  distance: string;
  role: string;
  detail: string;
  spots: number;
  photo: string;
};

const volunteerEvents: VolunteerEvent[] = [
  {
    id: "harbour-lights",
    title: "Harbour Lights",
    organiser: "AsiaWorld–Expo Fan Crew",
    date: "18 OCT · SAT",
    time: "4:30–7:00 PM",
    venue: "AsiaWorld–Expo · East Lobby",
    distance: "Airport · 24 min",
    role: "Welcome & accessibility desk",
    detail: "Guide fans to the correct entrance and support the venue accessibility team.",
    spots: 4,
    photo: photos.related[0],
  },
  {
    id: "mira-chen",
    title: "Mira Chen Live",
    organiser: "Coliseum Community Team",
    date: "02 NOV · SUN",
    time: "5:00–7:45 PM",
    venue: "Hong Kong Coliseum · Green Gate",
    distance: "Hung Hom · 11 min",
    role: "Fan information point",
    detail: "Answer entry questions, share venue guidance, and help keep the arrival lane moving.",
    spots: 2,
    photo: photos.related[1],
  },
  {
    id: "paper-kites",
    title: "The Paper Kites",
    organiser: "WestK Music Volunteers",
    date: "23 NOV · SUN",
    time: "3:30–6:30 PM",
    venue: "The Box, Freespace · G/F",
    distance: "West Kowloon · 8 min",
    role: "Community check-in",
    detail: "Welcome registered fans and prepare the community message wall before doors open.",
    spots: 7,
    photo: photos.related[3],
  },
];

function EarnCreditScreen({
  collectedPoapTitles,
  registeredVolunteerEventId,
  fanClubLevel,
  onBack,
  onHome,
  onNotice,
  onOpenAttendPoap,
  onOpenVolunteer,
}: {
  collectedPoapTitles: string[];
  registeredVolunteerEventId: string | null;
  fanClubLevel: number;
  onBack: () => void;
  onHome: () => void;
  onNotice: (message: string) => void;
  onOpenAttendPoap: () => void;
  onOpenVolunteer: () => void;
}) {
  const collectedCount = collectedPoapTitles.length;
  const hasVolunteerShift = registeredVolunteerEventId !== null;
  const creditScore = Math.min(100, 76 + collectedCount * 8 + (hasVolunteerShift ? 15 : 0));
  // Lv4 is a paid pass on top of Lv3, so it never comes from Credit alone.
  const syncedLevel = fanClubLevel === 4 ? 4 : creditScore >= 75 ? 3 : creditScore >= 50 ? 2 : 1;
  const totalRecognised = 4 + collectedCount + (hasVolunteerShift ? 1 : 0);
  const countWords = ["Zero", "One", "Two", "Three", "Four", "Five", "Six", "Seven"];
  const recognisedLabel = `${countWords[totalRecognised] ?? totalRecognised} actions recognised`;

  return (
    <div className="screen resale-screen">
      <FlowHeader title="Fan Credit" onBack={onBack} onHome={onHome} />
      <main className="credit-main">
        <p className="eyebrow">Club-scored Credit</p>
        <h1>
          Good fan actions,
          <br />
          synced by your club.
        </h1>
        <p className="credit-intro">
          Your Verified Official Fan Club sets the rubric — attendance, IG/TikTok and fan projects —
          and syncs Lv1–Lv3 to GatePass. Credit only moves you up the Resale Priority Queue. It is
          not money, crypto, or a primary-sale perk.
        </p>

        <section className="my-credit-card">
          <div className="compact-score-ring">
            <strong>{creditScore}</strong>
            <span>/ 100</span>
          </div>
          <div>
            <span>CLUB CREDIT · {FAN_CLUB_NAME.toUpperCase()}</span>
            <strong>
              Level {syncedLevel} · {clubLevels[syncedLevel - 1].name}
              <br />
              {recognisedLabel}
            </strong>
          </div>
          <ShieldIcon />
        </section>

        <div className="quest-list">
          {creditQuests.map((quest) => {
            const isAttendQuest = quest.number === "01";
            const isVolunteerQuest = quest.number === "02";
            const stateLabel =
              isAttendQuest && collectedCount > 0
                ? `${collectedCount} collected · +${collectedCount * 8} synced`
                : isVolunteerQuest && hasVolunteerShift
                  ? "Shift booked · +15 pending club review"
                  : quest.state;

            return (
              <button
                className="quest-card"
                key={quest.number}
                onClick={
                  isAttendQuest
                    ? onOpenAttendPoap
                    : isVolunteerQuest
                      ? onOpenVolunteer
                      : () => onNotice(`${quest.title}: ${quest.state} (club rubric)`)
                }
              >
                <span className="quest-number">{quest.number}</span>
                <div>
                  <h2>{quest.title}</h2>
                  <p>{quest.detail}</p>
                  <span>
                    {quest.rubric.toUpperCase()} RUBRIC · {stateLabel} <ArrowIcon />
                  </span>
                </div>
                <strong>{quest.credit}</strong>
              </button>
            );
          })}
        </div>

        <section className="mt-4 border border-[#d4dfdd] bg-white p-3.5">
          <p className="font-['Space_Grotesk'] text-[8px] font-bold tracking-[0.08em] text-[#07182e]">
            WHAT YOUR LEVEL CHANGES
          </p>
          <div className="mt-2.5 grid gap-1.5">
            {clubLevels.map((item) => {
              const active = item.level === syncedLevel;
              return (
                <div
                  key={item.level}
                  className={`grid grid-cols-[34px_1fr_auto] items-center gap-2 rounded-[3px_3px_8px_3px] border px-2.5 py-2 transition-colors ${
                    active
                      ? "border-[#07182e] bg-[#07182e] text-white"
                      : "border-[#e1e8e6] bg-[#f7faf9]"
                  }`}
                >
                  <span
                    className={`font-['Space_Grotesk'] text-[9px] font-bold ${
                      active ? "text-[#4df5bf]" : "text-[#2f7965]"
                    }`}
                  >
                    LV {item.level}
                  </span>
                  <span className="min-w-0">
                    <strong
                      className={`block truncate text-[9px] ${active ? "text-white" : "text-[#07182e]"}`}
                    >
                      {item.name}
                    </strong>
                    <small
                      className={`block truncate text-[7px] ${active ? "text-[#a9bcc0]" : "text-[#687875]"}`}
                    >
                      {item.queueNote} ·{" "}
                      {item.depositWaived ? "deposit waived" : "10% seller deposit"}
                    </small>
                  </span>
                  <small
                    className={`font-['Space_Grotesk'] text-[7px] font-bold ${
                      active ? "text-[#4df5bf]" : "text-[#7a8986]"
                    }`}
                  >
                    {item.price
                      ? "HK$28/MO"
                      : item.unlock.includes("Credit")
                        ? item.unlock.replace("Club syncs at ", "")
                        : "MEMBER"}
                  </small>
                </div>
              );
            })}
          </div>
        </section>

        <div className="credit-principles">
          <ShieldIcon />
          <span>
            <strong>Private by design</strong>Your club keeps its rubric data. Buyers only see your
            level and earned badges, and face templates are never shared with clubs.
          </span>
        </div>
      </main>
    </div>
  );
}

function VolunteerEventsScreen({
  registeredEventId,
  onRegister,
  onBack,
  onHome,
}: {
  registeredEventId: string | null;
  onRegister: (event: VolunteerEvent) => void;
  onBack: () => void;
  onHome: () => void;
}) {
  const [selectedId, setSelectedId] = useState(registeredEventId ?? volunteerEvents[0].id);
  const selected = volunteerEvents.find((event) => event.id === selectedId) ?? volunteerEvents[0];
  const isRegistered = registeredEventId === selected.id;
  const bookedEvent = volunteerEvents.find((event) => event.id === registeredEventId);

  return (
    <div className="screen volunteer-screen">
      <FlowHeader title="Volunteer" onBack={onBack} onHome={onHome} />
      <main className="px-4 pb-8 pt-5">
        <div className="flex items-center justify-between gap-3">
          <p className="font-['Space_Grotesk'] text-[8px] font-bold tracking-[0.12em] text-[#477069]">
            QUEST 02 · APPROVED SHIFTS
          </p>
          <span className="rounded-full bg-[#07182e] px-2 py-1 font-['Space_Grotesk'] text-[7px] font-bold text-[#4df5bf]">
            +15 CREDIT
          </span>
        </div>
        <h1 className="mt-1.5 font-['Space_Grotesk'] text-[29px] font-semibold leading-[1.02] tracking-[-0.045em] text-[#07182e]">
          Help the crowd.
          <br />
          Join the crew.
        </h1>
        <p className="mt-2.5 max-w-[335px] text-[9px] leading-[1.5] text-[#637370]">
          Choose a verified venue or fan-community shift near you. Complete the check-in and shift
          to earn Fan Credit.
        </p>

        {bookedEvent && (
          <div className="mt-4 flex items-center gap-2.5 rounded-[3px_3px_14px_3px] border border-[#9adbc6] bg-[#edfff9] p-3">
            <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-[#4df5bf] text-[#07182e]">
              <ShieldIcon className="h-4 w-4" />
            </span>
            <span className="min-w-0 flex-1">
              <small className="block font-['Space_Grotesk'] text-[6px] font-bold tracking-[0.1em] text-[#2f7965]">
                YOUR UPCOMING SHIFT
              </small>
              <strong className="mt-1 block truncate font-['Space_Grotesk'] text-[11px] text-[#07182e]">
                {bookedEvent.title} · {bookedEvent.time}
              </strong>
            </span>
            <span className="rounded-full bg-[#07182e] px-2 py-1 font-['Space_Grotesk'] text-[6px] font-bold text-[#4df5bf]">
              BOOKED
            </span>
          </div>
        )}

        <div className="mt-4 flex items-center justify-between">
          <span className="font-['Space_Grotesk'] text-[8px] font-bold tracking-[0.08em] text-[#07182e]">
            3 NEARBY OPPORTUNITIES
          </span>
          <span className="text-[7px] font-bold text-[#60736f]">Hong Kong · This month</span>
        </div>

        <div className="mt-2.5 grid gap-2.5" role="listbox" aria-label="Volunteer events">
          {volunteerEvents.map((event) => {
            const active = selected.id === event.id;
            const booked = registeredEventId === event.id;
            return (
              <button
                className={`grid min-h-[118px] grid-cols-[92px_1fr] overflow-hidden rounded-[3px_3px_16px_3px] border text-left transition-all ${
                  active
                    ? "border-[#07182e] bg-white shadow-[0_8px_22px_rgba(7,24,46,0.08)]"
                    : "border-[#d5dfdd] bg-white"
                }`}
                key={event.id}
                role="option"
                aria-selected={active}
                onClick={() => setSelectedId(event.id)}
              >
                <span className="relative overflow-hidden bg-[#07182e]">
                  <img className="h-full w-full object-cover opacity-75" src={event.photo} alt="" />
                  <span className="absolute inset-0 bg-[linear-gradient(180deg,transparent_42%,rgba(7,24,46,.82))]" />
                  <span className="absolute bottom-2 left-2 rounded-full bg-[#4df5bf] px-1.5 py-1 font-['Space_Grotesk'] text-[6px] font-bold text-[#07182e]">
                    {booked ? "BOOKED" : `${event.spots} SPOTS`}
                  </span>
                </span>
                <span className="min-w-0 p-3">
                  <span className="flex items-center justify-between gap-2">
                    <small className="font-['Space_Grotesk'] text-[7px] font-bold tracking-[0.08em] text-[#2f7965]">
                      {event.date}
                    </small>
                    <small className="shrink-0 text-[7px] text-[#71817e]">{event.distance}</small>
                  </span>
                  <strong className="mt-1.5 block truncate font-['Space_Grotesk'] text-[14px] leading-none text-[#07182e]">
                    {event.title}
                  </strong>
                  <small className="mt-1.5 block truncate text-[7px] text-[#71817e]">
                    {event.venue}
                  </small>
                  <span className="mt-2 flex items-center justify-between gap-2 border-t border-[#e5ecea] pt-2">
                    <strong className="truncate text-[8px] text-[#07182e]">{event.role}</strong>
                    <ArrowIcon
                      className={`h-3.5 w-3.5 shrink-0 ${active ? "text-[#2f7965]" : ""}`}
                    />
                  </span>
                </span>
              </button>
            );
          })}
        </div>

        <section className="mt-4 overflow-hidden rounded-[3px_3px_18px_3px] border border-[#d2dcda] bg-white">
          <div className="bg-[#07182e] px-3.5 py-3 text-white">
            <div className="flex items-start justify-between gap-3">
              <span>
                <small className="font-['Space_Grotesk'] text-[7px] font-bold tracking-[0.1em] text-[#4df5bf]">
                  SELECTED SHIFT
                </small>
                <h2 className="mt-1.5 font-['Space_Grotesk'] text-[17px] font-semibold leading-none">
                  {selected.title}
                </h2>
              </span>
              <span className="rounded-full bg-[#173552] px-2 py-1 font-['Space_Grotesk'] text-[7px] font-bold text-[#4df5bf]">
                {selected.spots} PLACES LEFT
              </span>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-px bg-[#dfe7e5]">
            {[
              ["SHIFT", selected.time],
              ["CHECK-IN", "30 min before"],
              ["TEAM", selected.organiser],
              ["REWARD", "+15 after shift"],
            ].map(([label, value]) => (
              <span className="bg-white p-3" key={label}>
                <small className="block font-['Space_Grotesk'] text-[6px] font-bold tracking-[0.1em] text-[#7a8986]">
                  {label}
                </small>
                <strong className="mt-1 block text-[8px] leading-[1.3] text-[#07182e]">
                  {value}
                </strong>
              </span>
            ))}
          </div>
          <div className="border-t border-[#e1e8e6] p-3">
            <strong className="font-['Space_Grotesk'] text-[9px] text-[#07182e]">
              What you’ll do
            </strong>
            <p className="mt-1 text-[8px] leading-[1.45] text-[#61716e]">{selected.detail}</p>
          </div>
        </section>

        <div className="mt-3 flex items-center gap-2.5 border border-[#bde9db] bg-[#edfff9] p-2.5 text-[8px] leading-[1.4] text-[#486c63]">
          <ShieldIcon className="h-4 w-4 shrink-0 text-[#1f7a60]" />
          <span>
            <strong className="text-[#07182e]">Approved organiser</strong> · Check-in and completion
            are verified privately by the venue.
          </span>
        </div>

        <button
          className="wide-primary"
          disabled={isRegistered}
          onClick={() => onRegister(selected)}
        >
          {isRegistered ? (
            "This shift is booked"
          ) : (
            <>
              Choose this volunteer shift <ArrowIcon />
            </>
          )}
        </button>
        <p className="mt-2 text-center text-[7px] text-[#71807d]">
          No ticket purchase required · You can cancel up to 24 hours before check-in
        </p>
      </main>
    </div>
  );
}

function AttendPoapScreen({
  passes,
  collectedTitles,
  onCollect,
  onBack,
  onHome,
  onOpenWallet,
}: {
  passes: WalletPass[];
  collectedTitles: string[];
  onCollect: (pass: WalletPass) => void;
  onBack: () => void;
  onHome: () => void;
  onOpenWallet: () => void;
}) {
  const [selectedIndex, setSelectedIndex] = useState(() => {
    const firstUncollected = passes.findIndex((item) => !collectedTitles.includes(item.title));
    return firstUncollected >= 0 ? firstUncollected : 0;
  });
  const [scanPhase, setScanPhase] = useState<"ready" | "scanning">("ready");

  const pass = passes[selectedIndex] ?? passes[0];
  const isCollected = collectedTitles.includes(pass.title);
  const creditScore = Math.min(100, 76 + collectedTitles.length * 8);
  const dateNum = pass.date.slice(0, 2);
  const dateMonth = pass.date.slice(3, 6);
  const keepsakeId = `GP-HK-${dateNum}${dateMonth}-${pass.row}${pass.seat}`;

  useEffect(() => {
    if (scanPhase !== "scanning") return;
    const timer = window.setTimeout(() => {
      setScanPhase("ready");
      onCollect(pass);
    }, 1100);
    return () => window.clearTimeout(timer);
  }, [scanPhase, pass, onCollect]);

  const collectedPasses = passes.filter((item) => collectedTitles.includes(item.title));

  return (
    <div className="screen poap-scan-screen">
      <style>{`
        @keyframes poap-laser {
          0%, 100% { top: 10px; opacity: 0.85; }
          50% { top: calc(100% - 14px); opacity: 1; }
        }
        .poap-laser-line {
          animation: poap-laser 1.05s ease-in-out infinite;
        }
        @media (prefers-reduced-motion: reduce) {
          .poap-laser-line { animation: none; top: 50%; }
        }
      `}</style>
      <FlowHeader title="Attend → POAP" onBack={onBack} onHome={onHome} />
      <main className="px-4 pb-8 pt-5">
        <div className="flex items-center justify-between gap-2">
          <p className="font-['Space_Grotesk'] text-[8px] font-bold tracking-[0.12em] text-[#477069]">
            QUEST 01 · PROOF OF ATTENDANCE
          </p>
          <span className="rounded-full border border-[#bde9db] bg-[#edfff9] px-2 py-0.5 font-['Space_Grotesk'] text-[7px] font-bold text-[#1f7a60]">
            +8 CREDIT / SHOW
          </span>
        </div>
        <h1 className="mt-1.5 font-['Space_Grotesk'] text-[28px] font-semibold leading-[1.02] tracking-[-0.045em] text-[#07182e]">
          Face in.
          <br />
          Keep the night.
        </h1>
        <p className="mt-2 text-[9px] leading-[1.45] text-[#637370]">
          A consented face check at the venue kiosk verifies entry, logs attendance for your club,
          and issues a permanent, non-transferable proof of attendance.
        </p>

        <div
          className="mt-4 grid grid-cols-3 gap-1.5"
          role="tablist"
          aria-label="Eligible active passes"
        >
          {passes.map((item, index) => {
            const itemCollected = collectedTitles.includes(item.title);
            const active = index === selectedIndex;
            return (
              <button
                key={item.title}
                role="tab"
                aria-selected={active}
                onClick={() => {
                  setScanPhase("ready");
                  setSelectedIndex(index);
                }}
                className={`rounded-[3px_3px_10px_3px] border p-2 text-left transition-colors ${
                  active
                    ? "border-[#07182e] bg-[#07182e] text-white"
                    : itemCollected
                      ? "border-[#9adbc6] bg-[#edfff9] text-[#07182e]"
                      : "border-[#d5dfdd] bg-white text-[#07182e]"
                }`}
              >
                <span
                  className={`block font-['Space_Grotesk'] text-[6px] font-bold tracking-[0.09em] ${
                    active ? "text-[#4df5bf]" : itemCollected ? "text-[#1f7a60]" : "text-[#748380]"
                  }`}
                >
                  {itemCollected ? "COLLECTED" : item.date.slice(0, 6)}
                </span>
                <strong className="mt-1 block truncate font-['Space_Grotesk'] text-[9px] leading-tight">
                  {item.title}
                </strong>
              </button>
            );
          })}
        </div>

        {!isCollected ? (
          <>
            <section className="mt-3.5 overflow-hidden rounded-[3px_3px_20px_3px] border border-[#d1dcda] bg-white shadow-[0_10px_26px_rgba(7,24,46,0.06)]">
              <div className="bg-[#07182e] px-4 py-3.5 text-white">
                <div className="flex items-center justify-between gap-2">
                  <span className="flex items-center gap-1 font-['Space_Grotesk'] text-[7px] font-bold tracking-[0.1em] text-[#4df5bf]">
                    <ShieldIcon className="h-3.5 w-3.5" /> FACE-BOUND PASS
                  </span>
                  <span className="rounded-full bg-[#153152] px-2 py-0.5 font-['Space_Grotesk'] text-[7px] font-bold text-[#4df5bf]">
                    GATE A · FACE KIOSK 04
                  </span>
                </div>
                <h2 className="mt-2 font-['Space_Grotesk'] text-[18px] font-semibold leading-none tracking-[-0.03em]">
                  {pass.title}
                </h2>
                <p className="mt-1 text-[8px] text-[#a7b9c7]">
                  {pass.date} · {pass.venue}
                </p>
                <div className="mt-3 grid grid-cols-3 border-t border-[#1e3756] pt-2.5">
                  <span>
                    <strong className="block font-['Space_Grotesk'] text-[13px] leading-none">
                      {pass.section}
                    </strong>
                    <small className="mt-1 block font-['Space_Grotesk'] text-[6px] font-bold tracking-[0.1em] text-[#8fa4b5]">
                      SECTION
                    </small>
                  </span>
                  <span>
                    <strong className="block font-['Space_Grotesk'] text-[13px] leading-none">
                      {pass.row}
                    </strong>
                    <small className="mt-1 block font-['Space_Grotesk'] text-[6px] font-bold tracking-[0.1em] text-[#8fa4b5]">
                      ROW
                    </small>
                  </span>
                  <span>
                    <strong className="block font-['Space_Grotesk'] text-[13px] leading-none">
                      {pass.seat}
                    </strong>
                    <small className="mt-1 block font-['Space_Grotesk'] text-[6px] font-bold tracking-[0.1em] text-[#8fa4b5]">
                      SEAT
                    </small>
                  </span>
                </div>
              </div>

              <div className="px-4 pb-3 pt-4 text-center">
                <div
                  className={`relative mx-auto grid h-[184px] w-[184px] place-items-center overflow-hidden rounded-full border transition-colors ${
                    scanPhase === "scanning"
                      ? "border-[#2f7965] bg-[#f4fffb]"
                      : "border-[#dce4e2] bg-white"
                  }`}
                >
                  <FaceRing
                    state={scanPhase === "scanning" ? "scanning" : "idle"}
                    size={160}
                    label="Venue kiosk face check"
                  />
                  {scanPhase === "scanning" && (
                    <span
                      aria-hidden="true"
                      className="poap-laser-line pointer-events-none absolute left-2 right-2 h-[3px] rounded-full bg-[#4df5bf] shadow-[0_0_12px_#4df5bf]"
                    />
                  )}
                </div>

                <div className="mt-2.5 flex items-center justify-center gap-2 text-left text-[7px] text-[#6a7976]">
                  <span className="refresh-dot shrink-0" />
                  <span>
                    <strong className="block text-[9px] text-[#07182e]">
                      {scanPhase === "scanning"
                        ? "Matching encrypted face template…"
                        : "Kiosk ready · look at the camera"}
                    </strong>
                    {scanPhase === "scanning"
                      ? "Consented check · no HKID · no image stored"
                      : "Your face check unlocks the attendance keepsake"}
                  </span>
                </div>
              </div>

              <div className="flex items-center gap-2.5 border-t border-[#e1e8e7] bg-[#eef4f2] px-3.5 py-2.5 text-[8px] leading-[1.35] text-[#61716e]">
                <LockIcon className="h-4 w-4 shrink-0 text-[#07182e]" />
                <span>
                  <strong className="block text-[9px] text-[#07182e]">
                    Bound to attendee · Non-transferable
                  </strong>
                  Unlocks only on a verified venue face check. Cannot be sent, sold, or traded.
                </span>
              </div>
            </section>

            <div className="mt-3 flex justify-center">
              <TrustSyncLine />
            </div>

            <button
              className="wide-primary"
              disabled={scanPhase === "scanning"}
              onClick={() => setScanPhase("scanning")}
            >
              {scanPhase === "scanning" ? (
                "Checking at Face Kiosk 04…"
              ) : (
                <>
                  Face check in &amp; collect POAP <ArrowIcon />
                </>
              )}
            </button>
          </>
        ) : (
          <>
            <div className="mt-3.5 flex items-center gap-2.5 rounded-[3px_3px_14px_3px] border border-[#9adbc6] bg-[#edfff9] p-3">
              <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-[#4df5bf] text-[#07182e]">
                <ShieldIcon className="h-4 w-4" />
              </span>
              <span className="min-w-0 flex-1 text-[8px] leading-[1.35] text-[#3a6b5d]">
                <strong className="block text-[10px] text-[#07182e]">
                  Attendance verified · Keepsake collected
                </strong>
                Face Kiosk 04 logged attendance · +8 club Credit synced
              </span>
              <span className="rounded-full bg-[#07182e] px-2 py-1 font-['Space_Grotesk'] text-[8px] font-bold text-[#4df5bf]">
                +8
              </span>
            </div>

            <section className="mt-3 grid min-h-[184px] grid-cols-[124px_1fr] overflow-hidden rounded-[3px_3px_20px_3px] bg-[#07182e] text-left text-white shadow-[0_12px_28px_rgba(7,24,46,0.14)]">
              <div className="poap-art">
                <span>{dateNum}</span>
                <small>
                  {dateMonth}
                  <br />
                  HK
                </small>
                <i />
              </div>
              <div className="flex flex-col justify-between p-3.5">
                <div>
                  <div className="flex items-center justify-between gap-1.5">
                    <span className="font-['Space_Grotesk'] text-[7px] font-bold tracking-[0.1em] text-[#4df5bf]">
                      SOFT POAP SOUVENIR
                    </span>
                    <span className="inline-flex items-center gap-1 rounded-full border border-[#294666] bg-[#102949] px-1.5 py-0.5 font-['Space_Grotesk'] text-[6px] font-bold text-[#b8d0e4]">
                      <LockIcon className="h-2.5 w-2.5 text-[#4df5bf]" /> LOCKED TO YOU
                    </span>
                  </div>
                  <h2 className="mt-2.5 font-['Space_Grotesk'] text-[19px] font-semibold leading-[1.04] tracking-[-0.04em] text-white">
                    {pass.title}
                    <br />I was there.
                  </h2>
                  <p className="mt-2 text-[8px] leading-[1.4] text-[#b4c4d0]">
                    {pass.venue} · {pass.section} · Row {pass.row} · Seat {pass.seat}
                  </p>
                </div>
                <div className="mt-3 border-t border-[#1d3654] pt-2 text-[7px] text-[#8ea4b5]">
                  <strong className="font-['Space_Grotesk'] tracking-[0.06em] text-[#4df5bf]">
                    {keepsakeId}
                  </strong>{" "}
                  · Non-transferable · No HKID
                </div>
              </div>
            </section>

            <section className="mt-3 rounded-[3px_3px_14px_3px] border border-[#d5dfdd] bg-white p-3">
              <div className="flex items-center justify-between">
                <span className="font-['Space_Grotesk'] text-[7px] font-bold tracking-[0.1em] text-[#5c6e6b]">
                  UPDATED FAN CREDIT
                </span>
                <strong className="font-['Space_Grotesk'] text-[14px] text-[#07182e]">
                  {creditScore}
                  <span className="text-[9px] text-[#7c8b88]"> / 100</span>
                </strong>
              </div>
              <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-[#dfe8e5]">
                <div
                  className="h-full rounded-full bg-[linear-gradient(90deg,#4df5bf,#8fc2ff,#ffb3c7)] transition-[width] duration-500"
                  style={{ width: `${creditScore}%` }}
                />
              </div>
              <p className="mt-2 text-[8px] leading-[1.35] text-[#556965]">
                {creditScore >= 75
                  ? "Level 3 · Core Fan — top unpaid queue rank. Eligible for Level 4 Verified Guardian."
                  : `${75 - creditScore} more Credit to Level 3 · Core Fan, the top unpaid queue rank.`}
              </p>
            </section>

            <button className="wide-primary" onClick={onBack}>
              Back to Fan Credit <ArrowIcon />
            </button>
            <button
              className="mt-2 flex h-10 w-full items-center justify-center rounded-[3px] border border-[#c6d4d1] bg-white text-[10px] font-bold text-[#07182e]"
              onClick={onOpenWallet}
            >
              Open GatePass Wallet
            </button>
          </>
        )}

        <section className="mt-5 border border-[#d4dfdd] bg-white p-3.5">
          <div className="flex items-center justify-between">
            <span className="font-['Space_Grotesk'] text-[8px] font-bold tracking-[0.09em] text-[#07182e]">
              MY ATTENDANCE KEEPSAKES
            </span>
            <span className="font-['Space_Grotesk'] text-[7px] font-bold text-[#2f7965]">
              {collectedPasses.length + 1} IN ACCOUNT
            </span>
          </div>
          <div className="mt-2.5 grid gap-2">
            {collectedPasses.map((item) => (
              <div
                key={item.title}
                className="flex items-center justify-between gap-2 rounded-[3px_3px_10px_3px] border border-[#bde9db] bg-[#edfff9] px-2.5 py-2"
              >
                <div className="flex min-w-0 items-center gap-2.5">
                  <span className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-[#07182e] font-['Space_Grotesk'] text-[8px] font-bold text-[#4df5bf]">
                    {item.date.slice(0, 2)}
                  </span>
                  <span className="min-w-0">
                    <strong className="block truncate font-['Space_Grotesk'] text-[10px] text-[#07182e]">
                      {item.title}
                    </strong>
                    <small className="block truncate text-[7px] text-[#557068]">
                      {item.venue} · {item.section} · Non-transferable
                    </small>
                  </span>
                </div>
                <span className="shrink-0 rounded-full bg-[#07182e] px-1.5 py-0.5 font-['Space_Grotesk'] text-[6px] font-bold text-[#4df5bf]">
                  NEW · +8
                </span>
              </div>
            ))}
            <div className="flex items-center justify-between gap-2 rounded-[3px_3px_10px_3px] border border-[#e1e8e6] bg-[#f7faf9] px-2.5 py-2">
              <div className="flex min-w-0 items-center gap-2.5">
                <span className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-[#dce6e4] font-['Space_Grotesk'] text-[8px] font-bold text-[#07182e]">
                  02
                </span>
                <span className="min-w-0">
                  <strong className="block truncate font-['Space_Grotesk'] text-[10px] text-[#07182e]">
                    Harbourfront Acoustic Night
                  </strong>
                  <small className="block truncate text-[7px] text-[#687875]">
                    02 SEP · West Kowloon · Non-transferable
                  </small>
                </span>
              </div>
              <span className="shrink-0 font-['Space_Grotesk'] text-[6px] font-bold tracking-[0.08em] text-[#5e726e]">
                VERIFIED
              </span>
            </div>
          </div>
        </section>

        <div className="souvenir-note">
          <span>
            <strong>A memory, not an asset</strong>No trading, gas, wallet-connect, HKID, or seed
            phrase required.
          </span>
        </div>
      </main>
    </div>
  );
}

type WalletStatus = "Active" | "Listed" | "Transferred";

function CoverScreen({
  onSignIn,
  onContinueDemo,
  onPathC,
  demoBusy,
  demoError,
}: {
  onSignIn: () => void;
  onContinueDemo: () => void;
  onPathC: () => void;
  demoBusy?: boolean;
  demoError?: string;
}) {
  return (
    <div className="screen cover-screen">
      <main className="cover-main">
        <div className="cover-top">
          <TicketMark />
          <span>VENUE-SIDE · 390 × 844</span>
        </div>

        <div className="cover-hero">
          <span className="cover-index">HK / VENUE-SIDE PROXY</span>
          <h1>
            GatePass
            <small>Face-bound resale. Fraud-free gates.</small>
          </h1>
          <p>
            An independent venue-side proxy for resale and ticketing-fraud control in Hong Kong. Buy
            on any external primary platform, register here, then enter with a consented on-device /
            venue-kiosk face check — no HKID required, encrypted facial template hash, PDPO-aware.
          </p>
          <span className="cover-disclaimer">
            Not affiliated with Cityline, URBTIX or Trip.com · No organiser APIs
          </span>
        </div>

        {demoError && (
          <p className="mt-3 rounded-[3px_3px_12px_3px] border border-[#e8b4ae] bg-[#fff4f2] px-3 py-2 text-[8px] leading-[1.45] text-[#8a2b2b]">
            {demoError}
          </p>
        )}
        <div className="demo-paths">
          <button onClick={onContinueDemo} disabled={demoBusy}>
            <span>SHARED DEMO FOR TESTING</span>
            <strong>Continue as demo</strong>
            <p>
              No email or password. Switch Demo seller, Demo buyer, and Demo gate staff. Records stay
              in Supabase on those shared parties.
            </p>
            <i>
              {demoBusy ? "Opening shared demo…" : "Enter shared demo"} <ArrowIcon />
            </i>
          </button>
          <button onClick={onSignIn}>
            <span>NORMAL ACCOUNT</span>
            <strong>Sign in or create an account</strong>
            <p>
              Seller, buyer, and gate staff stay on their own pages. Role cannot be changed later.
            </p>
            <i>
              Sign in <ArrowIcon />
            </i>
          </button>
        </div>
        <button className="cover-path-c" onClick={onPathC}>
          <span>
            <small>PATH C · MEETUP</small>
            <strong>Case 3 physical handover</strong>
          </span>
          <em>15-min dual face scan</em>
          <ArrowIcon />
        </button>

        <section className="idea-legend">
          <p>PRODUCT LAYERS</p>
          <div>
            <span>01</span>
            <strong>Venue-Side Proxy</strong>
            <small>Barcode flag on gate list</small>
          </div>
          <div>
            <span>02</span>
            <strong>4-Layer Anti-Fraud</strong>
            <small>Face · flag · escrow · deposit</small>
          </div>
          <div>
            <span>03</span>
            <strong>Fan Club Priority</strong>
            <small>Lv4 → Lv3 · same level FCFS</small>
          </div>
          <div>
            <span>04</span>
            <strong>Liveness &amp; Backup</strong>
            <small>1 face = 1 identity</small>
          </div>
        </section>
      </main>
    </div>
  );
}

type WalletPass = {
  id: string;
  title: string;
  date: string;
  venue: string;
  section: string;
  row: string;
  seat: string;
  note: string;
  photo: string;
  faceValue: number;
  status: WalletStatus;
  ticketCase: TicketCase;
  /** External primary platform the ticket was bought on. */
  source: string;
  /** Unchanged external barcode, flagged on the venue's local gate list. */
  barcodeId: string;
  backupFaceEntry: boolean;
  recipient?: string;
  listPrice?: number;
  live?: boolean;
  ticketStatus?: string;
  qrToken?: string;
  qrPayload?: string;
  listingId?: string;
  transferId?: string;
  paymentId?: string;
  paymentStatus?: string;
  eventStartsAt?: string;
  ownerId?: string;
  revokedQr?: boolean;
};

const initialPasses: WalletPass[] = [
  {
    id: "nh-18",
    title: "Neon Harbour Live",
    date: "24 NOV · 8:00 PM",
    venue: "AsiaWorld–Arena",
    section: "Floor B",
    row: "12",
    seat: "18",
    note: "Gate-ready · face check",
    photo: photos.event,
    faceValue: 680,
    status: "Active",
    ticketCase: 1,
    source: "Cityline",
    barcodeId: "CTL-24NOV-8842-18",
    backupFaceEntry: true,
  },
  {
    id: "nh-19",
    title: "Neon Harbour Live",
    date: "24 NOV · 8:00 PM",
    venue: "AsiaWorld–Arena",
    section: "Floor B",
    row: "12",
    seat: "19",
    note: "Gate-ready · face check",
    photo: photos.event,
    faceValue: 680,
    status: "Active",
    ticketCase: 1,
    source: "Cityline",
    barcodeId: "CTL-24NOV-8842-19",
    backupFaceEntry: true,
  },
  {
    id: "hl-09",
    title: "Harbour Lights",
    date: "18 OCT · 7:30 PM",
    venue: "AsiaWorld–Expo",
    section: "Lower 14",
    row: "F",
    seat: "09",
    note: "Gate-ready · face check",
    photo: photos.related[0],
    faceValue: 480,
    status: "Active",
    ticketCase: 1,
    source: "Cityline",
    barcodeId: "CTL-18OCT-5520-09",
    backupFaceEntry: false,
  },
  {
    id: "pk-27",
    title: "The Paper Kites",
    date: "23 NOV · 7:45 PM",
    venue: "The Box, Freespace",
    section: "Balcony B",
    row: "3",
    seat: "27",
    note: "Physical · pickup T-72h → T-24h",
    photo: photos.related[3],
    faceValue: 560,
    status: "Active",
    ticketCase: 2,
    source: "URBTIX",
    barcodeId: "UBX-23NOV-3027-27",
    backupFaceEntry: true,
  },
  {
    id: "ce-11",
    title: "City Echoes",
    date: "06 DEC · 8:15 PM",
    venue: "MacPherson Stadium",
    section: "Upper 31",
    row: "C",
    seat: "11",
    note: "Listed · HK$380 · 3 in queue",
    listPrice: 380,
    photo: photos.related[4],
    faceValue: 380,
    status: "Listed",
    ticketCase: 3,
    source: "URBTIX",
    barcodeId: "UBX-06DEC-7731-11",
    backupFaceEntry: false,
  },
  {
    id: "ag-22",
    title: "Afterglow",
    date: "14 NOV · 8:00 PM",
    venue: "KITEC Music Zone",
    section: "Lower 16",
    row: "H",
    seat: "22",
    note: "Sent to K. Wong · face bound",
    photo: photos.related[2],
    faceValue: 420,
    status: "Transferred",
    ticketCase: 1,
    source: "Trip.com",
    barcodeId: "TRP-14NOV-2204-22",
    backupFaceEntry: false,
    recipient: "K. Wong",
  },
];

type VenueKind = "arena" | "expo" | "coliseum" | "club" | "theatre" | "stadium";

function getVenueKind(venue: string): VenueKind {
  if (venue.includes("Coliseum")) return "coliseum";
  if (venue.includes("KITEC")) return "club";
  if (venue.includes("Freespace")) return "theatre";
  if (venue.includes("MacPherson") || venue.includes("Queen Elizabeth")) return "stadium";
  if (venue.includes("Expo") && !venue.includes("Arena")) return "expo";
  return "arena";
}

type VenueZone = {
  id: "standard" | "premium" | "balcony";
  path: string;
  labelX: number;
  labelY: number;
  marker: [number, number];
};

type VenueMapConfig = {
  outline: string;
  stage: { x: number; y: number; width: number; height: number; label: string };
  zones: VenueZone[];
  decorative: Array<{ path: string; label: string; x: number; y: number }>;
};

const venueMaps: Record<VenueKind, VenueMapConfig> = {
  arena: {
    outline: "M45 13h250q37 0 37 37v119q0 37-37 37H45Q8 206 8 169V50Q8 13 45 13Z",
    stage: { x: 103, y: 20, width: 134, height: 31, label: "MAIN STAGE" },
    zones: [
      {
        id: "standard",
        path: "M31 70 75 82v82l-34 10Q22 123 31 70Z",
        labelX: 51,
        labelY: 118,
        marker: [45, 130],
      },
      {
        id: "premium",
        path: "M106 77h72v61h-72q-9 0-9-9V86q0-9 9-9Z",
        labelX: 142,
        labelY: 105,
        marker: [142, 119],
      },
      {
        id: "balcony",
        path: "m170 157 145 10q-5 27-22 39H170Z",
        labelX: 244,
        labelY: 181,
        marker: [252, 190],
      },
    ],
    decorative: [
      { path: "M188 78h62v61h-62Z", label: "FLOOR B", x: 219, y: 108 },
      { path: "M265 82 310 71q8 54-10 102l-35-9Z", label: "LOWER 16", x: 287, y: 120 },
      { path: "M52 178q8 20 19 28h91v-48Z", label: "UPPER 22", x: 110, y: 184 },
    ],
  },
  expo: {
    outline: "M23 13h294q15 0 15 15v163q0 15-15 15H23Q8 206 8 191V28q0-15 15-15Z",
    stage: { x: 72, y: 20, width: 196, height: 29, label: "EXPO END STAGE" },
    zones: [
      { id: "premium", path: "M105 61h130v45H105Z", labelX: 170, labelY: 82, marker: [170, 94] },
      { id: "standard", path: "M75 112h190v45H75Z", labelX: 170, labelY: 133, marker: [126, 145] },
      { id: "balcony", path: "M33 165h274v31H33Z", labelX: 170, labelY: 183, marker: [247, 185] },
    ],
    decorative: [
      { path: "M24 59h43v98H24Z", label: "WEST", x: 45, y: 111 },
      { path: "M273 59h43v98h-43Z", label: "EAST", x: 294, y: 111 },
    ],
  },
  coliseum: {
    outline: "M170 9C265 9 327 51 327 110S265 211 170 211 13 169 13 110 75 9 170 9Z",
    stage: { x: 126, y: 84, width: 88, height: 50, label: "360° STAGE" },
    zones: [
      {
        id: "premium",
        path: "M113 72q57-29 114 0l-13 17h-88Z",
        labelX: 170,
        labelY: 66,
        marker: [170, 76],
      },
      {
        id: "standard",
        path: "M35 77q-15 33 0 67l57-17V94Z",
        labelX: 59,
        labelY: 111,
        marker: [69, 116],
      },
      {
        id: "balcony",
        path: "M55 161q115 66 230 0l-41-25q-74 37-148 0Z",
        labelX: 170,
        labelY: 180,
        marker: [229, 166],
      },
    ],
    decorative: [
      { path: "M248 77v67l57-17q15-33 0-67Z", label: "RED GATE", x: 279, y: 111 },
      { path: "M91 36q79-38 158 0l-31 29q-48-19-96 0Z", label: "NORTH BOWL", x: 170, y: 42 },
    ],
  },
  club: {
    outline: "M34 13h272q26 0 26 26v141q0 26-26 26H34Q8 206 8 180V39q0-26 26-26Z",
    stage: { x: 77, y: 20, width: 186, height: 27, label: "MUSIC ZONE STAGE" },
    zones: [
      { id: "premium", path: "M90 57h160v43H90Z", labelX: 170, labelY: 78, marker: [170, 89] },
      { id: "standard", path: "M61 106h218v56H61Z", labelX: 170, labelY: 132, marker: [121, 145] },
      { id: "balcony", path: "M38 169h264v28H38Z", labelX: 170, labelY: 185, marker: [260, 185] },
    ],
    decorative: [
      { path: "M20 57h32v105H20Z", label: "BAR", x: 36, y: 112 },
      { path: "M288 57h32v105h-32Z", label: "SIDE", x: 304, y: 112 },
    ],
  },
  theatre: {
    outline: "M55 13h230q32 0 32 32v129q0 32-32 32H55q-32 0-32-32V45q0-32 32-32Z",
    stage: { x: 92, y: 20, width: 156, height: 28, label: "PROSCENIUM STAGE" },
    zones: [
      { id: "premium", path: "M109 58h122l15 56H94Z", labelX: 170, labelY: 86, marker: [170, 101] },
      {
        id: "standard",
        path: "M54 61h44l-16 81H39q2-44 15-81Z",
        labelX: 66,
        labelY: 103,
        marker: [61, 121],
      },
      {
        id: "balcony",
        path: "M55 159q115 58 230 0l-17-23q-98 38-196 0Z",
        labelX: 170,
        labelY: 174,
        marker: [231, 165],
      },
    ],
    decorative: [
      { path: "M242 61h44q13 37 15 81h-43Z", label: "STALLS R", x: 270, y: 103 },
      { path: "M90 122q80 27 160 0l-5 26q-75 30-150 0Z", label: "REAR STALLS", x: 170, y: 140 },
    ],
  },
  stadium: {
    outline: "M170 9C265 9 327 51 327 110S265 211 170 211 13 169 13 110 75 9 170 9Z",
    stage: { x: 128, y: 86, width: 84, height: 40, label: "CENTRE FLOOR" },
    zones: [
      {
        id: "premium",
        path: "M113 69q57-25 114 0l-14 18h-86Z",
        labelX: 170,
        labelY: 65,
        marker: [170, 78],
      },
      {
        id: "standard",
        path: "M31 74q-20 36 0 72l67-20V94Z",
        labelX: 58,
        labelY: 111,
        marker: [69, 124],
      },
      {
        id: "balcony",
        path: "M54 160q116 70 232 0l-42-26q-74 40-148 0Z",
        labelX: 170,
        labelY: 181,
        marker: [233, 165],
      },
    ],
    decorative: [
      { path: "M242 74v72l67-20q20-36 0-72Z", label: "LOWER EAST", x: 282, y: 111 },
      { path: "M85 34q85-37 170 0l-34 28q-51-19-102 0Z", label: "UPPER NORTH", x: 170, y: 40 },
    ],
  },
};

function OwnedResaleScreen({
  passes,
  filterName,
  onBack,
  onHome,
  onSelect,
  onRegister,
}: {
  passes: WalletPass[];
  filterName: string | null;
  onBack: () => void;
  onHome: () => void;
  onSelect: (pass: WalletPass) => void;
  onRegister: () => void;
}) {
  const activePasses = passes.filter((pass) => pass.status === "Active");
  const eligiblePasses = filterName
    ? activePasses.filter((pass) => pass.title === filterName)
    : activePasses;

  return (
    <div className="screen owned-resale-screen">
      <FlowHeader title="Sell or transfer" onBack={onBack} onHome={onHome} />
      <main className="px-4 pb-8 pt-5">
        <p className="font-['Space_Grotesk'] text-[8px] font-bold tracking-[0.12em] text-[#477069]">
          MY FACE-BOUND TICKETS
        </p>
        <h1 className="mt-1.5 font-['Space_Grotesk'] text-[29px] font-semibold leading-[1.02] tracking-[-0.045em] text-[#07182e]">
          Choose a pass
          <br />
          to resell.
        </h1>
        <p className="mt-2.5 max-w-[325px] text-[9px] leading-[1.5] text-[#637370]">
          Only face-bound passes registered to you appear here. GatePass locks your ownership token
          and pauses the venue gate flag before anything is listed.
        </p>
        {filterName && (
          <p className="mt-2 font-['Space_Grotesk'] text-[8px] font-bold text-[#2f7965]">
            FILTERED FOR · {filterName.toUpperCase()}
          </p>
        )}

        <div className="mt-4 flex items-center gap-2 border border-[#bde9db] bg-[#edfff9] p-2.5 text-[8px] text-[#3f7063]">
          <ShieldIcon className="h-4 w-4 shrink-0" />
          <span>
            <strong className="text-[#07182e]">
              {eligiblePasses.length} {eligiblePasses.length === 1 ? "pass" : "passes"} eligible
            </strong>{" "}
            · Venue gate list synced · Seller fee HK${SELLER_FEE}
          </span>
        </div>

        <div className="mt-4 grid gap-2.5">
          {eligiblePasses.map((pass) => (
            <button
              className="grid min-h-[132px] grid-cols-[92px_1fr] overflow-hidden rounded-[3px_3px_16px_3px] border border-[#d3dedd] bg-white text-left transition-colors hover:border-[#4c8b79]"
              onClick={() => onSelect(pass)}
              key={pass.id}
            >
              <span className="relative overflow-hidden bg-[#07182e]">
                <img className="h-full w-full object-cover opacity-75" src={pass.photo} alt="" />
                <span className="absolute bottom-2 left-2 rounded-full bg-[#4df5bf] px-1.5 py-1 font-['Space_Grotesk'] text-[6px] font-bold text-[#07182e]">
                  ELIGIBLE
                </span>
              </span>
              <span className="relative p-3">
                <span className="flex items-center gap-1 text-[7px] font-bold text-[#2f7965]">
                  <FaceScanIcon className="h-3.5 w-3.5" /> Face-bound · {pass.source}
                </span>
                <strong className="mt-2 block font-['Space_Grotesk'] text-[15px] leading-none text-[#07182e]">
                  {pass.title}
                </strong>
                <small className="mt-1.5 block text-[7px] text-[#687875]">
                  {pass.date} · {pass.venue}
                </small>
                <span className="mt-2.5 flex items-end justify-between">
                  <span className="text-[8px] text-[#60716d]">
                    {pass.section} · Row {pass.row} · Seat {pass.seat}
                    <strong className="mt-1 block text-[#07182e]">
                      {ticketCaseInfo[pass.ticketCase].label} ·{" "}
                      {ticketCaseInfo[pass.ticketCase].short}
                    </strong>
                  </span>
                  <span className="flex items-center gap-1 text-[7px] font-bold text-[#2f7965]">
                    Verify <ArrowIcon className="h-3.5 w-3.5" />
                  </span>
                </span>
              </span>
            </button>
          ))}
          {eligiblePasses.length === 0 && (
            <div className="rounded-[3px_3px_16px_3px] border border-dashed border-[#b9c8c4] bg-white px-6 py-9 text-center">
              <LockIcon className="mx-auto h-7 w-7 text-[#71827d]" />
              <strong className="mt-3 block font-['Space_Grotesk'] text-[14px] text-[#07182e]">
                No registered pass for this show
              </strong>
              <p className="mt-1.5 text-[8px] leading-[1.4] text-[#687875]">
                Register the ticket you bought externally first — then it can be resold or gifted.
              </p>
              <button
                className="mx-auto mt-3 flex items-center gap-1.5 rounded-full bg-[#07182e] px-3 py-2 text-[8px] font-bold text-white"
                onClick={onRegister}
              >
                <PlusIcon className="h-3.5 w-3.5 text-[#4df5bf]" /> Register a ticket
              </button>
            </div>
          )}
        </div>

        <section className="mt-5 border border-[#d4dfdd] bg-white p-3.5">
          <p className="font-['Space_Grotesk'] text-[8px] font-bold tracking-[0.08em] text-[#07182e]">
            WHY VERIFY FIRST?
          </p>
          <div className="mt-2.5 grid grid-cols-3 gap-2">
            {[
              ["01", "Confirm face ownership"],
              ["02", "Pause venue gate flag"],
              ["03", "List · seller fee HK$0"],
            ].map(([number, label]) => (
              <span className="text-[7px] leading-[1.35] text-[#61716d]" key={number}>
                <strong className="mb-1 block font-['Space_Grotesk'] text-[9px] text-[#2f7965]">
                  {number}
                </strong>
                {label}
              </span>
            ))}
          </div>
        </section>
      </main>
    </div>
  );
}

function TrustSyncLine({
  label = "Venue gate list synced · Face-check flag active",
}: {
  label?: string;
}) {
  return (
    <div className="trust-sync">
      <ShieldIcon />
      <span>{label}</span>
      <i />
    </div>
  );
}

function WalletScreen({
  passes,
  tab,
  audience = "seller",
  onTab,
  onBack,
  onHome,
  onOpenPass,
  onListPass,
  onOpenListed,
  onOpenTransferred,
  onRegister,
  onFriendTransfer,
}: {
  passes: WalletPass[];
  tab: WalletStatus;
  audience?: "seller" | "buyer";
  onTab: (tab: WalletStatus) => void;
  onBack: () => void;
  onHome: () => void;
  onOpenPass: (pass: WalletPass) => void;
  onListPass: () => void;
  onOpenListed: (pass: WalletPass) => void;
  onOpenTransferred: (pass: WalletPass) => void;
  onRegister: (concert?: string) => void;
  onFriendTransfer: (pass: WalletPass, friend: string) => void;
}) {
  const [friendConcert, setFriendConcert] = useState<string | null>(null);
  const counts: Record<WalletStatus, number> = {
    Active: passes.filter((pass) => pass.status === "Active").length,
    Listed: passes.filter((pass) => pass.status === "Listed").length,
    Transferred: passes.filter((pass) => pass.status === "Transferred").length,
  };
  const heldTotal = counts.Active + counts.Listed;
  const visible = passes.filter((pass) => pass.status === tab);
  const concertTitles = Array.from(new Set(visible.map((pass) => pass.title)));
  const friendPasses = friendConcert
    ? passes.filter((pass) => pass.title === friendConcert && pass.status === "Active")
    : [];

  function openCurrent(pass: WalletPass) {
    if (tab === "Active") onOpenPass(pass);
    if (tab === "Listed") onOpenListed(pass);
    if (tab === "Transferred") onOpenTransferred(pass);
  }

  function renderCard(pass: WalletPass) {
    return (
      <button className="wallet-pass-card" onClick={() => openCurrent(pass)} key={pass.id}>
        <div className="wallet-pass-art">
          <img src={pass.photo} alt="" />
          <span>
            {tab === "Active" ? ticketCaseInfo[pass.ticketCase].label : tab.toUpperCase()}
          </span>
        </div>
        <div className="wallet-pass-copy">
          <span className="verified-pass">
            <ShieldIcon /> Face-bound · {pass.source}
          </span>
          <h2>{pass.title}</h2>
          <p>{pass.date}</p>
          <p>
            {pass.section} · Row {pass.row} · Seat {pass.seat}
          </p>
          <strong>{pass.note}</strong>
        </div>
        <ArrowIcon />
      </button>
    );
  }

  return (
    <div className="screen wallet-screen">
      <FlowHeader title="GatePass Wallet" onBack={onBack} onHome={onHome} />
      <main className="wallet-main">
        <div className="wallet-heading">
          <div>
            <p className="eyebrow">My tickets</p>
            <h1>Your face-bound passes.</h1>
          </div>
          <span>
            {heldTotal} {heldTotal === 1 ? "PASS" : "PASSES"} HELD
          </span>
        </div>
        <TrustSyncLine />

        <div className="wallet-tabs" role="tablist" aria-label="Pass status">
          {(["Active", "Listed", "Transferred"] as WalletStatus[]).map((status) => (
            <button
              role="tab"
              aria-selected={tab === status}
              className={tab === status ? "active" : ""}
              onClick={() => onTab(status)}
              key={status}
            >
              {status}
              <span>{counts[status]}</span>
            </button>
          ))}
        </div>

        {visible.length === 0 && (
          <div className="mt-4 rounded-[3px_3px_16px_3px] border border-dashed border-[#b9c8c4] bg-white px-6 py-8 text-center">
            <strong className="block font-['Space_Grotesk'] text-[13px] text-[#07182e]">
              No {tab.toLowerCase()} passes yet
            </strong>
            <p className="mt-1.5 text-[8px] leading-[1.4] text-[#687875]">
              {tab === "Active"
                ? "Register a ticket you bought on an external platform to get started."
                : tab === "Listed"
                  ? "Passes you list for verified resale appear here."
                  : "Resale handovers and friend transfers appear here."}
            </p>
          </div>
        )}

        {tab === "Active" ? (
          concertTitles.map((title) => {
            const group = visible.filter((pass) => pass.title === title);
            const held = passes.filter(
              (pass) => pass.title === title && pass.status !== "Transferred",
            ).length;
            return (
              <section className="wallet-group" key={title}>
                <div className="wallet-group-head">
                  <span>
                    <strong>{title}</strong>
                    <small>
                      {held} / {MAX_TICKETS_PER_CONCERT} held for this concert
                    </small>
                  </span>
                  <span className="slot-dots" aria-label={`${held} of 3 ticket slots used`}>
                    {Array.from({ length: MAX_TICKETS_PER_CONCERT }, (_, index) => (
                      <i className={index < held ? "on" : ""} key={index} />
                    ))}
                  </span>
                </div>
                <div className="wallet-list">{group.map(renderCard)}</div>
                {audience === "seller" && (
                <div className="wallet-group-actions">
                  <button onClick={() => setFriendConcert(title)}>
                    <SendIcon /> Transfer to Friend
                  </button>
                  <button
                    disabled={held >= MAX_TICKETS_PER_CONCERT}
                    onClick={() => onRegister(title)}
                  >
                    <PlusIcon /> {held >= MAX_TICKETS_PER_CONCERT ? "3 / 3 held" : "Register more"}
                  </button>
                </div>
                )}
              </section>
            );
          })
        ) : (
          <div className="wallet-list">{visible.map(renderCard)}</div>
        )}

        {tab === "Active" && audience === "seller" && (
          <>
            <button className="wallet-list-action" onClick={() => onRegister()}>
              <PlusIcon /> Register a ticket · up to 3 per concert
            </button>
            <button className="wallet-list-action" onClick={onListPass}>
              List an active pass · seller fee HK${SELLER_FEE} <ArrowIcon />
            </button>
          </>
        )}

        <div className="wallet-explainer">
          <LockIcon />
          <span>
            <strong>No HKID, no seed phrases</strong>
            Passes live here automatically. Your face is kept only as an encrypted template hash —
            consented and PDPO-aware.
          </span>
        </div>
      </main>
      {friendConcert && friendPasses.length > 0 && (
        <FriendTransferModal
          passes={friendPasses}
          onClose={() => setFriendConcert(null)}
          onComplete={(pass, friend) => {
            setFriendConcert(null);
            onFriendTransfer(pass, friend);
          }}
        />
      )}
    </div>
  );
}

const friendContacts = [
  { name: "Joyce L.", handle: "@joyce.live" },
  { name: "K. Wong", handle: "@kwong.hk" },
  { name: "Sam T.", handle: "@samtsang" },
];

function FriendTransferModal({
  passes,
  onClose,
  onComplete,
}: {
  passes: WalletPass[];
  onClose: () => void;
  onComplete: (pass: WalletPass, friend: string) => void;
}) {
  const [selectedId, setSelectedId] = useState(passes[0]?.id ?? "");
  const [friend, setFriend] = useState(friendContacts[0]);
  const [phase, setPhase] = useState<"select" | "waiting" | "binding" | "done">("select");
  const [seconds, setSeconds] = useState(10 * 60);
  const selected = passes.find((pass) => pass.id === selectedId) ?? passes[0];
  const pending = phase === "waiting" || phase === "binding";
  const stepIndex = phase === "select" ? 0 : phase === "done" ? 2 : 1;

  useEffect(() => {
    if (!pending) return;
    const timer = window.setInterval(() => setSeconds((current) => Math.max(0, current - 1)), 1000);
    return () => window.clearInterval(timer);
  }, [pending]);

  useEffect(() => {
    if (phase !== "binding") return;
    const timer = window.setTimeout(() => setPhase("done"), 1800);
    return () => window.clearTimeout(timer);
  }, [phase]);

  // Closing after the friend's bind still records the completed transfer.
  function close() {
    if (phase === "done") onComplete(selected, friend.name);
    else onClose();
  }

  const minutes = Math.floor(seconds / 60);
  const remaining = String(seconds % 60).padStart(2, "0");

  return (
    <div className="sheet-backdrop" role="presentation" onClick={close}>
      <section
        className="seller-sheet max-h-[92%] overflow-y-auto"
        role="dialog"
        aria-modal="true"
        aria-labelledby="friend-transfer-title"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="sheet-handle" />
        <div className="sheet-heading">
          <div>
            <p className="eyebrow">Friend transfer · HK$0</p>
            <h2 id="friend-transfer-title">
              {phase === "done" ? "Sent. Face bound." : "Send to a friend"}
            </h2>
          </div>
          <button onClick={close}>{phase === "done" ? "Done" : "Close"}</button>
        </div>

        <div className="mt-3.5 grid grid-cols-3 gap-1.5" aria-label={`Step ${stepIndex + 1} of 3`}>
          {["Select ticket", "Friend face bind", "Gate list updated"].map((label, index) => (
            <span key={label}>
              <i
                className={`block h-1 rounded-full transition-colors ${
                  index <= stepIndex ? "bg-[#4df5bf]" : "bg-[#d5dfdd]"
                }`}
              />
              <small
                className={`mt-1.5 block font-['Space_Grotesk'] text-[6.5px] font-bold tracking-[0.06em] ${
                  index <= stepIndex ? "text-[#07182e]" : "text-[#8a9895]"
                }`}
              >
                {label.toUpperCase()}
              </small>
            </span>
          ))}
        </div>

        {phase === "select" && (
          <>
            <p className="mt-3 text-[8.5px] leading-[1.45] text-[#61716e]">
              Free and non-commercial — but your friend must complete RGB Liveness Face Binding
              before the transfer finalises. One seat, one face; no loophole.
            </p>
            <p className="mt-3 font-['Space_Grotesk'] text-[7px] font-bold tracking-[0.1em] text-[#477069]">
              CHOOSE 1 OF {passes.length} {passes.length === 1 ? "TICKET" : "TICKETS"} ·{" "}
              {selected.title.toUpperCase()}
            </p>
            <div className="mt-2 grid gap-1.5" role="radiogroup" aria-label="Ticket to send">
              {passes.map((pass) => {
                const active = pass.id === selected.id;
                return (
                  <button
                    key={pass.id}
                    role="radio"
                    aria-checked={active}
                    onClick={() => setSelectedId(pass.id)}
                    className={`flex items-center gap-2.5 rounded-[3px_3px_10px_3px] border p-2.5 text-left transition-colors ${
                      active
                        ? "border-[#07182e] bg-white shadow-[inset_0_0_0_1px_#07182e]"
                        : "border-[#d5dfdd] bg-white"
                    }`}
                  >
                    <span
                      className={`grid h-4 w-4 shrink-0 place-items-center rounded-full border ${
                        active ? "border-[#07182e] bg-[#07182e]" : "border-[#b6c4c1]"
                      }`}
                    >
                      {active && <i className="h-1.5 w-1.5 rounded-full bg-[#4df5bf]" />}
                    </span>
                    <span className="min-w-0 flex-1">
                      <strong className="block font-['Space_Grotesk'] text-[11px] text-[#07182e]">
                        {pass.section} · Row {pass.row} · Seat {pass.seat}
                      </strong>
                      <small className="mt-0.5 block truncate text-[7px] text-[#687875]">
                        {pass.barcodeId} · {ticketCaseInfo[pass.ticketCase].short}
                      </small>
                    </span>
                  </button>
                );
              })}
            </div>

            <p className="mt-3 font-['Space_Grotesk'] text-[7px] font-bold tracking-[0.1em] text-[#477069]">
              SEND TO
            </p>
            <div className="mt-2 flex flex-wrap gap-1.5">
              {friendContacts.map((contact) => (
                <button
                  key={contact.handle}
                  aria-pressed={friend.handle === contact.handle}
                  onClick={() => setFriend(contact)}
                  className={`rounded-full border px-2.5 py-1.5 text-[8px] font-bold transition-colors ${
                    friend.handle === contact.handle
                      ? "border-[#07182e] bg-[#07182e] text-white"
                      : "border-[#d5dfdd] bg-white text-[#07182e]"
                  }`}
                >
                  {contact.name}{" "}
                  <span
                    className={
                      friend.handle === contact.handle ? "text-[#4df5bf]" : "text-[#7a8986]"
                    }
                  >
                    {contact.handle}
                  </span>
                </button>
              ))}
            </div>

            <div className="escrow-callout">
              <FaceScanIcon />
              <span>
                <strong>Mandatory friend face bind</strong>
                {friend.name} has 10:00 to complete it. If they don’t, the ticket stays bound to
                you.
              </span>
            </div>

            <button className="wide-primary" onClick={() => setPhase("waiting")}>
              Send to {friend.name} <SendIcon />
            </button>
          </>
        )}

        {pending && (
          <div className="mt-4 text-center">
            <div className="mx-auto w-max">
              <FaceRing
                state={phase === "binding" ? "scanning" : "idle"}
                size={112}
                label="Friend face bind status"
              />
            </div>
            <span className="mt-3 inline-flex items-center gap-1.5 rounded-full border border-[#ecd29b] bg-[#fff8e8] px-2.5 py-1.5 font-['Space_Grotesk'] text-[7px] font-bold tracking-[0.06em] text-[#8a5a00]">
              <span className="refresh-dot !bg-[#e5ac2c]" />
              {phase === "binding"
                ? "FRIEND RUNNING RGB LIVENESS CHECK…"
                : "WAITING FOR FRIEND’S MANDATORY FACE BIND"}
            </span>
            <div className="mt-3 border border-[#d5dfdd] bg-white text-left">
              {[
                ["Ticket", `${selected.section} · Row ${selected.row} · Seat ${selected.seat}`],
                ["To", `${friend.name} ${friend.handle}`],
                ["Expires in", `${minutes}:${remaining} · auto-returns to you`],
                ["Gate list", "Still bound to your Face_Hash"],
              ].map(([label, value]) => (
                <div
                  key={label}
                  className="flex justify-between gap-3 border-t border-[#e5ecea] px-3 py-2 text-[8px] first:border-t-0"
                >
                  <span className="text-[#74827f]">{label}</span>
                  <strong className="text-right text-[#07182e]">{value}</strong>
                </div>
              ))}
            </div>
            <button
              className="wide-primary"
              disabled={phase === "binding"}
              onClick={() => setPhase("binding")}
            >
              {phase === "binding"
                ? "Verifying friend’s face…"
                : "Simulate friend completes face bind"}
            </button>
            <button className="bind-timeout" onClick={onClose}>
              Cancel transfer · keep ticket
            </button>
          </div>
        )}

        {phase === "done" && (
          <div className="mt-4 text-center">
            <div className="mx-auto w-max">
              <FaceRing state="done" size={96} label="Friend face bound" />
            </div>
            <p className="mt-3 text-[9px] leading-[1.45] text-[#61716e]">
              {friend.name} passed the RGB liveness check. The seat is now bound to their face only.
            </p>
            <div className="mt-3 rounded-[3px_3px_14px_3px] bg-[#07182e] p-3 text-left text-white">
              <small className="block font-['Space_Grotesk'] text-[6.5px] font-bold tracking-[0.1em] text-[#4df5bf]">
                VENUE GATE LIST · {selected.venue.toUpperCase()}
              </small>
              <div className="mt-2 flex items-center justify-between text-[8px]">
                <span className="text-[#a9bcc0]">Barcode (unchanged)</span>
                <strong>{selected.barcodeId}</strong>
              </div>
              <div className="mt-1.5 flex items-center justify-between text-[8px]">
                <span className="text-[#a9bcc0]">Face_Hash</span>
                <strong>
                  <s className="mr-1.5 text-[#6f8597]">
                    {shortHash(`${selected.id}-face`).slice(0, 6)}
                  </s>
                  <span className="text-[#4df5bf]">
                    {shortHash(`${selected.id}-${friend.name}`).slice(0, 6)}
                  </span>
                </strong>
              </div>
            </div>
            <button className="wide-primary" onClick={close}>
              Done · back to Wallet <ArrowIcon />
            </button>
          </div>
        )}
      </section>
    </div>
  );
}

/** The fan's external QR, rendered unchanged — GatePass never re-issues or rotates it. */
function BarcodeQr({ seed }: { seed: number }) {
  const cells = Array.from({ length: 21 * 21 }, (_, index) => {
    const x = index % 21;
    const y = Math.floor(index / 21);
    const finder = (x < 7 && y < 7) || (x > 13 && y < 7) || (x < 7 && y > 13);
    const finderOn =
      finder &&
      (x % 7 === 0 ||
        x % 7 === 6 ||
        y % 7 === 0 ||
        y % 7 === 6 ||
        (x % 7 >= 2 && x % 7 <= 4 && y % 7 >= 2 && y % 7 <= 4));
    const dataOn = !finder && (x * 17 + y * 31 + seed * 13 + x * y) % 7 < 3;
    return finderOn || dataOn;
  });

  return (
    <svg
      className="dynamic-qr"
      viewBox="-2 -2 25 25"
      aria-label="External ticket QR code, unchanged"
    >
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
  );
}

function qrSeed(barcodeId: string) {
  return Number.parseInt(shortHash(barcodeId).slice(0, 4), 16) % 97;
}

const livenessChecks = [
  "RGB colour-flash reflection",
  "Photo / screen replay rejected",
  "Head-turn + blink challenge",
  "1 Face = 1 Identity · no duplicate",
];

function LivenessBindScreen({
  pass,
  total,
  onBack,
  onHome,
  onComplete,
  onTimeout,
}: {
  pass: WalletPass;
  total: number;
  onBack: () => void;
  onHome: () => void;
  onComplete: () => void;
  onTimeout: () => void;
}) {
  const [seconds, setSeconds] = useState(9 * 60 + 58);
  const [checksDone, setChecksDone] = useState(0);
  const ready = checksDone >= livenessChecks.length;

  useEffect(() => {
    const timer = window.setInterval(() => {
      setSeconds((current) => Math.max(0, current - 1));
    }, 1000);
    return () => window.clearInterval(timer);
  }, []);

  useEffect(() => {
    if (ready) return;
    const timer = window.setTimeout(() => setChecksDone((current) => current + 1), 850);
    return () => window.clearTimeout(timer);
  }, [checksDone, ready]);

  const minutes = Math.floor(seconds / 60);
  const remainingSeconds = String(seconds % 60).padStart(2, "0");
  const templateHash = shortHash(`${pass.id}-face`);

  return (
    <div className="screen bind-screen">
      <FlowHeader title="Liveness Bind" onBack={onBack} onHome={onHome} />
      <main className="bind-main">
        <p className="eyebrow">Anti-spoofing shield · Layer 04</p>
        <h1>Verify Human Holder</h1>
        <p className="bind-intro">
          One RGB liveness check binds this seat to one real, present face. Photos, screens and
          replays are rejected — and a face already bound to another account can’t bind again.
        </p>

        <div className="bind-pillars">
          {[
            ["ANTI-SPOOFING", "RGB liveness"],
            ["1 FACE = 1 IDENTITY", "No duplicates"],
            ["NO HKID", "Consented check"],
          ].map(([title, detail]) => (
            <span key={title}>
              <strong>{title}</strong>
              {detail}
            </span>
          ))}
        </div>

        <div className="bind-escrow">
          <LockIcon />
          <span>
            <strong>HK${total} held in escrow</strong>
            Licensed payment partner · released 24h after the show ends
          </span>
        </div>

        <section className="bind-card">
          <div className="bind-timer-row">
            <span>
              TIME TO COMPLETE
              <strong>
                {minutes}:{remainingSeconds}
              </strong>
            </span>
            <small>+5:00 grace period available</small>
          </div>

          <div className="camera-ring" aria-label="Live front camera viewfinder">
            <div className="camera-view">
              <span className="camera-live">
                <i /> LIVE
              </span>
              <UserIcon />
              <span className="face-guide" />
            </div>
          </div>

          <h2>Turn head left/right and blink</h2>
          <p>Keep your face inside the guide while the RGB colour ring flashes.</p>

          <ul className="bind-checks" aria-live="polite">
            {livenessChecks.map((check, index) => {
              const state = index < checksDone ? "done" : index === checksDone ? "active" : "";
              return (
                <li className={state} key={check}>
                  <span>{state === "done" ? <CheckIcon /> : <i />}</span>
                  {check}
                </li>
              );
            })}
          </ul>
        </section>

        <div className="bind-privacy">
          <ShieldIcon />
          <span>
            <strong>Consented on-device check · No HKID required</strong>
            Encrypted facial template hash only ({templateHash.slice(0, 6)}…) · PDPO-aware · no
            video stored
          </span>
        </div>

        <div className="bind-ticket">
          <span>
            PASS
            <strong>{pass.title}</strong>
          </span>
          <span>
            SEAT
            <strong>
              {pass.section} · {pass.row} · {pass.seat}
            </strong>
          </span>
        </div>

        <button className="wide-primary" disabled={!ready} onClick={onComplete}>
          {ready ? (
            <>
              Complete Bind → Activate Pass <ArrowIcon />
            </>
          ) : (
            `Running liveness checks… ${checksDone} / ${livenessChecks.length}`
          )}
        </button>
        <button className="bind-timeout" onClick={onTimeout}>
          Simulate timeout → Auto-return &amp; refund
        </button>
      </main>
    </div>
  );
}

function PassDetailScreen({
  pass,
  siblingPasses,
  audience = "seller",
  startWithVerification = false,
  onBack,
  onHome,
  onResell,
  onFriendTransfer,
}: {
  pass: WalletPass;
  siblingPasses: WalletPass[];
  audience?: "seller" | "buyer";
  startWithVerification?: boolean;
  onBack: () => void;
  onHome: () => void;
  onResell: () => void;
  onFriendTransfer: (pass: WalletPass, friend: string) => void;
}) {
  const [verification, setVerification] = useState<"closed" | "checking" | "verified">(
    startWithVerification ? "checking" : "closed",
  );
  const [friendOpen, setFriendOpen] = useState(false);
  const proxyId = `GP-PRX-${shortHash(pass.barcodeId).slice(0, 6).toUpperCase()}`;
  const faceHash = shortHash(`${pass.id}-face`);

  useEffect(() => {
    if (verification !== "checking") return;
    const timer = window.setTimeout(() => setVerification("verified"), 1200);
    return () => window.clearTimeout(timer);
  }, [verification]);

  return (
    <div className="screen pass-screen">
      <FlowHeader title="Face-bound pass" onBack={onBack} onHome={onHome} />
      <main className="pass-main">
        <div className="pass-title">
          <span className="verified-pass">
            <ShieldIcon /> Face-bound · registered via {pass.source}
          </span>
          <h1>{pass.title}</h1>
          <p>
            {pass.date} · {pass.venue}
          </p>
        </div>

        <section className="qr-pass">
          <div className="qr-seat">
            <span>
              {pass.section}
              <small>SECTION</small>
            </span>
            <span>
              {pass.row}
              <small>ROW</small>
            </span>
            <span>
              {pass.seat}
              <small>SEAT</small>
            </span>
          </div>
          {pass.live && pass.qrToken ? (
            <LivePassQr ticketId={pass.id} token={pass.qrToken} revoked={pass.revokedQr} />
          ) : (
            <div className="qr-wrap">
              <BarcodeQr seed={qrSeed(pass.barcodeId)} />
              <i />
            </div>
          )}
          <span className="qr-flag">
            <FaceScanIcon /> VENUE FLAG · FACE-CHECK REQUIRED
          </span>
          <div className="qr-refresh">
            <span className="refresh-dot" />
            <span>
              <strong>External QR · unchanged</strong>
              Barcode {pass.barcodeId} is flagged on the {pass.venue} gate list
            </span>
          </div>
          <div className="screenshot-warning">
            <LockIcon />
            <span>
              <strong>A copied QR won’t get in</strong>
              Standard lanes redirect this barcode to the GatePass face kiosk. Only Face_Hash{" "}
              {faceHash.slice(0, 4)}… can enter.
            </span>
          </div>
        </section>

        <div className="mt-2.5 flex flex-wrap justify-center gap-1.5">
          <CaseBadge ticketCase={pass.ticketCase} />
          <BackupPolicyBadge enabled={pass.backupFaceEntry} />
        </div>

        <TrustSyncLine />

        <div className="pass-actions pass-actions-primary">
          <button className="verify-cta" onClick={() => setVerification("checking")}>
            <ShieldIcon /> Verify
          </button>
          {audience === "seller" && (
            <button className="primary-cta" onClick={onResell}>
              Resell · HK$0 seller fee <ArrowIcon />
            </button>
          )}
        </div>
        {audience === "seller" && (
        <div className="pass-actions pass-actions-secondary">
          <button className="secondary-cta" onClick={() => setFriendOpen(true)}>
            Transfer to friend
          </button>
        </div>
        )}
        <p className="pass-security-note">
          The venue’s local gate list plus your consented face check — not a screenshot — decides
          entry.
        </p>
      </main>
      {verification !== "closed" && (
        <div
          className="sheet-backdrop"
          role="presentation"
          onClick={() => verification === "verified" && setVerification("closed")}
        >
          <section
            className="verify-sheet"
            role="dialog"
            aria-modal="true"
            aria-labelledby="verify-title"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="sheet-handle" />
            <div className={`verify-badge ${verification}`}>
              <ShieldIcon />
            </div>
            <p className="eyebrow">Proxy record check</p>
            <h2 id="verify-title">
              {verification === "checking" ? "Checking this pass…" : "Face-bound & gate-ready"}
            </h2>
            <p className="verify-intro">
              {verification === "checking"
                ? "Matching barcode, ownership token and face hash on the venue gate list."
                : "This barcode is flagged to your face on the venue gate list and valid for entry."}
            </p>
            <div className="verify-list">
              {[
                ["Primary issuer", `${pass.source} (external)`],
                ["Proxy record", proxyId],
                ["Holder", `You · Face_Hash ${faceHash}`],
                ["Gate list", `${pass.venue} · face-check flag`],
                ["Seat", `${pass.section} · Row ${pass.row} · Seat ${pass.seat}`],
                ["Status", "Valid · not listed · not used"],
              ].map(([label, value]) => (
                <div key={label}>
                  <span>{label}</span>
                  <strong>{verification === "checking" ? "Checking…" : value}</strong>
                </div>
              ))}
            </div>
            <TrustSyncLine />
            {verification === "verified" && (
              <div className="verify-actions">
                <button className="secondary-cta" onClick={() => setVerification("closed")}>
                  Done
                </button>
                <button className="primary-cta" onClick={onResell}>
                  Resell · HK$0 fee <ArrowIcon />
                </button>
              </div>
            )}
          </section>
        </div>
      )}
      {friendOpen && (
        <FriendTransferModal
          passes={siblingPasses}
          onClose={() => setFriendOpen(false)}
          onComplete={(sentPass, friend) => {
            setFriendOpen(false);
            onFriendTransfer(sentPass, friend);
          }}
        />
      )}
    </div>
  );
}

type TransferMode = "resale" | "friend";

type TransferFrame = {
  label: string;
  title: string;
  copy: string;
  visual: "faceA" | "faceB" | "gate" | "escrow";
};

const transferFlows: Record<TransferMode, TransferFrame[]> = {
  resale: [
    {
      label: "01 · SELLER A",
      title: "Seller face scan",
      copy: "You confirm the handover with a live face scan. Your ownership token is released — no screenshots, no side deals.",
      visual: "faceA",
    },
    {
      label: "02 · BUYER B",
      title: "Buyer face bind",
      copy: "The buyer completes RGB Liveness Bind within 10:00. If it fails, the ticket auto-returns and the buyer is refunded.",
      visual: "faceB",
    },
    {
      label: "03 · VENUE GATE LIST",
      title: "Gate list → Face_Hash_B",
      copy: "The external QR string stays unchanged. The venue’s local gate list re-binds this barcode from Face_Hash_A to Face_Hash_B.",
      visual: "gate",
    },
    {
      label: "04 · ESCROW",
      title: "Payout 24h after show",
      copy: "Funds sit with the licensed payment partner until 24 hours after the event ends. A cancelled show auto-refunds 100%.",
      visual: "escrow",
    },
  ],
  friend: [
    {
      label: "01 · YOU",
      title: "Your face confirms",
      copy: "Friend transfers are free (HK$0) and non-commercial, but they still start with your live face scan.",
      visual: "faceA",
    },
    {
      label: "02 · FRIEND",
      title: "Mandatory friend face bind",
      copy: "Your friend must complete RGB Liveness Face Binding before anything finalises, so a friend transfer can’t become a resale loophole.",
      visual: "faceB",
    },
    {
      label: "03 · VENUE GATE LIST",
      title: "Seat re-bound to friend",
      copy: "Same barcode, new face: the venue gate list now expects your friend’s Face_Hash. One seat, one face.",
      visual: "gate",
    },
  ],
};

function TransferScreen({
  pass,
  initialMode = "resale",
  onBack,
  onHome,
  onComplete,
}: {
  pass: WalletPass;
  initialMode?: TransferMode;
  onBack: () => void;
  onHome: () => void;
  onComplete: (mode: TransferMode, recipient: string) => void;
}) {
  const [mode, setMode] = useState<TransferMode>(initialMode);
  const [step, setStep] = useState(0);
  const [scanDone, setScanDone] = useState(false);
  const frames = transferFlows[mode];
  const frame = frames[step];
  const recipient = mode === "resale" ? "K. Wong" : "Joyce L.";
  const hashA = shortHash(`${pass.id}-face`).slice(0, 6);
  const hashB = shortHash(`${pass.id}-${recipient}`).slice(0, 6);
  const isLast = step === frames.length - 1;

  // Each step replays its scan or gate-list animation.
  useEffect(() => {
    setScanDone(false);
    const timer = window.setTimeout(() => setScanDone(true), 1300);
    return () => window.clearTimeout(timer);
  }, [step, mode]);

  return (
    <div className="screen transfer-screen">
      <FlowHeader
        title={mode === "resale" ? "Resale transfer" : "Friend transfer"}
        onBack={onBack}
        onHome={onHome}
      />
      <main className="transfer-main">
        <div className="transfer-mode" role="tablist" aria-label="Transfer type">
          {(["resale", "friend"] as TransferMode[]).map((value) => (
            <button
              key={value}
              role="tab"
              aria-selected={mode === value}
              className={mode === value ? "active" : ""}
              onClick={() => {
                setMode(value);
                setStep(0);
              }}
            >
              {value === "resale" ? "Resale Transfer" : "Friend Transfer"}
              <small>{value === "resale" ? "A + B face scans" : "Mandatory friend bind"}</small>
            </button>
          ))}
        </div>

        <p className="eyebrow">
          {mode === "resale" ? "Dual face-scan handover" : "Face-verified gift · HK$0"}
        </p>
        <h1>
          One seat.
          <br />
          One live face.
        </h1>

        <div
          className="transfer-progress"
          style={{ gridTemplateColumns: `repeat(${frames.length}, 1fr)` }}
          aria-label={`Transfer step ${step + 1} of ${frames.length}`}
        >
          {frames.map((item, index) => (
            <button
              className={index <= step ? "active" : ""}
              onClick={() => setStep(index)}
              aria-label={`Go to ${item.title}`}
              key={item.label}
            />
          ))}
        </div>

        <section className="transfer-frame">
          <span>{frame.label}</span>
          {frame.visual === "gate" ? (
            <div className="transfer-gate-visual">
              <small>VENUE LOCAL GATE LIST · {pass.venue.toUpperCase()}</small>
              <div className="gate-row">
                <span>BARCODE</span>
                <strong>{pass.barcodeId}</strong>
                <em>UNCHANGED</em>
              </div>
              <div className="gate-row">
                <span>{mode === "resale" ? "FACE_HASH_A" : "YOUR HASH"}</span>
                <strong className={scanDone ? "is-struck" : ""}>{hashA}</strong>
                <em className={scanDone ? "is-off" : ""}>{scanDone ? "REVOKED" : "ACTIVE"}</em>
              </div>
              <div className="gate-row">
                <span>{mode === "resale" ? "FACE_HASH_B" : "FRIEND HASH"}</span>
                <strong className={scanDone ? "is-new" : "is-pending"}>
                  {scanDone ? hashB : "······"}
                </strong>
                <em className={scanDone ? "" : "is-off"}>{scanDone ? "ACTIVE" : "PENDING"}</em>
              </div>
              {mode === "resale" && (
                <p className="gate-audit">Optional internal NFT audit trail · A → B logged</p>
              )}
            </div>
          ) : frame.visual === "escrow" ? (
            <div className="transfer-visual transfer-visual-3">
              <LockIcon />
              <span className="pending-dots">
                <i />
                <i />
                <i />
              </span>
            </div>
          ) : (
            <div className="transfer-visual">
              <FaceRing
                state={scanDone ? "done" : "scanning"}
                size={138}
                label={frame.visual === "faceA" ? "Sender face scan" : "Recipient face bind"}
              />
              <span className="buyer-avatar">
                {frame.visual === "faceA" ? "A" : mode === "resale" ? "B" : "JL"}
              </span>
            </div>
          )}
          <h2>{frame.title}</h2>
          <p>{frame.copy}</p>
          {frame.visual === "faceA" && (
            <span className="buyer-bind-status">
              {scanDone ? "Live face confirmed · ownership token released" : "Scanning your face…"}
            </span>
          )}
          {frame.visual === "faceB" && (
            <span className="buyer-bind-status">
              {scanDone
                ? `${recipient} passed liveness · 1 Face = 1 Identity confirmed`
                : `${recipient} must complete Liveness Bind within 10:00 (auto-returns on fail)`}
            </span>
          )}
        </section>

        <div className="transfer-summary">
          <span>
            PASS
            <strong>
              {pass.section} · {pass.row} · {pass.seat}
            </strong>
          </span>
          <span>
            RECIPIENT<strong>{recipient}</strong>
          </span>
        </div>
        <TrustSyncLine
          label={
            mode === "resale"
              ? `Seller fee HK$${SELLER_FEE} · Buyer handling HK$${BUYER_HANDLING_FEE} · 24h escrow`
              : "HK$0 · non-commercial · face-verified"
          }
        />

        <button
          className="wide-primary"
          onClick={() => {
            if (!isLast) setStep(step + 1);
            else onComplete(mode, recipient);
          }}
        >
          {isLast
            ? mode === "resale"
              ? "Complete transfer · back to Wallet"
              : "Finish friend transfer"
            : "Continue secure transfer"}{" "}
          <ArrowIcon />
        </button>
      </main>
    </div>
  );
}

function GateSuccessScreen({
  pass,
  viewer = "holder",
  onWallet,
  onHome,
}: {
  pass: WalletPass;
  viewer?: "holder" | "sender";
  onWallet: () => void;
  onHome: () => void;
}) {
  const [backupOn, setBackupOn] = useState(false);
  const [perkCollected, setPerkCollected] = useState(false);
  const isSender = viewer === "sender";
  const dateNum = pass.date.slice(0, 2);
  const dateMonth = pass.date.slice(3, 6);
  const faceHash = shortHash(`${pass.id}-${isSender ? (pass.recipient ?? "recipient") : "face"}`);

  return (
    <div className="screen gate-screen">
      <FlowHeader title="Venue kiosk" onBack={onWallet} onHome={onHome} />
      <main className="gate-main">
        <div className="gate-check">
          <FaceScanIcon />
        </div>
        <p className="eyebrow">{pass.venue} · Gate A · Face Kiosk 04 · 7:42 PM</p>
        <h1>{isSender ? "Recipient entered." : "Entry verified."}</h1>
        <p className="gate-copy">
          {isSender
            ? `${pass.recipient ?? "Your recipient"} passed the consented face check at the venue kiosk. Your old Face_Hash no longer opens this seat.`
            : "Your consented venue-kiosk face check matched the encrypted template hash bound to this seat. No HKID checked, no image stored."}
        </p>
        <TrustSyncLine />

        <section className="gate-panel">
          <div className="gate-panel-head">
            <span>VENUE BARCODE FLAGGING</span>
            <em>ACTIVE</em>
          </div>
          <div className="gate-kv">
            <span>Barcode (external, unchanged)</span>
            <strong>{pass.barcodeId}</strong>
          </div>
          <div className="gate-kv">
            <span>Gate flag</span>
            <strong>Face-Check Required</strong>
          </div>
          <div className="gate-kv">
            <span>Face_Hash</span>
            <strong>{faceHash} · matched</strong>
          </div>
          <p className="gate-alert">
            <AlertIcon /> 19:31:07 · Copied QR scanned at Lane 3 → blocked, redirected to the face
            kiosk
          </p>
        </section>

        {isSender ? (
          <section className="gate-panel">
            <div className="gate-panel-head">
              <span>ESCROW · LICENSED PAYMENT PARTNER</span>
              <em className="is-muted">HELD</em>
            </div>
            <strong className="gate-panel-title">Payout releases 24h after the show ends</strong>
            <small className="gate-panel-sub">
              Released whether or not the buyer attends. A cancelled show refunds the buyer 100%; a
              timestamped kiosk rejection freezes payout and refunds the buyer.
            </small>
          </section>
        ) : (
          <>
            <section className={`gate-panel${backupOn ? " is-backup" : ""}`}>
              <div className="flex items-start justify-between gap-3">
                <span>
                  <small className="gate-panel-kicker">LOST PHYSICAL TICKET?</small>
                  <strong className="gate-panel-title">Backup Face Entry</strong>
                  <small className="gate-panel-sub">
                    One-Seat-One-Entry Lock · for Case 2 &amp; 3 physical tickets
                  </small>
                </span>
                <button
                  type="button"
                  role="switch"
                  aria-checked={backupOn}
                  aria-label="Lost Physical Ticket? Backup Face Entry"
                  disabled={!pass.backupFaceEntry}
                  className={`gate-toggle${backupOn ? " is-on" : ""}`}
                  onClick={() => setBackupOn((current) => !current)}
                >
                  <i />
                </button>
              </div>
              <div className="mt-2">
                <BackupPolicyBadge enabled={pass.backupFaceEntry} />
              </div>
              {!pass.backupFaceEntry ? (
                <p className="gate-note">
                  This concert’s venue policy requires the physical stub, so backup face entry can’t
                  be activated.
                </p>
              ) : !backupOn ? (
                <p className="gate-note">
                  Lost your stub? Activate backup to enter by face — the paper barcode is voided at
                  the gate the same moment.
                </p>
              ) : (
                <ol className="gate-log">
                  <li className="ok">
                    <CheckIcon /> Backup activated · face-bound holder confirmed
                  </li>
                  <li className="void">
                    <LockIcon /> Paper barcode {pass.barcodeId} VOIDED on the venue gate list
                  </li>
                  <li className="void">
                    <AlertIcon /> 19:44:12 · Lost paper stub scanned at Lane 2 → REJECTED,
                    timestamped
                  </li>
                  <li className="ok">
                    <FaceScanIcon /> Entry via Face Kiosk 04 only · one seat, one entry
                  </li>
                </ol>
              )}
            </section>

            <section className="gate-panel">
              <div className="gate-panel-head">
                <span>VENUE PERK · SAME FACE CHECK</span>
                <em className={perkCollected ? "" : "is-muted"}>
                  {perkCollected ? "COLLECTED" : "READY"}
                </em>
              </div>
              <div className="flex items-center justify-between gap-3">
                <span>
                  <strong className="gate-panel-title">Fan Club tote &amp; poster</strong>
                  <small className="gate-panel-sub">
                    {perkCollected
                      ? "Collected 19:46 · verified by your face, no voucher needed"
                      : "Perk Desk B · official Lv3 Core Fan souvenir"}
                  </small>
                </span>
                <button
                  className="gate-perk-btn"
                  disabled={perkCollected}
                  onClick={() => setPerkCollected(true)}
                >
                  {perkCollected ? "Verified" : "Verify pickup"}
                </button>
              </div>
            </section>

            <section className="poap-card">
              <div className="poap-art">
                <span>{dateNum}</span>
                <small>
                  {dateMonth}
                  <br />
                  HK
                </small>
                <i />
              </div>
              <div>
                <span>SOFT POAP SOUVENIR</span>
                <h2>
                  {pass.title}
                  <br />I was there.
                </h2>
                <p>Attendance keepsake · Not transferable</p>
              </div>
            </section>

            <div className="souvenir-note">
              <span>
                <strong>A memory, not an asset</strong>No trading, gas, wallet-connect, or seed
                phrase required.
              </span>
            </div>
          </>
        )}

        <button className="wide-primary" onClick={onWallet}>
          Back to Wallet <ArrowIcon />
        </button>
      </main>
    </div>
  );
}

type Case2Phase = "early" | "pickup" | "closed";

const case2Phases: Array<{ id: Case2Phase; label: string; position: number; status: string }> = [
  {
    id: "early",
    label: "T-5 DAYS",
    position: 22,
    status:
      "Digital transfer open — works like Case 1. After the handover, Seller A is completely out of the loop.",
  },
  {
    id: "pickup",
    label: "T-48H",
    position: 62,
    status:
      "Digital transfer closed at T-72h. Only the current face-bound holder (Buyer B) collects the stub, with certification + face check.",
  },
  {
    id: "closed",
    label: "T-12H",
    position: 88,
    status:
      "Pickup window closed at T-24h. Enter with the collected stub — or Backup Face Entry where the concert enables it.",
  },
];

function Case2Timeline({
  phase,
  onPhase,
}: {
  phase: Case2Phase;
  onPhase: (phase: Case2Phase) => void;
}) {
  const current = case2Phases.find((item) => item.id === phase) ?? case2Phases[0];
  return (
    <div className="case2-timeline">
      <div className="case2-track" aria-hidden="true">
        <span className="case2-zone case2-zone--digital" />
        <span className="case2-zone case2-zone--pickup" />
        <span className="case2-zone case2-zone--entry" />
        <i className="case2-marker" style={{ left: "50%" }}>
          <small>T-72H</small>
        </i>
        <i className="case2-marker" style={{ left: "75%" }}>
          <small>T-24H</small>
        </i>
        <i className="case2-marker" style={{ left: "100%" }}>
          <small>SHOW</small>
        </i>
        <b className="case2-now" style={{ left: `${current.position}%` }} />
      </div>
      <div className="case2-legend">
        <span>
          <i className="bg-[#4df5bf]" />
          Digital transfer
        </span>
        <span>
          <i className="bg-[#8fc2ff]" />B collects stub
        </span>
        <span>
          <i className="bg-[#ffb3c7]" />
          Entry only
        </span>
      </div>
      <div
        className="mt-2.5 grid grid-cols-3 gap-1"
        role="group"
        aria-label="Demo time before the show"
      >
        {case2Phases.map((item) => (
          <button
            key={item.id}
            type="button"
            aria-pressed={phase === item.id}
            onClick={() => onPhase(item.id)}
            className={`rounded-[3px] border py-1.5 font-['Space_Grotesk'] text-[7px] font-bold tracking-[0.06em] transition-colors ${
              phase === item.id
                ? "border-[#07182e] bg-[#07182e] text-[#4df5bf]"
                : "border-[#d5dfdd] bg-white text-[#5f716d]"
            }`}
          >
            NOW · {item.label}
          </button>
        ))}
      </div>
      <p className="case2-status" aria-live="polite">
        {current.status}
      </p>
    </div>
  );
}

function SellTicketScreen({
  pass,
  fanClubLevel,
  liveMode = false,
  cutoffBlocked = false,
  cutoffMessage,
  listingBusy = false,
  listingError = "",
  onBack,
  onHome,
  onNotice,
  onListed,
  onStartTransfer,
  onStartHandover,
}: {
  pass: WalletPass;
  fanClubLevel: number;
  liveMode?: boolean;
  cutoffBlocked?: boolean;
  cutoffMessage?: string;
  listingBusy?: boolean;
  listingError?: string;
  onBack: () => void;
  onHome: () => void;
  onNotice: (message: string) => void;
  onListed: (price: number, ticketCase: TicketCase) => void | Promise<void>;
  onStartTransfer: () => void;
  onStartHandover: (price: number) => void;
}) {
  const faceValue = pass.faceValue;
  const [ticketCase, setTicketCase] = useState<TicketCase>(pass.ticketCase);
  const [case2Phase, setCase2Phase] = useState<Case2Phase>("early");
  const [locked, setLocked] = useState(false);
  const [price, setPrice] = useState(faceValue);
  const [verifiedSeller, setVerifiedSeller] = useState(fanClubLevel >= 2);
  const [listed, setListed] = useState(false);
  const rawDeposit = Math.round(price * 0.1);
  const deposit = sellerDepositFor(price);
  const caseInfo = ticketCaseInfo[ticketCase];
  const lockCode = `HX-${shortHash(pass.barcodeId).slice(0, 4).toUpperCase()}`;
  // Case 2 resale is digital-only, so it must complete before the T-72h cutoff.
  const caseBlocked = ticketCase === 2 && (liveMode ? cutoffBlocked : case2Phase !== "early");
  const canList = locked && !caseBlocked && !listingBusy;
  const minPrice = Math.max(100, Math.round((faceValue * 0.5) / 20) * 20);

  if (listed) {
    return (
      <div className="screen resale-screen">
        <FlowHeader title="My ticket" onBack={onBack} onHome={onHome} />
        <main className="success-main">
          <div className="success-mark">
            <ShieldIcon />
          </div>
          <p className="eyebrow">Verified resale listing</p>
          <h1>Buyer matched — ready for handover.</h1>
          <p>
            {pass.section} · Row {pass.row} · Seat {pass.seat} · {caseInfo.label}
          </p>
          <div className="success-price">
            <span>LISTED AT</span>
            <strong>HK${price}</strong>
            <small className="mt-2 block text-[8px] text-[#687875]">
              Buyer pays HK${price + BUYER_HANDLING_FEE} · you receive HK${price - SELLER_FEE}
            </small>
          </div>
          <div className="buyer-match text-left">
            <span>BUYER MATCHED · RESALE PRIORITY QUEUE</span>
            <strong>K. Wong · Lv4 Verified Guardian</strong>
            <small className="mt-1 block text-[8px] text-[#3f7063]">
              Matched before 2 earlier Lv3 requests — Lv4 goes first, same level FCFS.
            </small>
          </div>
          <div className="escrow-callout text-left">
            <LockIcon />
            <span>
              <strong>Payout 24h after the show ends</strong>
              Held by a licensed payment partner.{" "}
              {verifiedSeller
                ? "Seller deposit waived (Verified Fan Club Lv2+)."
                : `HK$${deposit} card pre-auth releases at the same time.`}
            </span>
          </div>
          {ticketCase === 3 ? (
            <button className="wide-primary" onClick={() => onStartHandover(price)}>
              Start 15-min meetup · Queue {lockCode} + Face <ArrowIcon />
            </button>
          ) : (
            <button className="wide-primary" onClick={onStartTransfer}>
              Start dual face-scan transfer <ArrowIcon />
            </button>
          )}
        </main>
      </div>
    );
  }

  return (
    <div className="screen resale-screen">
      <FlowHeader title="My ticket" onBack={onBack} onHome={onHome} />
      <main className="sell-main">
        <p className="eyebrow">Sell through verified resale</p>
        <h1>List your ticket safely.</h1>
        <p className="sell-intro">
          Pick your ticket case, lock the barcode, then set your price. Seller fee is HK$
          {SELLER_FEE} — buyers pay a flat HK${BUYER_HANDLING_FEE} handling fee.
        </p>

        <section className={`owned-ticket ${locked ? "is-locked" : ""}`}>
          <div className="owned-event">
            <div>
              <span>{pass.date.slice(0, 2)}</span>
              <small>
                {pass.date.slice(3, 6)}
                <br />
                LIVE
              </small>
            </div>
            <span>
              <strong>{pass.title}</strong>
              {pass.date} · {pass.venue}
            </span>
          </div>
          <div className="owned-seat">
            <span>
              {pass.section}
              <small>SECTION</small>
            </span>
            <span>
              {pass.row}
              <small>ROW</small>
            </span>
            <span>
              {pass.seat}
              <small>SEAT</small>
            </span>
          </div>
          <div className="ticket-lock-state">
            <LockIcon />
            <span>
              <strong>{locked ? "Barcode locked for resale" : "Ticket is face-bound"}</strong>
              {locked ? "Venue gate flag: listed · entry paused" : "Gate-ready on the venue list"}
            </span>
          </div>
        </section>
        <div className="mt-2 flex items-center justify-between gap-2">
          <span className="font-['Space_Grotesk'] text-[6.5px] font-bold tracking-[0.1em] text-[#6b7b78]">
            LOST-TICKET FACE BACKUP
          </span>
          <BackupPolicyBadge enabled={pass.backupFaceEntry} />
        </div>

        <section className="case-select">
          <div className="flex items-center justify-between gap-2">
            <span className="case-select-title">TICKET CASE</span>
            <span className="text-[7px] font-bold text-[#2f7965]">
              Registered as {ticketCaseInfo[pass.ticketCase].label}
            </span>
          </div>
          <div className="mt-2 grid grid-cols-3 gap-1.5" role="radiogroup" aria-label="Ticket case">
            {([1, 2, 3] as TicketCase[]).map((value) => {
              const info = ticketCaseInfo[value];
              const active = ticketCase === value;
              return (
                <button
                  key={value}
                  type="button"
                  role="radio"
                  aria-checked={active}
                  className={`case-option${active ? " is-active" : ""}`}
                  onClick={() => !liveMode && setTicketCase(value)}
                >
                  <small>{info.label}</small>
                  <strong>{info.title}</strong>
                  <em>{info.hint}</em>
                </button>
              );
            })}
          </div>
          <p className="case-rule">{caseInfo.rule}</p>
          {ticketCase === 2 && !liveMode && (
            <Case2Timeline phase={case2Phase} onPhase={setCase2Phase} />
          )}
          {ticketCase === 2 && liveMode && (
            <p className="case-rule">
              {cutoffBlocked
                ? cutoffMessage ??
                  "Uncollected physical tickets cannot be listed inside 72 hours before the event."
                : cutoffMessage ??
                  "A new resale of an uncollected physical ticket is blocked inside 72 hours before the event."}
            </p>
          )}
          {ticketCase === 3 && (
            <ol className="case3-steps">
              {[
                "Buyer requests your listing",
                `Ticket locked · Queue ${lockCode} + Face`,
                "Meetup · both face scans within 15:00",
              ].map((label, index) => (
                <li key={label}>
                  <span>{index + 1}</span>
                  {label}
                </li>
              ))}
            </ol>
          )}
        </section>

        <button
          className={`lock-action ${locked ? "locked" : ""}`}
          onClick={() => {
            setLocked(!locked);
            onNotice(
              locked
                ? "Barcode unlocked · gate flag restored"
                : "Barcode locked · gate flag paused",
            );
          }}
        >
          <LockIcon /> {locked ? "Unlock barcode" : "Lock barcode to continue"}
        </button>

        <section className={`price-control ${locked ? "" : "disabled"}`}>
          <div className="price-control-heading">
            <span>
              LISTING PRICE
              <small>Original face value HK${faceValue} is shown to buyers</small>
            </span>
            <strong>HK${price}</strong>
          </div>
          <input
            className="mt-3 w-full accent-[#2f7965]"
            type="range"
            min={minPrice}
            max={faceValue}
            step="20"
            value={price}
            disabled={!locked}
            onChange={(event) => setPrice(Number(event.target.value))}
            aria-label="Listing price"
          />
          <div className="mt-3 space-y-1.5 border-t border-dashed border-[#d4dfdd] pt-3 text-[9px] text-[#667573]">
            <div className="flex justify-between">
              <span>Your listing price</span>
              <strong className="text-[#07182e]">HK${price}</strong>
            </div>
            <div className="flex justify-between">
              <span>Seller fee</span>
              <strong className="text-[#1f7a60]">HK${SELLER_FEE}</strong>
            </div>
            <div className="flex justify-between">
              <span>Buyer handling fee (paid by buyer)</span>
              <strong className="text-[#07182e]">+ HK${BUYER_HANDLING_FEE}</strong>
            </div>
            <div className="flex justify-between">
              <span>Buyer pays into escrow</span>
              <strong className="text-[#07182e]">HK${price + BUYER_HANDLING_FEE}</strong>
            </div>
            <div className="flex justify-between border-t border-[#e1e8e6] pt-2 text-[11px] font-bold text-[#07182e]">
              <span>You receive · 24h after the show</span>
              <strong className="font-['Space_Grotesk']">HK${price - SELLER_FEE}</strong>
            </div>
          </div>
        </section>

        <section className="deposit-panel">
          <div className="flex items-start justify-between gap-2">
            <span>
              <span className="case-select-title">UNVERIFIED SELLER PRE-AUTH DEPOSIT</span>
              <small className="mt-1 block text-[7.5px] text-[#74817f]">
                10% refundable card hold · min HK$100 / max HK$200
              </small>
            </span>
            <strong
              className={`font-['Space_Grotesk'] text-[20px] leading-none ${
                verifiedSeller ? "text-[#1f7a60]" : "text-[#07182e]"
              }`}
            >
              HK${verifiedSeller ? 0 : deposit}
            </strong>
          </div>
          <div
            className="mt-2.5 grid grid-cols-2 rounded-full border border-[#d5dfdd] bg-[#f6f9f8] p-0.5"
            role="radiogroup"
            aria-label="Demo seller verification status"
          >
            {[
              [false, "Unverified seller"],
              [true, "Verified Fan Club Lv2+"],
            ].map(([value, label]) => (
              <button
                key={String(value)}
                type="button"
                role="radio"
                aria-checked={verifiedSeller === value}
                onClick={() => setVerifiedSeller(value as boolean)}
                className={`rounded-full py-1.5 text-[8px] font-bold transition-colors ${
                  verifiedSeller === value ? "bg-[#07182e] text-white" : "text-[#5f716d]"
                }`}
              >
                {label as string}
              </button>
            ))}
          </div>
          {verifiedSeller ? (
            <p className="deposit-waived">
              <ShieldIcon /> Waived (HK$0) — Verified Fan Club Lv2+
            </p>
          ) : (
            <p className="mt-2.5 text-[8px] leading-[1.45] text-[#536963]">
              10% of HK${price} = HK${rawDeposit}
              {rawDeposit < 100
                ? " → raised to the HK$100 minimum"
                : rawDeposit > 200
                  ? " → limited to the HK$200 maximum"
                  : ""}
              . <strong className="text-[#07182e]">HK${deposit} is held on your card</strong>, not
              charged.
            </p>
          )}
          <p className="mt-1.5 text-[7px] text-[#74817f]">
            Auto-released 24h after the event · forfeited only if fraud is confirmed.
          </p>
        </section>

        <div className="face-rule">
          <FaceScanIcon />
          <span>
            <strong>Face-bound handover enforced</strong>The buyer enters only after their own face
            bind — your old Face_Hash stops opening this seat.
          </span>
        </div>

        {listingError && (
          <p className="mt-2 rounded-[3px] border border-[#e8b4ae] bg-[#fff4f2] px-3 py-2 text-[8px] text-[#8a2b2b]">
            {listingError}
          </p>
        )}
        <button
          className="wide-primary"
          disabled={!canList}
          onClick={() => {
            if (!liveMode) setListed(true);
            void onListed(price, ticketCase);
          }}
        >
          {caseBlocked ? (
            "Blocked inside 72 hours before the event"
          ) : listingBusy ? (
            "Listing…"
          ) : (
            <>
              Confirm listing · HK$0 seller fee <ArrowIcon />
            </>
          )}
        </button>
      </main>
    </div>
  );
}

function ActiveListingScreen({
  pass,
  onBack,
  onHome,
}: {
  pass: WalletPass;
  onBack: () => void;
  onHome: () => void;
}) {
  const handover =
    pass.ticketCase === 3
      ? "15-min meetup"
      : pass.ticketCase === 2
        ? "Digital until T-72h"
        : "Dual face scan";
  return (
    <div className="screen listing-status-screen">
      <FlowHeader title="Verified resale" onBack={onBack} onHome={onHome} />
      <main className="listing-status-main">
        <p className="eyebrow">Read-only listing status</p>
        <h1>Active Listing — Barcode Locked</h1>
        <p className="listing-status-intro">
          This seat is live on verified resale. Its venue gate flag reads “Listed · entry paused”
          until the listing completes or is cancelled.
        </p>

        <section className="active-listing-card">
          <div className="active-listing-art">
            <img src={pass.photo} alt="" />
            <span>ACTIVE LISTING</span>
          </div>
          <div className="active-listing-copy">
            <span className="verified-pass">
              <ShieldIcon /> Face-bound · {pass.source}
            </span>
            <h2>{pass.title}</h2>
            <p>
              {pass.date} · {pass.venue}
            </p>
            <div className="active-listing-seat">
              <span>
                {pass.section}
                <small>SECTION</small>
              </span>
              <span>
                {pass.row}
                <small>ROW</small>
              </span>
              <span>
                {pass.seat}
                <small>SEAT</small>
              </span>
            </div>
          </div>
        </section>

        <div className="mt-2.5 flex flex-wrap gap-1.5">
          <CaseBadge ticketCase={pass.ticketCase} />
          <BackupPolicyBadge enabled={pass.backupFaceEntry} />
        </div>

        <div className="listing-lock-callout">
          <LockIcon />
          <span>
            <strong>Ownership token locked</strong>
            Queue open: Lv4 is matched before Lv3, same level first-come, first-served.
          </span>
        </div>

        <div className="listing-status-grid">
          <span>
            LISTED PRICE<strong>HK${pass.listPrice ?? pass.faceValue}</strong>
          </span>
          <span>
            SELLER FEE<strong>HK${SELLER_FEE}</strong>
          </span>
          <span>
            HANDOVER<strong>{handover}</strong>
          </span>
          <span>
            PAYOUT<strong>24h after show</strong>
          </span>
        </div>

        <p className="listing-readonly-note">
          Listing details are read-only from this wallet view.
        </p>
        <button className="wide-primary" onClick={onBack}>
          Back to Wallet <ArrowIcon />
        </button>
      </main>
    </div>
  );
}

type ScanState = "idle" | "scanning" | "done";

type DraftTicket = {
  id: string;
  section: string;
  row: string;
  seat: string;
  barcodeId: string;
  method: "scan" | "upload";
};

const sourcePlatforms = ["Cityline", "URBTIX", "Trip.com", "Other"];

function barcodePrefix(source: string) {
  if (source === "URBTIX") return "UBX";
  if (source === "Trip.com") return "TRP";
  if (source === "Cityline") return "CTL";
  return "EXT";
}

function StepHeading({ number, title, aside }: { number: string; title: string; aside?: string }) {
  return (
    <div className="mt-5 flex items-center justify-between border-b border-[#dfe7e5] pb-2">
      <span className="flex items-center gap-2">
        <span className="font-['Space_Grotesk'] text-[8px] font-bold text-[#2f7965]">{number}</span>
        <strong className="font-['Space_Grotesk'] text-[12px] text-[#07182e]">{title}</strong>
      </span>
      {aside && (
        <span className="font-['Space_Grotesk'] text-[7px] font-bold tracking-[0.08em] text-[#5f716d]">
          {aside}
        </span>
      )}
    </div>
  );
}

function RegisterTicketScreen({
  initialEventName,
  passes,
  onBack,
  onHome,
  onComplete,
  onOpenWallet,
}: {
  initialEventName: string;
  passes: WalletPass[];
  onBack: () => void;
  onHome: () => void;
  onComplete: (passes: WalletPass[]) => void;
  onOpenWallet: () => void;
}) {
  const [eventName, setEventName] = useState(initialEventName);
  const event = allEvents.find((item) => item.name === eventName) ?? featuredEvent;
  const [source, setSource] = useState(event.primaryPlatform);
  const [format, setFormat] = useState<TicketCase>(1);
  const [drafts, setDrafts] = useState<DraftTicket[]>([]);
  const [reading, setReading] = useState<"scan" | "upload" | null>(null);
  const [faceState, setFaceState] = useState<ScanState>("idle");
  const [consent, setConsent] = useState(false);
  const [created, setCreated] = useState<WalletPass[] | null>(null);

  const heldPasses = passes.filter(
    (pass) => pass.title === event.name && pass.status !== "Transferred",
  );
  const held = heldPasses.length;
  const slotsLeft = Math.max(0, MAX_TICKETS_PER_CONCERT - held - drafts.length);
  const canSubmit = drafts.length > 0 && faceState === "done" && consent;
  const templateHash = shortHash(`holder-${event.name}`);

  useEffect(() => {
    if (faceState !== "scanning") return;
    const timer = window.setTimeout(() => setFaceState("done"), 2200);
    return () => window.clearTimeout(timer);
  }, [faceState]);

  useEffect(() => {
    if (!reading) return;
    const method = reading;
    const timer = window.setTimeout(() => {
      setDrafts((current) => {
        if (held + current.length >= MAX_TICKETS_PER_CONCERT) return current;
        // New seats continue the row the holder already owns, like a multi-ticket order.
        const numericSeats = heldPasses
          .map((pass) => Number.parseInt(pass.seat, 10))
          .filter((seat) => !Number.isNaN(seat));
        const startSeat = numericSeats.length ? Math.max(...numericSeats) + 1 : 16;
        const seat = String(startSeat + current.length).padStart(2, "0");
        const barcodeId = `${barcodePrefix(source)}-${event.dateNumber}${event.month}-${shortHash(
          `${event.name}-${seat}`,
        )
          .slice(0, 4)
          .toUpperCase()}-${seat}`;
        return [
          ...current,
          {
            id: barcodeId,
            section: heldPasses[0]?.section ?? "Lower 14",
            row: heldPasses[0]?.row ?? "G",
            seat,
            barcodeId,
            method,
          },
        ];
      });
      setReading(null);
    }, 900);
    return () => window.clearTimeout(timer);
    // Only a new read should schedule a draft; the other values are stable while it runs.
  }, [reading]);

  function selectEvent(name: string) {
    const next = allEvents.find((item) => item.name === name) ?? featuredEvent;
    setEventName(name);
    setSource(next.primaryPlatform);
    setDrafts([]);
  }

  function submit() {
    const newPasses: WalletPass[] = drafts.map((draft) => ({
      id: `reg-${draft.barcodeId}`,
      title: event.name,
      date: `${event.date} · ${event.time}`,
      venue: event.venue,
      section: draft.section,
      row: draft.row,
      seat: draft.seat,
      note:
        format === 1
          ? "Gate-ready · face check"
          : format === 2
            ? "Physical · pickup T-72h → T-24h"
            : "Physical in hand · face-bound",
      photo: event.photo,
      faceValue: event.price,
      status: "Active",
      ticketCase: format,
      source: source === "Other" ? "External" : source,
      barcodeId: draft.barcodeId,
      backupFaceEntry: event.backupFaceEntry,
    }));
    onComplete(newPasses);
    setCreated(newPasses);
  }

  if (created) {
    return (
      <div className="screen register-screen">
        <FlowHeader title="Proxy record" onBack={onBack} onHome={onHome} />
        <main className="gate-main">
          <div className="gate-check">
            <ShieldIcon />
          </div>
          <p className="eyebrow">Proxy record created</p>
          <h1>
            {created.length} {created.length === 1 ? "ticket" : "tickets"} flagged.
          </h1>
          <p className="gate-copy">
            Each barcode on the {event.venue} local gate list now reads “Face-Check Required”. The
            external QR string is unchanged — anyone holding only a copy is redirected to the face
            kiosk.
          </p>

          <section className="gate-panel">
            <div className="gate-panel-head">
              <span>VENUE LOCAL GATE LIST · {event.venue.toUpperCase()}</span>
              <em>SYNCED</em>
            </div>
            {created.map((pass) => (
              <div className="register-flag-row" key={pass.id}>
                <span className="min-w-0">
                  <strong>{pass.barcodeId}</strong>
                  <small>
                    {pass.section} · Row {pass.row} · Seat {pass.seat} · Ownership token OT-
                    {shortHash(pass.id).slice(0, 6).toUpperCase()} · Face_Hash{" "}
                    {templateHash.slice(0, 6)}
                  </small>
                </span>
                <em>FACE-CHECK REQUIRED</em>
              </div>
            ))}
          </section>
          <div className="mt-2.5 flex flex-wrap justify-center gap-1.5">
            <CaseBadge ticketCase={format} />
            <BackupPolicyBadge enabled={event.backupFaceEntry} />
          </div>

          <button className="wide-primary" onClick={onOpenWallet}>
            Open Wallet <ArrowIcon />
          </button>
          <button
            className="bind-timeout"
            onClick={() => {
              setCreated(null);
              setDrafts([]);
              setConsent(false);
            }}
          >
            Register another ticket
          </button>
        </main>
      </div>
    );
  }

  return (
    <div className="screen register-screen">
      <FlowHeader title="Register tickets" onBack={onBack} onHome={onHome} />
      <main className="px-4 pb-8 pt-5">
        <p className="font-['Space_Grotesk'] text-[8px] font-bold tracking-[0.12em] text-[#477069]">
          REGISTER · UP TO 3 PER CONCERT
        </p>
        <h1 className="mt-1.5 font-['Space_Grotesk'] text-[29px] font-semibold leading-[1.02] tracking-[-0.045em] text-[#07182e]">
          Bring your ticket.
          <br />
          Bind your face.
        </h1>
        <p className="mt-2.5 max-w-[335px] text-[9px] leading-[1.5] text-[#637370]">
          Bought on Cityline, URBTIX or Trip.com? Scan or upload it here. We never connect to those
          platforms — your QR stays unchanged, and we flag its barcode on the venue’s local gate
          list.
        </p>

        <StepHeading number="01" title="Concert & source" />
        <div className="-mx-4 mt-2.5 flex gap-2 overflow-x-auto px-4 pb-1 [scrollbar-width:none]">
          {allEvents.map((item) => {
            const active = item.name === event.name;
            const heldHere = passes.filter(
              (pass) => pass.title === item.name && pass.status !== "Transferred",
            ).length;
            return (
              <button
                key={item.name}
                aria-pressed={active}
                onClick={() => selectEvent(item.name)}
                className={`w-[118px] shrink-0 rounded-[3px_3px_12px_3px] border p-2.5 text-left transition-colors ${
                  active
                    ? "border-[#07182e] bg-[#07182e] text-white"
                    : "border-[#d5dfdd] bg-white text-[#07182e]"
                }`}
              >
                <small
                  className={`block font-['Space_Grotesk'] text-[6.5px] font-bold tracking-[0.1em] ${
                    active ? "text-[#4df5bf]" : "text-[#2f7965]"
                  }`}
                >
                  {item.date} · {item.primaryPlatform.toUpperCase()}
                </small>
                <strong className="mt-1.5 block truncate font-['Space_Grotesk'] text-[11px] leading-tight">
                  {item.name}
                </strong>
                <small
                  className={`mt-1 block truncate text-[7px] ${active ? "text-[#a9bcc0]" : "text-[#687875]"}`}
                >
                  {heldHere} / 3 held
                </small>
              </button>
            );
          })}
        </div>

        <p className="mt-3 font-['Space_Grotesk'] text-[7px] font-bold tracking-[0.1em] text-[#477069]">
          BOUGHT ON
        </p>
        <div className="mt-1.5 flex flex-wrap gap-1.5">
          {sourcePlatforms.map((platform) => (
            <button
              key={platform}
              aria-pressed={source === platform}
              onClick={() => setSource(platform)}
              className={`rounded-full border px-2.5 py-1.5 text-[8px] font-bold transition-colors ${
                source === platform
                  ? "border-[#07182e] bg-[#07182e] text-[#4df5bf]"
                  : "border-[#d5dfdd] bg-white text-[#07182e]"
              }`}
            >
              {platform}
            </button>
          ))}
        </div>

        <p className="mt-3 font-['Space_Grotesk'] text-[7px] font-bold tracking-[0.1em] text-[#477069]">
          TICKET FORMAT
        </p>
        <div
          className="mt-1.5 grid grid-cols-3 gap-1.5"
          role="radiogroup"
          aria-label="Ticket format"
        >
          {([1, 2, 3] as TicketCase[]).map((value) => {
            const info = ticketCaseInfo[value];
            const active = format === value;
            return (
              <button
                key={value}
                role="radio"
                aria-checked={active}
                onClick={() => setFormat(value)}
                className={`case-option${active ? " is-active" : ""}`}
              >
                <small>{info.label}</small>
                <strong>{info.title}</strong>
                <em>{info.hint}</em>
              </button>
            );
          })}
        </div>

        <StepHeading
          number="02"
          title="Add tickets"
          aside={`${held + drafts.length} / ${MAX_TICKETS_PER_CONCERT} FOR THIS CONCERT`}
        />
        <div className="mt-2.5 grid gap-1.5">
          {Array.from({ length: MAX_TICKETS_PER_CONCERT }, (_, index) => {
            if (index < held) {
              const pass = heldPasses[index];
              return (
                <div className="register-slot is-held" key={`held-${pass.id}`}>
                  <span className="register-slot-index">{index + 1}</span>
                  <span className="min-w-0 flex-1">
                    <strong>
                      {pass.section} · Row {pass.row} · Seat {pass.seat}
                    </strong>
                    <small>Already held · {pass.barcodeId}</small>
                  </span>
                  <em>HELD</em>
                </div>
              );
            }
            const draft = drafts[index - held];
            if (draft) {
              return (
                <div className="register-slot is-draft" key={draft.id}>
                  <span className="register-slot-index">{index + 1}</span>
                  <span className="min-w-0 flex-1">
                    <strong>
                      {draft.section} · Row {draft.row} · Seat {draft.seat}
                    </strong>
                    <small>
                      {draft.method === "scan" ? "QR scanned" : "Ticket PDF read"} ·{" "}
                      {draft.barcodeId}
                    </small>
                  </span>
                  <button
                    onClick={() =>
                      setDrafts((current) => current.filter((item) => item.id !== draft.id))
                    }
                  >
                    Remove
                  </button>
                </div>
              );
            }
            if (index === held + drafts.length) {
              return (
                <div className="register-slot is-open" key="open">
                  <span className="register-slot-index">{index + 1}</span>
                  {reading ? (
                    <span className="register-reading">
                      <i />
                      {reading === "scan" ? "Reading external QR…" : "Reading ticket document…"}
                    </span>
                  ) : (
                    <span className="grid flex-1 grid-cols-2 gap-1.5">
                      <button onClick={() => setReading("scan")}>
                        <FaceScanIcon /> Scan external QR
                      </button>
                      <button onClick={() => setReading("upload")}>
                        <UploadIcon /> Upload PDF / photo
                      </button>
                    </span>
                  )}
                </div>
              );
            }
            return (
              <div className="register-slot is-empty" key={`empty-${index}`}>
                <span className="register-slot-index">{index + 1}</span>
                <small>Empty slot</small>
              </div>
            );
          })}
        </div>
        {slotsLeft === 0 && drafts.length === 0 && (
          <p className="mt-2 text-[8px] font-bold text-[#8a5a00]">
            You already hold 3 tickets for this concert — the maximum. Transfer one to a friend to
            free a slot.
          </p>
        )}

        <StepHeading number="03" title="RGB face bind" aside="ANTI-SPOOFING" />
        <section className="mt-2.5 grid grid-cols-[84px_1fr] items-center gap-3 rounded-[3px_3px_16px_3px] bg-[#07182e] p-3.5 text-white">
          <FaceRing state={faceState} size={80} label="RGB face bind" />
          <div>
            <strong className="block font-['Space_Grotesk'] text-[13px] leading-tight">
              {faceState === "done"
                ? "Face bound to these tickets"
                : faceState === "scanning"
                  ? "RGB liveness running…"
                  : "One face, one identity"}
            </strong>
            <p className="mt-1 text-[7.5px] leading-[1.4] text-[#a9bcc0]">
              {faceState === "done"
                ? `Encrypted template hash ${templateHash.slice(0, 6)}… · no image stored`
                : "Colour-flash liveness rejects photos, screens and replays. No HKID required."}
            </p>
            <button
              disabled={faceState !== "idle"}
              onClick={() => setFaceState("scanning")}
              className={`mt-2 rounded-full px-3 py-1.5 text-[8px] font-bold transition-colors ${
                faceState === "done"
                  ? "bg-[#4df5bf]/15 text-[#4df5bf]"
                  : faceState === "scanning"
                    ? "bg-[#173552] text-[#a9bcc0]"
                    : "bg-[#4df5bf] text-[#07182e]"
              }`}
            >
              {faceState === "done"
                ? "Bound"
                : faceState === "scanning"
                  ? "Scanning…"
                  : "Start RGB face bind"}
            </button>
          </div>
        </section>

        <label className="register-consent">
          <input
            type="checkbox"
            checked={consent}
            onChange={(eventTarget) => setConsent(eventTarget.target.checked)}
          />
          <span className="register-consent-box">{consent && <CheckIcon />}</span>
          <span>
            I consent to an on-device / venue-kiosk face check for entry. No HKID required; only an
            encrypted facial template hash is stored (PDPO-aware) and deleted after the event.
          </span>
        </label>

        <button className="wide-primary" disabled={!canSubmit} onClick={submit}>
          {drafts.length === 0 ? (
            "Add at least one ticket"
          ) : faceState !== "done" ? (
            "Complete RGB face bind"
          ) : !consent ? (
            "Confirm consent to continue"
          ) : (
            <>
              Create proxy record · flag {drafts.length}{" "}
              {drafts.length === 1 ? "barcode" : "barcodes"} <ArrowIcon />
            </>
          )}
        </button>
        <p className="mt-2 text-center text-[7px] text-[#71807d]">
          GatePass doesn’t sell primary tickets or connect to organiser systems.
        </p>
      </main>
    </div>
  );
}

function PhysicalHandoverScreen({
  pass,
  price,
  role,
  counterpart,
  onBack,
  onHome,
  onComplete,
  onExpire,
}: {
  pass: WalletPass;
  price: number;
  role: "buyer" | "seller";
  counterpart: string;
  onBack: () => void;
  onHome: () => void;
  onComplete: () => void;
  onExpire: () => void;
}) {
  const windowSeconds = 15 * 60;
  const [seconds, setSeconds] = useState(windowSeconds);
  const [sellerScan, setSellerScan] = useState<ScanState>("idle");
  const [buyerScan, setBuyerScan] = useState<ScanState>("idle");
  const [handed, setHanded] = useState(false);
  const code = `HX-${shortHash(pass.barcodeId).slice(0, 4).toUpperCase()}`;
  const bothDone = sellerScan === "done" && buyerScan === "done";
  const expired = seconds === 0 && !bothDone;
  const stopped = bothDone || seconds === 0;

  useEffect(() => {
    if (stopped) return;
    const timer = window.setInterval(() => setSeconds((current) => Math.max(0, current - 1)), 1000);
    return () => window.clearInterval(timer);
  }, [stopped]);

  useEffect(() => {
    if (sellerScan !== "scanning") return;
    const timer = window.setTimeout(() => setSellerScan("done"), 1500);
    return () => window.clearTimeout(timer);
  }, [sellerScan]);

  useEffect(() => {
    if (buyerScan !== "scanning") return;
    const timer = window.setTimeout(() => setBuyerScan("done"), 1500);
    return () => window.clearTimeout(timer);
  }, [buyerScan]);

  const minutes = Math.floor(seconds / 60);
  const remaining = String(seconds % 60).padStart(2, "0");
  const circumference = 2 * Math.PI * 52;
  const offset = circumference * (1 - seconds / windowSeconds);
  const urgent = seconds <= 120 && !bothDone;
  const parties = [
    {
      key: "A",
      label: "SELLER A",
      name: role === "seller" ? "You" : counterpart,
      state: sellerScan,
      start: () => setSellerScan("scanning"),
    },
    {
      key: "B",
      label: "BUYER B",
      name: role === "buyer" ? "You" : counterpart,
      state: buyerScan,
      start: () => setBuyerScan("scanning"),
    },
  ];

  return (
    <div className="screen handover-screen">
      <FlowHeader title="Meetup handover" onBack={onBack} onHome={onHome} />
      <main className="px-4 pb-8 pt-5">
        <p className="font-['Space_Grotesk'] text-[8px] font-bold tracking-[0.12em] text-[#477069]">
          CASE 3 · PHYSICAL — IN HAND
        </p>
        <h1 className="mt-1.5 font-['Space_Grotesk'] text-[28px] font-semibold leading-[1.02] tracking-[-0.045em] text-[#07182e]">
          Meet up. Scan both.
          <br />
          Then hand over.
        </h1>

        <section className="mt-4 rounded-[3px_3px_16px_3px] bg-[#07182e] p-3.5 text-white">
          <div className="flex items-center justify-between gap-2">
            <small className="font-['Space_Grotesk'] text-[7px] font-bold tracking-[0.1em] text-[#4df5bf]">
              TICKET RESERVED FOR BUYER B
            </small>
            <span className="rounded-full border border-[#4df5bf]/50 px-2 py-1 font-['Space_Grotesk'] text-[7px] font-bold text-[#4df5bf]">
              Queue {code} + Face
            </span>
          </div>
          <strong className="mt-2 block font-['Space_Grotesk'] text-[16px] leading-tight">
            {pass.title}
          </strong>
          <small className="mt-1 block text-[8px] text-[#a9bcc0]">
            {pass.section} · Row {pass.row} · Seat {pass.seat} · {pass.venue}
          </small>
          <div className="mt-2.5 flex items-center justify-between border-t border-[#1e3756] pt-2.5 text-[8px]">
            <span className="text-[#a9bcc0]">In escrow</span>
            <strong>
              HK${price} + HK${BUYER_HANDLING_FEE} · payout 24h after show
            </strong>
          </div>
        </section>

        <section className="mt-3 grid grid-cols-[112px_1fr] items-center gap-3 rounded-[3px_3px_16px_3px] border border-[#d5dfdd] bg-white p-3">
          <div className="relative h-[112px] w-[112px]">
            <svg className="h-full w-full -rotate-90" viewBox="0 0 120 120" aria-hidden="true">
              <circle cx="60" cy="60" r="52" fill="none" stroke="#e1e9e7" strokeWidth="8" />
              <circle
                cx="60"
                cy="60"
                r="52"
                fill="none"
                stroke={expired ? "#c73b3b" : urgent ? "#e5ac2c" : bothDone ? "#2f7965" : "#4df5bf"}
                strokeWidth="8"
                strokeLinecap="round"
                strokeDasharray={circumference}
                strokeDashoffset={offset}
                className="transition-[stroke-dashoffset] duration-1000 ease-linear"
              />
            </svg>
            <span className="absolute inset-0 grid place-items-center text-center">
              <span>
                <strong
                  className={`block font-['Space_Grotesk'] text-[24px] leading-none tracking-[-0.04em] ${
                    expired ? "text-[#c73b3b]" : "text-[#07182e]"
                  }`}
                  role="timer"
                  aria-label={`${minutes} minutes ${remaining} seconds left`}
                >
                  {minutes}:{remaining}
                </strong>
                <small className="mt-1 block font-['Space_Grotesk'] text-[6px] font-bold tracking-[0.1em] text-[#6b7b78]">
                  {bothDone ? "PROVEN" : expired ? "EXPIRED" : "LEFT"}
                </small>
              </span>
            </span>
          </div>
          <div>
            <span className="flex items-center gap-1.5 font-['Space_Grotesk'] text-[7px] font-bold tracking-[0.1em] text-[#2f7965]">
              <ClockIcon className="h-3.5 w-3.5" /> 15-MINUTE LIVE WINDOW
            </span>
            <strong className="mt-1.5 block font-['Space_Grotesk'] text-[13px] leading-tight text-[#07182e]">
              Both faces, scanned together, prove a live handover.
            </strong>
            <p className="mt-1 text-[7.5px] leading-[1.4] text-[#61716e]">
              If both scans aren’t done in time, the reservation is released and the buyer is
              refunded automatically.
            </p>
          </div>
        </section>

        <div className="mt-3 grid grid-cols-2 gap-2">
          {parties.map((party) => (
            <section
              key={party.key}
              className={`rounded-[3px_3px_14px_3px] border p-3 text-center transition-colors ${
                party.state === "done"
                  ? "border-[#9adbc6] bg-[#edfff9]"
                  : "border-[#d5dfdd] bg-white"
              }`}
            >
              <small className="block font-['Space_Grotesk'] text-[7px] font-bold tracking-[0.1em] text-[#477069]">
                {party.label}
              </small>
              <strong className="mt-1 block font-['Space_Grotesk'] text-[12px] text-[#07182e]">
                {party.name}
              </strong>
              <div className="mx-auto mt-2.5 w-max">
                <FaceRing state={party.state} size={70} label={`${party.label} face scan`} />
              </div>
              <button
                disabled={party.state !== "idle" || expired}
                onClick={party.start}
                className={`mt-2.5 w-full rounded-[3px] py-2 text-[8px] font-bold transition-colors ${
                  party.state === "done"
                    ? "bg-transparent text-[#1f7a60]"
                    : party.state === "scanning"
                      ? "bg-[#e5ecea] text-[#5f716d]"
                      : expired
                        ? "cursor-not-allowed bg-[#eef3f2] text-[#9aa8a5]"
                        : "bg-[#07182e] text-white"
                }`}
              >
                {party.state === "done"
                  ? "Live face verified"
                  : party.state === "scanning"
                    ? "Scanning…"
                    : `Scan ${party.key === "A" ? "seller" : "buyer"} face`}
              </button>
            </section>
          ))}
        </div>

        {bothDone && !handed && (
          <>
            <div className="escrow-callout">
              <ShieldIcon />
              <span>
                <strong>
                  Live handover proven · {minutes}:{remaining} to spare
                </strong>
                Both faces matched their bound templates at the same meetup.
              </span>
            </div>
            <button className="wide-primary" onClick={() => setHanded(true)}>
              Confirm stub handed to Buyer B <ArrowIcon />
            </button>
          </>
        )}

        {handed && (
          <section className="gate-panel is-backup">
            <div className="gate-panel-head">
              <span>HANDOVER COMPLETE</span>
              <em>FACE_HASH_B</em>
            </div>
            <ol className="gate-log">
              <li className="ok">
                <CheckIcon /> Physical ticket now with Buyer B
              </li>
              <li className="ok">
                <FaceScanIcon /> Venue gate list → Face_Hash_B (barcode unchanged)
              </li>
              <li className="ok">
                <LockIcon /> Escrow held until 24h after the show
              </li>
            </ol>
            <div className="mt-2.5">
              <BackupPolicyBadge enabled={pass.backupFaceEntry} />
            </div>
            <button className="wide-primary" onClick={onComplete}>
              Finish handover <ArrowIcon />
            </button>
          </section>
        )}

        {expired && (
          <section className="mt-3 rounded-[3px_3px_14px_3px] border border-[#e8b4ae] bg-[#fff4f2] p-3">
            <strong className="flex items-center gap-1.5 font-['Space_Grotesk'] text-[12px] text-[#8a2b2b]">
              <AlertIcon className="h-4 w-4" /> 15:00 window expired
            </strong>
            <p className="mt-1 text-[8px] leading-[1.45] text-[#8a5651]">
              Reservation released. The buyer is auto-refunded and a timestamped log is saved; the
              ticket stays bound to Seller A.
            </p>
            <button className="wide-primary" onClick={onExpire}>
              Release reservation <ArrowIcon />
            </button>
          </section>
        )}

        <div className="credit-principles">
          <ShieldIcon />
          <span>
            <strong>Meet somewhere public</strong>Never hand over the stub before both scans show
            verified. Consented face check · no HKID · encrypted template hash only.
          </span>
        </div>
        {!stopped && (
          <button className="bind-timeout" onClick={() => setSeconds(0)}>
            Simulate 15-minute expiry
          </button>
        )}
      </main>
    </div>
  );
}

type Screen =
  | "cover"
  | "auth"
  | "arrival"
  | "event"
  | "resale"
  | "ownedResale"
  | "resaleVerify"
  | "detail"
  | "bind"
  | "sell"
  | "listingStatus"
  | "credit"
  | "attendPoap"
  | "volunteer"
  | "benefits"
  | "wallet"
  | "pass"
  | "transfer"
  | "gate"
  | "register"
  | "handover"
  | "pay"
  | "liveHandover"
  | "liveGate"
  | "liveBind"
  | "sellerHome"
  | "buyerHome"
  | "account"
  | "transfers"
  | "gateHistory";

const PUBLIC_SCREENS: Screen[] = ["cover", "auth", "handover"];

function screensFor(role: AccountRole): Screen[] {
  if (role === "seller") {
    return [
      "sellerHome",
      "register",
      "liveBind",
      "wallet",
      "pass",
      "ownedResale",
      "resaleVerify",
      "sell",
      "listingStatus",
      "transfers",
      "liveHandover",
      "account",
      "event",
    ];
  }
  if (role === "buyer") {
    return [
      "buyerHome",
      "event",
      "resale",
      "detail",
      "pay",
      "wallet",
      "pass",
      "transfers",
      "liveHandover",
      "account",
    ];
  }
  return ["liveGate", "gateHistory", "account"];
}

function tabsFor(role: AccountRole) {
  if (role === "seller") {
    return [
      { id: "home", label: "Home" },
      { id: "register", label: "Register" },
      { id: "wallet", label: "Wallet" },
      { id: "sell", label: "Sell" },
      { id: "transfers", label: "Transfers" },
      { id: "account", label: "Account" },
    ];
  }
  if (role === "buyer") {
    return [
      { id: "home", label: "Home" },
      { id: "buy", label: "Buy" },
      { id: "wallet", label: "Wallet" },
      { id: "transfers", label: "Transfers" },
      { id: "account", label: "Account" },
    ];
  }
  return [
    { id: "gate", label: "Gate" },
    { id: "history", label: "History" },
    { id: "account", label: "Account" },
  ];
}

function tabForScreen(screen: Screen, role: AccountRole) {
  if (screen === "account") return "account";
  if (role === "seller") {
    if (screen === "register" || screen === "liveBind") return "register";
    if (screen === "wallet" || screen === "pass") return "wallet";
    if (screen === "ownedResale" || screen === "resaleVerify" || screen === "sell" || screen === "listingStatus") {
      return "sell";
    }
    if (screen === "transfers" || screen === "liveHandover") return "transfers";
    return "home";
  }
  if (role === "buyer") {
    if (screen === "resale" || screen === "detail" || screen === "pay" || screen === "event") return "buy";
    if (screen === "wallet" || screen === "pass") return "wallet";
    if (screen === "transfers" || screen === "liveHandover") return "transfers";
    return "home";
  }
  if (screen === "gateHistory") return "history";
  return "gate";
}

type LayerTarget = "register" | "resale" | "benefits" | "bind";

const productLayers: Array<{ id: string; title: string; lines: string[]; target: LayerTarget }> = [
  {
    id: "01",
    title: "Venue-Side Proxy",
    lines: ["External QR unchanged", "Barcode flagged on gate list"],
    target: "register",
  },
  {
    id: "02",
    title: "4-Layer Anti-Fraud",
    lines: ["Face bind · Gate flag", "24h escrow · Seller deposit"],
    target: "resale",
  },
  {
    id: "03",
    title: "Fan Club Priority",
    lines: ["Lv4 before Lv3", "Same level FCFS"],
    target: "benefits",
  },
  {
    id: "04",
    title: "Liveness & Backup",
    lines: ["1 Face = 1 Identity", "One-Seat-One-Entry lock"],
    target: "bind",
  },
];

function AnnotationRail({ onJump }: { onJump: (target: LayerTarget) => void }) {
  return (
    <aside className="annotation-rail" aria-label="Product comparison and feature layers">
      <div className="grey-market-frame">
        <div className="grey-market-label">GREY MARKET TODAY (NOT OUR PRODUCT)</div>
        <p>Unverified resale · duplicate QRs · no recourse</p>
        {[
          ["Standing GA", "+84%", "HK$1,250"],
          ["Lower 14 · F", "+117%", "HK$1,260"],
          ["Floor B · 12", "+168%", "HK$1,820"],
        ].map(([seat, markup, price]) => (
          <div className="grey-row" key={seat}>
            <span>
              <strong>{seat}</strong>Seller #8A72 · 1 left
            </span>
            <b>{markup}</b>
            <strong>{price}</strong>
          </div>
        ))}
        <small>Illustrative contrast only — no copied brand or interface.</small>
      </div>
      <p>PRODUCT LAYERS</p>
      {productLayers.map((layer) => (
        <button className="annotation-card" key={layer.id} onClick={() => onJump(layer.target)}>
          <span>{layer.id}</span>
          <strong>{layer.title}</strong>
          <div>
            {layer.lines.map((line) => (
              <small key={line}>{line}</small>
            ))}
          </div>
        </button>
      ))}
      <p className="annotation-note">Tap a layer to jump to its flow</p>
    </aside>
  );
}

type HandoverContext = {
  pass: WalletPass;
  price: number;
  role: "buyer" | "seller";
  counterpart: string;
  returnTo: Screen;
};

function numericId(value: string) {
  let hash = 0;
  for (let index = 0; index < value.length; index += 1) {
    hash = (hash * 31 + value.charCodeAt(index)) >>> 0;
  }
  return hash;
}

function eventFromRow(row: EventRow): EventData {
  const starts = new Date(row.starts_at);
  return {
    name: row.name,
    venue: row.venue,
    location: row.location ?? "",
    date: starts.toLocaleDateString("en-GB", { day: "2-digit", month: "short" }).toUpperCase(),
    dateNumber: String(starts.getDate()).padStart(2, "0"),
    month: starts.toLocaleDateString("en-GB", { month: "short" }).toUpperCase(),
    day: starts.toLocaleDateString("en-GB", { weekday: "short" }).toUpperCase(),
    time: starts.toLocaleTimeString("en-HK", { hour: "numeric", minute: "2-digit" }),
    price: Number(row.face_value_hkd),
    soldOut: true,
    photo: row.photo_url || photos.event,
    primaryPlatform: row.primary_platform,
    backupFaceEntry: row.backup_face_entry,
  };
}

function ticketToPass(ticket: TicketRow, extra: Partial<WalletPass> = {}): WalletPass {
  const tab: WalletStatus =
    extra.status ??
    (ticket.status === "listed" || ticket.status === "transfer_pending"
      ? "Listed"
      : ticket.status === "used" || ticket.status === "refunded"
        ? "Transferred"
        : "Active");
  const token = extra.qrToken ?? ticket.qr_token;
  return {
    id: ticket.id,
    title: ticket.event_name,
    date: formatEventWhen(ticket.event_starts_at),
    venue: ticket.venue,
    section: ticket.section,
    row: ticket.row_label,
    seat: ticket.seat,
    note: extra.note ?? statusLabel(ticket.status),
    photo: ticket.photo_url || photos.event,
    faceValue: Number(ticket.face_value_hkd),
    status: tab,
    ticketCase: ticketCaseFromType(ticket.ticket_type),
    source: ticket.source,
    barcodeId: ticket.ticket_reference,
    backupFaceEntry: false,
    live: true,
    ticketStatus: ticket.status,
    qrToken: token,
    qrPayload: qrPayload(ticket.id, token),
    eventStartsAt: ticket.event_starts_at,
    ownerId: ticket.owner_id,
    listPrice: extra.listPrice,
    listingId: extra.listingId,
    transferId: extra.transferId,
    paymentId: extra.paymentId,
    paymentStatus: extra.paymentStatus,
    revokedQr: extra.revokedQr,
    recipient: extra.recipient,
  };
}

function listingToUi(listing: ListingRow): ResaleListing | null {
  const ticket = listing.tickets as TicketRow | null;
  if (!ticket) return null;
  return {
    id: numericId(listing.id),
    listingId: listing.id,
    ticketId: ticket.id,
    section: ticket.section,
    row: ticket.row_label,
    seat: ticket.seat,
    priceRatio: 1,
    price: Number(listing.price_hkd),
    seller: listing.seller_display_name || "Seller",
    sellerLevel: 0,
    score: 0,
    ticketCase: ticketCaseFromType(ticket.ticket_type),
    badges: ["Face-bound", "HK$0 seller fee"],
    transfers: 0,
    listedAt: new Date(listing.created_at).toLocaleDateString("en-HK"),
    requests: [],
  };
}

function buyerPassFromListing(listing: ResaleListing, event: EventData): WalletPass {
  const prefix = barcodePrefix(event.primaryPlatform);
  return {
    id: `buy-${event.name}-${listing.id}`,
    title: event.name,
    date: `${event.date} · ${event.time}`,
    venue: event.venue,
    section: listing.section,
    row: listing.row,
    seat: listing.seat,
    note: listing.ticketCase === 3 ? "Physical in hand · face-bound" : "Gate-ready · face check",
    photo: event.photo,
    faceValue: event.price,
    status: "Active",
    ticketCase: listing.ticketCase,
    source: event.primaryPlatform,
    barcodeId: `${prefix}-${event.dateNumber}${event.month}-${shortHash(
      `${event.name}-${listing.id}`,
    )
      .slice(0, 4)
      .toUpperCase()}-${listing.seat}`,
    backupFaceEntry: event.backupFaceEntry,
  };
}

export default function App() {
  const [screen, setScreen] = useState<Screen>("cover");
  const [session, setSession] = useState<Session | null>(null);
  const [profile, setProfile] = useState<ProfileRow | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [liveEvents, setLiveEvents] = useState<EventRow[]>([]);
  const [liveTickets, setLiveTickets] = useState<TicketRow[]>([]);
  const [relatedTickets, setRelatedTickets] = useState<TicketRow[]>([]);
  const [liveListings, setLiveListings] = useState<ListingRow[]>([]);
  const [liveTransfers, setLiveTransfers] = useState<TransferRow[]>([]);
  const [livePayments, setLivePayments] = useState<PaymentRow[]>([]);
  const [loadError, setLoadError] = useState("");
  const [loadingLive, setLoadingLive] = useState(false);
  const [authReturn, setAuthReturn] = useState<Screen>("cover");
  const [activeEvent, setActiveEvent] = useState<EventData>(featuredEvent);
  const [selectedListing, setSelectedListing] = useState<ResaleListing>(() =>
    withListingPrice(resaleListings[0], featuredEvent),
  );
  const [selectedWalletPass, setSelectedWalletPass] = useState<WalletPass>(initialPasses[0]);
  const [selectedTicket, setSelectedTicket] = useState<TicketRow | null>(null);
  const [selectedTransfer, setSelectedTransfer] = useState<TransferRow | null>(null);
  const [gateQr, setGateQr] = useState("");
  const [walletTab, setWalletTab] = useState<WalletStatus>("Active");
  const [fanClubLevel, setFanClubLevel] = useState(3);
  const [collectedPoapTitles, setCollectedPoapTitles] = useState<string[]>([]);
  const [registeredVolunteerEventId, setRegisteredVolunteerEventId] = useState<string | null>(null);
  const [resaleFilter, setResaleFilter] = useState<string | null>(null);
  const [registerEventName, setRegisterEventName] = useState(featuredEvent.name);
  const [registerReturn, setRegisterReturn] = useState<Screen>("arrival");
  const [gateViewer, setGateViewer] = useState<"holder" | "sender">("holder");
  const [handover, setHandover] = useState<HandoverContext | null>(null);
  const [listingBusy, setListingBusy] = useState(false);
  const [listingError, setListingError] = useState("");
  const [payBusy, setPayBusy] = useState(false);
  const [payError, setPayError] = useState("");
  const [settleBusy, setSettleBusy] = useState(false);
  const [demoBusy, setDemoBusy] = useState(false);
  const [demoError, setDemoError] = useState("");
  const [gateScans, setGateScans] = useState<GateScanRow[]>([]);
  const [notice, setNotice] = useState("");
  const noticeTimer = useRef<number | undefined>(undefined);
  const userId = session?.user.id ?? "";
  const role = profile?.role;

  function showNotice(message: string) {
    window.clearTimeout(noticeTimer.current);
    setNotice(message);
    noticeTimer.current = window.setTimeout(() => setNotice(""), 2400);
  }

  async function refreshLive(uid = userId) {
    if (!uid) return;
    setLoadingLive(true);
    setLoadError("");
    try {
      const [nextProfile, events, tickets, listings, transfers, payments] = await Promise.all([
        api.loadProfile(uid),
        api.loadEvents(),
        api.loadMyTickets(uid),
        api.loadMarketplace(),
        api.loadMyTransfers(),
        api.loadMyPayments(),
      ]);
      setProfile(nextProfile);
      setLiveEvents(events);
      setLiveTickets(tickets);
      setLiveListings(listings);
      setLiveTransfers(transfers);
      setLivePayments(payments);
      if (nextProfile?.role === "gate_staff") {
        setGateScans(await api.loadGateScans());
      } else {
        setGateScans([]);
      }
      const extras = await Promise.all(transfers.map((row) => api.loadTicket(row.ticket_id)));
      setRelatedTickets(extras.filter((row): row is TicketRow => Boolean(row)));
    } catch (caught) {
      setLoadError(caught instanceof Error ? caught.message : "Could not load GatePass data");
    } finally {
      setLoadingLive(false);
    }
  }

  useEffect(() => {
    if (!supabaseConfigured) {
      setAuthReady(true);
      return;
    }
    let mounted = true;
    supabase.auth.getSession().then(({ data }) => {
      if (!mounted) return;
      setSession(data.session);
      setAuthReady(true);
    });
    const { data } = supabase.auth.onAuthStateChange((_event, next) => {
      setSession(next);
    });
    return () => {
      mounted = false;
      data.subscription.unsubscribe();
    };
  }, []);

  useEffect(() => {
    if (session?.user.id) void refreshLive(session.user.id);
    else {
      setProfile(null);
      setLiveTickets([]);
      setLiveListings([]);
      setLiveTransfers([]);
      setLivePayments([]);
      setGateScans([]);
    }
  }, [session?.user.id]);

  useEffect(() => {
    if (!authReady) return;
    if (!session) {
      if (!PUBLIC_SCREENS.includes(screen)) setScreen("cover");
      return;
    }
    if (!profile) return;
    if (!screensFor(profile.role).includes(screen)) {
      setScreen(homeFor(profile.role));
    }
  }, [authReady, session, profile, screen]);

  const signedIn = Boolean(session);
  const livePasses = (() => {
    if (!userId) return [] as WalletPass[];
    const owned = liveTickets.map((ticket) => {
      const listing = liveListings.find((row) => row.ticket_id === ticket.id);
      const transfer = liveTransfers.find((row) => row.ticket_id === ticket.id);
      const payment = livePayments.find((row) => row.ticket_id === ticket.id);
      return ticketToPass(ticket, {
        listPrice: listing ? Number(listing.price_hkd) : payment ? Number(payment.ticket_price_hkd) : undefined,
        listingId: listing?.id,
        transferId: transfer?.id,
        paymentId: payment?.id,
        paymentStatus: payment?.status,
        recipient: transfer?.buyer_display_name,
      });
    });
    const sold = liveTransfers
      .filter((row) => row.seller_id === userId && row.status === "completed")
      .map((row) => {
        const payment = livePayments.find((item) => item.transfer_id === row.id);
        const stub: TicketRow = {
          id: row.ticket_id,
          event_id: "",
          owner_id: row.buyer_id,
          ticket_reference: "revoked",
          ticket_type: "e_ticket",
          status: "owned",
          section: "",
          row_label: "",
          seat: "",
          source: "GatePass",
          face_value_hkd: payment?.ticket_price_hkd ?? 0,
          qr_token: row.revoked_seller_qr || row.seller_qr_at_start,
          qr_generation: 0,
          event_name: owned.find((pass) => pass.id === row.ticket_id)?.title || "Resold ticket",
          venue: "",
          event_starts_at: new Date().toISOString(),
          photo_url: photos.event,
          created_at: row.created_at,
        };
        const ticket =
          liveTickets.find((item) => item.id === row.ticket_id) ??
          relatedTickets.find((item) => item.id === row.ticket_id);
        if (ticket) {
          stub.event_name = ticket.event_name;
          stub.venue = ticket.venue;
          stub.section = ticket.section;
          stub.row_label = ticket.row_label;
          stub.seat = ticket.seat;
          stub.event_starts_at = ticket.event_starts_at;
          stub.photo_url = ticket.photo_url;
          stub.ticket_type = ticket.ticket_type;
          stub.ticket_reference = ticket.ticket_reference;
        }
        return ticketToPass(ticket ?? stub, {
          status: "Transferred",
          qrToken: row.revoked_seller_qr || row.seller_qr_at_start,
          revokedQr: true,
          note:
            payment?.status === "released"
              ? "Sold · previous QR revoked · payout released"
              : payment?.status === "refunded"
                ? "Sold · previous QR revoked · refunded if entry fails"
                : "Sold · previous QR revoked · payment held until 24 hours after the show",
          recipient: row.buyer_display_name,
          transferId: row.id,
          paymentId: payment?.id,
          paymentStatus: payment?.status,
        });
      });
    const pendingAsBuyer = liveTransfers
      .filter((row) => row.buyer_id === userId && row.status === "pending")
      .map((row) => {
        const listing = liveListings.find((item) => item.id === row.listing_id);
        const ticket = (listing?.tickets as TicketRow | null) ?? null;
        const payment = livePayments.find((item) => item.transfer_id === row.id);
        if (!ticket) return null;
        return ticketToPass(ticket, {
          status: "Active",
          note: "Transfer pending · complete your live face check",
          transferId: row.id,
          paymentId: payment?.id,
          paymentStatus: payment?.status,
          listPrice: listing ? Number(listing.price_hkd) : undefined,
        });
      })
      .filter((row): row is WalletPass => Boolean(row));
    const merged = [...owned.filter((pass) => !sold.some((stub) => stub.id === pass.id && pass.ownerId !== userId))];
    for (const stub of sold) {
      if (!merged.some((pass) => pass.id === stub.id && pass.status === "Transferred")) merged.push(stub);
    }
    for (const pending of pendingAsBuyer) {
      if (!merged.some((pass) => pass.id === pending.id)) merged.push(pending);
    }
    return merged;
  })();

  const passes = signedIn ? livePasses : [];
  const marketListings = liveListings
    .filter((row) => row.status === "active")
    .filter((row) => role !== "buyer" || row.seller_id !== userId)
    .map(listingToUi)
    .filter((row): row is ResaleListing => Boolean(row));
  const filteredMarket = marketListings.filter((listing) => {
    const ticket = liveListings.find((row) => row.id === listing.listingId)?.tickets as TicketRow | null;
    return !activeEvent.name || ticket?.event_name === activeEvent.name;
  });
  const visibleMarket = filteredMarket.length ? filteredMarket : marketListings;

  function heldFor(title: string) {
    return passes.filter((pass) => pass.title === title && pass.status !== "Transferred").length;
  }

  function goHome() {
    setScreen(role ? homeFor(role) : "cover");
  }

  function requireAuth(next: Screen) {
    if (!signedIn) {
      setAuthReturn(next);
      setScreen("auth");
      return false;
    }
    return true;
  }

  async function continueDemo() {
    setDemoBusy(true);
    setDemoError("");
    setProfile(null);
    try {
      await api.enterDemo("seller");
      setScreen("sellerHome");
      showNotice("Shared demo · Demo seller");
    } catch (caught) {
      setDemoError(caught instanceof Error ? caught.message : "Could not open the shared demo");
      showNotice(caught instanceof Error ? caught.message : "Could not open the shared demo");
    } finally {
      setDemoBusy(false);
    }
  }

  async function switchDemoParty(party: AccountRole) {
    if (role === party || demoBusy) return;
    setDemoBusy(true);
    setProfile(null);
    try {
      await api.enterDemo(party);
      setScreen(homeFor(party));
      showNotice(
        party === "gate_staff" ? "Demo gate staff" : party === "seller" ? "Demo seller" : "Demo buyer",
      );
    } catch (caught) {
      if (session?.user.id) void refreshLive(session.user.id);
      showNotice(caught instanceof Error ? caught.message : "Could not switch demo party");
    } finally {
      setDemoBusy(false);
    }
  }

  async function leaveDemo() {
    await api.signOut();
    setScreen("cover");
    showNotice("Left demo");
  }

  function selectRoleTab(id: string) {
    if (!role) return;
    if (id === "home") setScreen(homeFor(role));
    else if (id === "register") openRegister(featuredEvent.name, "register");
    else if (id === "wallet") {
      setWalletTab("Active");
      setScreen("wallet");
    } else if (id === "sell") {
      setResaleFilter(null);
      setScreen("ownedResale");
    } else if (id === "buy") {
      setResaleFilter(null);
      setScreen("resale");
    } else if (id === "transfers") setScreen("transfers");
    else if (id === "account") setScreen("account");
    else if (id === "gate") setScreen("liveGate");
    else if (id === "history") {
      void refreshLive();
      setScreen("gateHistory");
    }
  }

  function openRegister(eventName: string, returnTo: Screen) {
    if (!requireAuth("register")) return;
    setRegisterEventName(eventName);
    setRegisterReturn(returnTo);
    setScreen("register");
  }

  function openEvent(search: string) {
    const normalizedSearch = search.toLowerCase();
    const liveMatch = liveEvents.find((event) => event.name.toLowerCase().includes(normalizedSearch));
    if (liveMatch) {
      setActiveEvent(eventFromRow(liveMatch));
      setScreen("event");
      return;
    }
    const match = allEvents.find((event) => event.name.toLowerCase().includes(normalizedSearch));
    setActiveEvent(
      match ??
        (normalizedSearch === "live music"
          ? featuredEvent
          : { ...featuredEvent, name: search, soldOut: false }),
    );
    setScreen("event");
  }

  function startMeetupDemo() {
    const listing = withListingPrice(resaleListings[2], featuredEvent);
    setActiveEvent(featuredEvent);
    setSelectedListing(listing);
    setHandover({
      pass: buyerPassFromListing(listing, featuredEvent),
      price: listing.price,
      role: "buyer",
      counterpart: listing.seller,
      returnTo: "cover",
    });
    setScreen("handover");
  }

  function jumpToLayer(target: LayerTarget) {
    if (target === "register") openRegister(activeEvent.name, screen);
    else setScreen(target);
  }

  const selectedPayment =
    livePayments.find((row) => row.ticket_id === selectedWalletPass.id) ??
    livePayments.find((row) => row.id === selectedWalletPass.paymentId) ??
    null;
  const selectedLiveTransfer =
    selectedTransfer ??
    liveTransfers.find((row) => row.id === selectedWalletPass.transferId) ??
    liveTransfers.find((row) => row.ticket_id === selectedWalletPass.id) ??
    null;
  const selectedLiveTicket =
    selectedTicket ??
    liveTickets.find((row) => row.id === selectedWalletPass.id) ??
    relatedTickets.find((row) => row.id === selectedWalletPass.id) ??
    ((liveListings.find((row) => row.ticket_id === selectedWalletPass.id)?.tickets as TicketRow | null) ??
      null);

  const activePasses = passes.filter((pass) => pass.status === "Active");
  const attendPasses = activePasses
    .filter((pass, index, list) => list.findIndex((item) => item.title === pass.title) === index)
    .slice(0, 3);
  const siblingPasses = passes.filter(
    (pass) => pass.title === selectedWalletPass.title && pass.status === "Active",
  );
  const handoverRole: "seller" | "buyer" | "other" = !userId
    ? "other"
    : selectedLiveTransfer?.seller_id === userId
      ? "seller"
      : selectedLiveTransfer?.buyer_id === userId
        ? "buyer"
        : "other";

  if (!supabaseConfigured) {
    return (
      <div className="prototype-canvas">
        <div className="phone-shell">
          <MissingConfigScreen />
        </div>
      </div>
    );
  }

  if (!authReady) {
    return (
      <div className="prototype-canvas">
        <div className="phone-shell">
          <LoadingBlock label="Starting GatePass…" />
        </div>
      </div>
    );
  }

  return (
    <div className="prototype-canvas">
      <div className="frame-label">
        <span>GATEPASS / MOBILE</span>
        <span>390 × 844</span>
      </div>
      <div className="phone-shell">
        {signedIn && !profile ? (
          loadError ? (
            <div className="screen register-screen">
              <main className="px-4 pt-8">
                <StatusBanner tone="error">{loadError}</StatusBanner>
                <button className="wide-primary" onClick={() => void api.signOut()}>
                  Sign out
                </button>
              </main>
            </div>
          ) : (
            <LoadingBlock label={demoBusy ? "Opening shared demo…" : "Opening account…"} />
          )
        ) : (
          <>
        {screen === "cover" && (
          <CoverScreen
            onSignIn={() => {
              setAuthReturn("cover");
              setScreen("auth");
            }}
            onContinueDemo={() => {
              if (!demoBusy) void continueDemo();
            }}
            onPathC={startMeetupDemo}
            demoBusy={demoBusy}
            demoError={demoError}
          />
        )}
        {screen === "auth" && (
          <AuthScreen
            onBack={() => setScreen("cover")}
            onSignedIn={() => {
              showNotice("Signed in");
              setScreen(authReturn);
            }}
          />
        )}
        {screen === "sellerHome" && (
          <SellerHomeScreen
            displayName={profile?.display_name || "Seller"}
            onRegister={() => openRegister(featuredEvent.name, "sellerHome")}
            onWallet={() => {
              setWalletTab("Active");
              setScreen("wallet");
            }}
            onSell={() => {
              setResaleFilter(null);
              setScreen("ownedResale");
            }}
          />
        )}
        {screen === "buyerHome" && (
          <BuyerHomeScreen
            displayName={profile?.display_name || "Buyer"}
            onBuy={() => {
              setResaleFilter(null);
              setScreen("resale");
            }}
            onWallet={() => {
              setWalletTab("Active");
              setScreen("wallet");
            }}
          />
        )}
        {screen === "account" && (
          <AccountScreen
            profile={profile}
            email={session?.user.email}
            onSignOut={() => {
              if (profile?.is_demo) void leaveDemo();
              else {
                void api.signOut();
                setScreen("cover");
                showNotice("Signed out");
              }
            }}
            onHome={goHome}
          />
        )}
        {screen === "transfers" && session && (
          <TransferListScreen
            transfers={liveTransfers}
            userId={session.user.id}
            side={role === "buyer" ? "buyer" : "seller"}
            onBack={goHome}
            onHome={goHome}
            onOpen={(transfer) => {
              setSelectedTransfer(transfer);
              const ticket =
                liveTickets.find((row) => row.id === transfer.ticket_id) ??
                relatedTickets.find((row) => row.id === transfer.ticket_id) ??
                null;
              if (ticket) {
                setSelectedTicket(ticket);
                setSelectedWalletPass(ticketToPass(ticket, { transferId: transfer.id }));
              }
              setScreen("liveHandover");
            }}
          />
        )}
        {screen === "gateHistory" && (
          <GateHistoryScreen scans={gateScans} onBack={goHome} onHome={goHome} />
        )}
        {screen === "arrival" && (
          <ArrivalScreen
            fanClubLevel={fanClubLevel}
            signedIn={signedIn}
            onSearch={openEvent}
            onSignIn={() => {
              if (signedIn) setScreen("wallet");
              else {
                setAuthReturn("arrival");
                setScreen("auth");
              }
            }}
            onResale={() => {
              if (!requireAuth("ownedResale")) return;
              setResaleFilter(null);
              setScreen("ownedResale");
            }}
            onMyTicket={() => {
              if (!requireAuth("wallet")) return;
              setScreen("wallet");
            }}
            onBenefits={() => setScreen("benefits")}
            onRegister={() => openRegister(featuredEvent.name, "arrival")}
          />
        )}
        {screen === "event" && (
          <EventScreen
            event={activeEvent}
            heldCount={heldFor(activeEvent.name)}
            onBack={() => setScreen("arrival")}
            onNotice={showNotice}
            onBrowseResale={() => {
              if (!requireAuth("resale")) return;
              setScreen("resale");
            }}
            onSellResale={() => {
              if (!requireAuth("ownedResale")) return;
              setResaleFilter(activeEvent.name);
              setScreen("ownedResale");
            }}
            onRegister={() => openRegister(activeEvent.name, "event")}
            onSelectEvent={setActiveEvent}
          />
        )}
        {screen === "register" && session && (
          <LiveRegisterScreen
            userId={session.user.id}
            events={liveEvents}
            initialEventName={registerEventName}
            onBack={() => setScreen(registerReturn)}
            onHome={goHome}
            onRegistered={async (ticket) => {
              await refreshLive();
              setSelectedTicket(ticket);
              setSelectedWalletPass(ticketToPass(ticket));
              showNotice(
                ticket.status === "face_bound"
                  ? "Face-bound · this pass can be listed or used at the gate"
                  : "Registered · bind a face before the gate",
              );
              setWalletTab("Active");
              setScreen("wallet");
            }}
          />
        )}
        {screen === "ownedResale" && (
          <OwnedResaleScreen
            passes={passes.filter(
              (pass) =>
                pass.status === "Active" &&
                (pass.ticketStatus === "face_bound" || pass.ticketStatus === "owned"),
            )}
            filterName={resaleFilter}
            onBack={() => setScreen("arrival")}
            onHome={goHome}
            onSelect={(pass) => {
              setSelectedWalletPass(pass);
              setScreen("sell");
            }}
            onRegister={() => openRegister(resaleFilter ?? featuredEvent.name, "ownedResale")}
          />
        )}
        {screen === "resale" && (
          <ResaleBrowseScreen
            event={activeEvent}
            fanClubLevel={fanClubLevel}
            listings={visibleMarket}
            onBack={goHome}
            onHome={goHome}
            onSelect={(listing) => {
              setSelectedListing(listing);
              const nested = liveListings.find((row) => row.id === listing.listingId)?.tickets as
                | TicketRow
                | null;
              if (nested) setActiveEvent(eventFromRow({
                id: nested.event_id,
                name: nested.event_name,
                venue: nested.venue,
                location: null,
                starts_at: nested.event_starts_at,
                photo_url: nested.photo_url,
                primary_platform: nested.source,
                backup_face_entry: false,
                face_value_hkd: nested.face_value_hkd,
              }));
              setScreen("detail");
            }}
          />
        )}
        {screen === "detail" && (
          <ListingDetailScreen
            listing={selectedListing}
            event={activeEvent}
            fanClubLevel={fanClubLevel}
            onBack={() => setScreen("resale")}
            onHome={goHome}
            onBuy={() => {
              if (!requireAuth("pay")) return;
              if (selectedListing.ticketId && selectedListing.listingId) {
                setPayError("");
                setScreen("pay");
                return;
              }
              showNotice("This listing is demo-only and is not connected to Supabase");
            }}
            onEarnCredit={() => setScreen("credit")}
          />
        )}
        {screen === "pay" && selectedListing.listingId && (
          <LivePayScreen
            listingPrice={selectedListing.price}
            sellerName={selectedListing.seller}
            ticketType={
              selectedListing.ticketCase === 1
                ? "e_ticket"
                : selectedListing.ticketCase === 2
                  ? "physical_uncollected"
                  : "physical_in_hand"
            }
            cutoffHours={(() => {
              const nested = liveListings.find((row) => row.id === selectedListing.listingId)
                ?.tickets as TicketRow | null;
              return nested ? hoursUntil(nested.event_starts_at) : 999;
            })()}
            onBack={() => setScreen("detail")}
            onHome={goHome}
            busy={payBusy}
            error={payError}
            onPay={async () => {
              setPayBusy(true);
              setPayError("");
              try {
                const result = await api.reserveAndPay(selectedListing.listingId!);
                await refreshLive();
                setSelectedTransfer(result.transfer);
                const ticket = await api.loadTicket(result.transfer.ticket_id);
                if (ticket) setSelectedTicket(ticket);
                showNotice("Payment held until 24 hours after the show");
                setScreen("liveHandover");
              } catch (caught) {
                setPayError(caught instanceof Error ? caught.message : "Payment failed");
              } finally {
                setPayBusy(false);
              }
            }}
          />
        )}
        {screen === "liveHandover" && selectedLiveTransfer && selectedLiveTicket && session && (
          <LiveHandoverScreen
            userId={session.user.id}
            transfer={selectedLiveTransfer}
            ticket={selectedLiveTicket}
            role={handoverRole}
            onBack={() => setScreen("transfers")}
            onHome={goHome}
            onChanged={async () => {
              await refreshLive();
              const next = (await api.loadMyTransfers()).find((row) => row.id === selectedLiveTransfer.id);
              if (next) setSelectedTransfer(next);
              const ticket = await api.loadTicket(selectedLiveTransfer.ticket_id);
              if (ticket) {
                setSelectedTicket(ticket);
                setSelectedWalletPass(ticketToPass(ticket));
              }
            }}
          />
        )}
        {screen === "liveBind" && selectedLiveTicket && session && (
          <LiveFaceBindScreen
            userId={session.user.id}
            ticket={selectedLiveTicket}
            onBack={() => setScreen("wallet")}
            onHome={goHome}
            onBound={async (ticket) => {
              await refreshLive();
              setSelectedTicket(ticket);
              setSelectedWalletPass(ticketToPass(ticket));
              showNotice("Face-bound · this pass can be used at the gate");
              setScreen("pass");
            }}
          />
        )}
        {screen === "bind" && (
          <LivenessBindScreen
            pass={selectedWalletPass}
            total={selectedListing.price + BUYER_HANDLING_FEE}
            onBack={() => setScreen("detail")}
            onHome={goHome}
            onComplete={() => {
              showNotice("This bind screen is demo-only. Use a live listing to transfer for real.");
              setScreen("resale");
            }}
            onTimeout={() => setScreen("resale")}
          />
        )}
        {screen === "handover" && handover && (
          <PhysicalHandoverScreen
            pass={handover.pass}
            price={handover.price}
            role={handover.role}
            counterpart={handover.counterpart}
            onBack={() => setScreen(handover.returnTo)}
            onHome={goHome}
            onComplete={() => {
              showNotice("Meetup demo only · not saved to Supabase");
              setScreen("cover");
            }}
            onExpire={() => {
              showNotice("Meetup demo expired");
              setScreen("cover");
            }}
          />
        )}
        {screen === "sell" && (
          <SellTicketScreen
            key={selectedWalletPass.id}
            pass={selectedWalletPass}
            fanClubLevel={fanClubLevel}
            liveMode={Boolean(selectedWalletPass.live)}
            cutoffBlocked={
              selectedWalletPass.ticketCase === 2 &&
              Boolean(selectedWalletPass.eventStartsAt) &&
              hoursUntil(selectedWalletPass.eventStartsAt!) < 72
            }
            cutoffMessage={
              selectedWalletPass.eventStartsAt
                ? `Uncollected physical tickets cannot be listed inside 72 hours before the event. ${Math.max(0, hoursUntil(selectedWalletPass.eventStartsAt)).toFixed(1)} hours left.`
                : undefined
            }
            listingBusy={listingBusy}
            listingError={listingError}
            onBack={() => setScreen("wallet")}
            onHome={goHome}
            onNotice={showNotice}
            onListed={async (price) => {
              if (!selectedWalletPass.live) {
                showNotice("Demo listing only");
                return;
              }
              setListingBusy(true);
              setListingError("");
              try {
                await api.listTicket(selectedWalletPass.id, price);
                await refreshLive();
                showNotice("Listed · HK$0 seller fee · HK$30 buyer fee");
                setWalletTab("Listed");
                setScreen("listingStatus");
              } catch (caught) {
                setListingError(caught instanceof Error ? caught.message : "Could not list");
              } finally {
                setListingBusy(false);
              }
            }}
            onStartTransfer={() => {
              if (selectedWalletPass.transferId) setScreen("liveHandover");
            }}
            onStartHandover={() => {
              if (selectedWalletPass.transferId) setScreen("liveHandover");
            }}
          />
        )}
        {screen === "credit" && (
          <EarnCreditScreen
            collectedPoapTitles={collectedPoapTitles}
            registeredVolunteerEventId={registeredVolunteerEventId}
            fanClubLevel={fanClubLevel}
            onBack={() => setScreen("benefits")}
            onHome={goHome}
            onNotice={showNotice}
            onOpenAttendPoap={() => setScreen("attendPoap")}
            onOpenVolunteer={() => setScreen("volunteer")}
          />
        )}
        {screen === "volunteer" && (
          <VolunteerEventsScreen
            registeredEventId={registeredVolunteerEventId}
            onRegister={(event) => {
              setRegisteredVolunteerEventId(event.id);
              showNotice(`Volunteer shift booked · ${event.title}`);
            }}
            onBack={() => setScreen("credit")}
            onHome={goHome}
          />
        )}
        {screen === "attendPoap" && (
          <AttendPoapScreen
            passes={attendPasses.length ? attendPasses : [initialPasses[0]]}
            collectedTitles={collectedPoapTitles}
            onCollect={(pass) => {
              setCollectedPoapTitles((current) =>
                current.includes(pass.title) ? current : [...current, pass.title],
              );
              showNotice(`POAP collected · +8 club Credit (${pass.title})`);
            }}
            onBack={() => setScreen("credit")}
            onHome={goHome}
            onOpenWallet={() => setScreen("wallet")}
          />
        )}
        {screen === "benefits" && (
          <ClubBenefitsScreen
            demoLevel={fanClubLevel}
            onChangeDemoLevel={setFanClubLevel}
            onBack={() => setScreen("arrival")}
            onHome={goHome}
            onEarn={() => setScreen("credit")}
            onNotice={showNotice}
          />
        )}
        {screen === "wallet" && (
          <WalletScreen
            passes={passes}
            tab={walletTab}
            audience={role === "buyer" ? "buyer" : "seller"}
            onTab={setWalletTab}
            onBack={goHome}
            onHome={goHome}
            onOpenPass={(pass) => {
              setSelectedWalletPass(pass);
              setSelectedTicket(liveTickets.find((row) => row.id === pass.id) ?? null);
              if (pass.ticketStatus === "registered") setScreen("liveBind");
              else if (pass.ticketStatus === "transfer_pending" || pass.transferId) {
                setSelectedTransfer(liveTransfers.find((row) => row.id === pass.transferId) ?? null);
                setScreen("liveHandover");
              } else setScreen("pass");
            }}
            onListPass={() => {
              setResaleFilter(null);
              setScreen("ownedResale");
            }}
            onOpenListed={(pass) => {
              setSelectedWalletPass(pass);
              if (pass.ticketStatus === "transfer_pending") {
                setSelectedTransfer(liveTransfers.find((row) => row.ticket_id === pass.id) ?? null);
                setScreen("liveHandover");
                return;
              }
              setScreen("listingStatus");
            }}
            onOpenTransferred={(pass) => {
              setSelectedWalletPass(pass);
              setScreen("pass");
            }}
            onRegister={(concert) => openRegister(concert ?? featuredEvent.name, "wallet")}
            onFriendTransfer={() =>
              showNotice("Friend transfer stays demo-only and is not saved to Supabase")
            }
          />
        )}
        {screen === "listingStatus" && (
          <ActiveListingScreen
            pass={selectedWalletPass}
            onBack={() => setScreen("wallet")}
            onHome={goHome}
          />
        )}
        {(screen === "pass" || screen === "resaleVerify") && (
          <PassDetailScreen
            key={`${screen}-${selectedWalletPass.id}`}
            pass={selectedWalletPass}
            siblingPasses={siblingPasses.length ? siblingPasses : [selectedWalletPass]}
            audience={role === "buyer" ? "buyer" : "seller"}
            startWithVerification={screen === "resaleVerify"}
            onBack={() => setScreen(screen === "resaleVerify" ? "ownedResale" : "wallet")}
            onHome={goHome}
            onResell={() => {
              if (selectedWalletPass.ticketStatus === "registered") setScreen("liveBind");
              else setScreen("sell");
            }}
            onFriendTransfer={() =>
              showNotice("Friend transfer stays demo-only and is not saved to Supabase")
            }
          />
        )}
        {screen === "transfer" && (
          <TransferScreen
            pass={selectedWalletPass}
            onBack={() => setScreen("sell")}
            onHome={goHome}
            onComplete={() => {
              showNotice("This transfer slideshow is demo-only");
              setScreen("wallet");
            }}
          />
        )}
        {screen === "gate" && (
          <GateSuccessScreen
            key={`${gateViewer}-${selectedWalletPass.id}`}
            pass={selectedWalletPass}
            viewer={gateViewer}
            onWallet={() => setScreen("wallet")}
            onHome={goHome}
          />
        )}
        {screen === "liveGate" && session && (
          <LiveGateScreen
            userId={session.user.id}
            presetQr={gateQr}
            onBack={() => setScreen("gateHistory")}
            onHome={goHome}
            onChecked={() => void refreshLive()}
          />
        )}
        {screen === "listingStatus" && selectedPayment && session && (
          <div className="absolute inset-x-0 bottom-[3.6rem] z-20 px-3">
            <PaymentStateCard
              payment={selectedPayment}
              role={selectedPayment.seller_id === session.user.id ? "seller" : "buyer"}
              busy={settleBusy}
              onSimulate24h={async () => {
                setSettleBusy(true);
                try {
                  const result = await api.simulate24hAfterShow(selectedPayment.ticket_id);
                  await refreshLive();
                  showNotice(result.note);
                } catch (caught) {
                  showNotice(caught instanceof Error ? caught.message : "Settle failed");
                } finally {
                  setSettleBusy(false);
                }
              }}
            />
          </div>
        )}
        {screen === "pass" && selectedPayment && session && (
          <div className="pointer-events-auto absolute inset-x-0 bottom-[3.6rem] z-20 max-h-[28%] overflow-auto px-3">
            <PaymentStateCard
              payment={selectedPayment}
              role={selectedPayment.seller_id === session.user.id ? "seller" : "buyer"}
              busy={settleBusy}
              onSimulate24h={async () => {
                setSettleBusy(true);
                try {
                  const result = await api.simulate24hAfterShow(selectedPayment.ticket_id);
                  await refreshLive();
                  showNotice(result.note);
                } catch (caught) {
                  showNotice(caught instanceof Error ? caught.message : "Settle failed");
                } finally {
                  setSettleBusy(false);
                }
              }}
            />
          </div>
        )}
          </>
        )}
        {loadError && (
          <div className="toast" role="alert">
            {loadError}
          </div>
        )}
        {notice && (
          <div className="toast" role="status">
            {notice}
          </div>
        )}
        {profile?.is_demo && (
          <DemoSwitcher
            current={profile.role}
            busy={demoBusy}
            onSwitch={(party) => void switchDemoParty(party)}
            onLeave={() => void leaveDemo()}
          />
        )}
        {profile && (
          <RoleTabBar
            items={tabsFor(profile.role)}
            current={tabForScreen(screen, profile.role)}
            onSelect={selectRoleTab}
          />
        )}
      </div>
      <AnnotationRail onJump={jumpToLayer} />
    </div>
  );
}
