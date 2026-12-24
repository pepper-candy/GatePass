import type { ReactNode } from "react";

type IconProps = { className?: string };

export function ArrowIcon({ className = "" }: IconProps) {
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

export function BackIcon({ className = "" }: IconProps) {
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

export function ShieldIcon({ className = "" }: IconProps) {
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

export function LockIcon({ className = "" }: IconProps) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <rect x="5" y="10" width="14" height="10" rx="2" stroke="currentColor" strokeWidth="1.6" />
      <path d="M8.5 10V7.5a3.5 3.5 0 0 1 7 0V10" stroke="currentColor" strokeWidth="1.6" />
    </svg>
  );
}

export function CheckIcon({ className = "" }: IconProps) {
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

export function FaceScanIcon({ className = "" }: IconProps) {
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

export function ClockIcon({ className = "" }: IconProps) {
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

export function AlertIcon({ className = "" }: IconProps) {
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

export function UserIcon({ className = "" }: IconProps) {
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

export function TicketMark({ light = false }: { light?: boolean }) {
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

export function LiveFlowHeader({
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
        <small className="flow-proxy">Venue-side · Face-bound</small>
      </div>
      <button className="flow-home" onClick={onHome}>
        Home
      </button>
    </header>
  );
}

export function StatusBanner({
  tone = "info",
  children,
}: {
  tone?: "info" | "error" | "ok";
  children: ReactNode;
}) {
  const palette =
    tone === "error"
      ? "border-[#e8b4ae] bg-[#fff4f2] text-[#8a2b2b]"
      : tone === "ok"
        ? "border-[#9adbc6] bg-[#edfff9] text-[#1f7a60]"
        : "border-[#d5dfdd] bg-white text-[#536963]";
  return (
    <p className={`mt-2 rounded-[3px_3px_12px_3px] border px-3 py-2 text-[8px] leading-[1.45] ${palette}`}>
      {children}
    </p>
  );
}

export function LoadingBlock({ label = "Loading…" }: { label?: string }) {
  return (
    <div className="grid place-items-center px-6 py-16 text-center">
      <i className="mb-3 inline-block h-6 w-6 animate-spin rounded-full border-2 border-[#d5dfdd] border-t-[#07182e]" />
      <strong className="block font-['Space_Grotesk'] text-[13px] text-[#07182e]">{label}</strong>
    </div>
  );
}

export function DemoSwitcher({
  current,
  busy,
  onSwitch,
  onLeave,
}: {
  current: "seller" | "buyer" | "gate_staff";
  busy?: boolean;
  onSwitch: (party: "seller" | "buyer" | "gate_staff") => void;
  onLeave: () => void;
}) {
  return (
    <div className="demo-switcher">
      <span>LIVE DEMO ACCOUNTS · MAIN DATABASE</span>
      <div>
        {(
          [
            ["seller", "Demo seller"],
            ["buyer", "Demo buyer"],
            ["gate_staff", "Venue kiosk"],
          ] as const
        ).map(([id, label]) => (
          <button
            key={id}
            type="button"
            disabled={busy}
            aria-pressed={current === id}
            className={current === id ? "is-on" : ""}
            onClick={() => onSwitch(id)}
          >
            {label}
          </button>
        ))}
      </div>
      <button type="button" className="demo-leave" onClick={onLeave}>
        Leave demo
      </button>
    </div>
  );
}

export function AppHeader({
  links,
  accountLabel = "Account",
  onAccount,
}: {
  links: Array<{ label: string; onClick: () => void }>;
  accountLabel?: string;
  onAccount: () => void;
}) {
  return (
    <header className="arrival-header">
      <TicketMark />
      <nav className="arrival-nav" aria-label="Main navigation">
        {links.map((link) => (
          <button key={link.label} type="button" onClick={link.onClick}>
            {link.label}
          </button>
        ))}
        <button className="sign-in" type="button" onClick={onAccount}>
          {accountLabel}
        </button>
      </nav>
    </header>
  );
}
