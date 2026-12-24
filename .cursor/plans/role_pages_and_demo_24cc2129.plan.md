---
name: Role pages and demo
overview: Keep the existing Supabase wiring and GatePass look. Split the app into seller, buyer, and gate-staff page sets, store an immutable role on each profile, and add a shared “Continue as demo” path that signs into three fixed demo parties via an Edge Function (no per-browser anonymous users, no secrets in the client).
todos:
  - id: sql-roles
    content: "New migration: profile.role, is_demo, protect trigger, RPC role guards, demo users, gate scan RLS"
    status: completed
  - id: edge-demo
    content: Edge Function demo-session using service role only on the server
    status: completed
  - id: role-nav
    content: Role tab bars, allowlisted screens, Account + scan history, signup role picker
    status: completed
  - id: shared-demo-ui
    content: Cover Continue as demo, identity switcher, leave demo to cover
    status: completed
  - id: docs-keys
    content: README tester accounts and deploy steps; keep publishable key in .env.example
    status: completed
isProject: false
---

# Role-split pages and shared demo

Keep [src/lib/supabase.ts](src/lib/supabase.ts) on `VITE_SUPABASE_URL` + `VITE_SUPABASE_PUBLISHABLE_KEY` (`sb_publishable_…` into `createClient`). Do not touch the service role in the frontend. Add a **new** migration so the existing init SQL is not rewritten.

```mermaid
flowchart TD
  cover[Cover start]
  auth[Sign in / Sign up with role]
  demoFn[Edge Function demo-session]
  sellerPages[Seller pages]
  buyerPages[Buyer pages]
  gatePages[Gate staff pages]
  cover -->|"email password"| auth
  cover -->|"Continue as demo"| demoFn
  auth -->|role seller| sellerPages
  auth -->|role buyer| buyerPages
  auth -->|role gate_staff| gatePages
  demoFn -->|"setSession demo seller/buyer/gate"| sellerPages
  demoFn --> buyerPages
  demoFn --> gatePages
```

## Identity and database

Add [supabase/migrations/20241224140000_roles_and_demo.sql](supabase/migrations/20241224140000_roles_and_demo.sql):

- `profiles.role` enum: `seller` | `buyer` | `gate_staff`
- `profiles.is_demo` boolean, default false
- `handle_new_user` reads `raw_user_meta_data.role` once at signup (default `buyer` if missing)
- `gp_protect_profile` also freezes `role` and `is_demo` when `current_user = 'authenticated'` so the browser cannot change them
- RPC guards:
  - register / bind / list: current profile must be `seller`
  - reserve-and-pay: current profile must be `buyer`, and `buyer_id <> seller_id`
  - transfer face check: seller may only set seller face; buyer may only set buyer face
  - gate check: `gate_staff` only
- Seed **three shared demo auth users** with fixed UUIDs and `is_demo = true` (unusable random password; login is via the Edge Function, not the client)
- Gate staff RLS: `gate_staff` can `select` `gate_scans` for scan history

Normal testers still create their own accounts in the app. README lists three suggested emails (seller / buyer / gate staff). Passwords stay out of client source.

## Shared demo (no per-browser anon)

Do **not** use `signInAnonymously`. Add [supabase/functions/demo-session/index.ts](supabase/functions/demo-session/index.ts):

- Invoked with the publishable key: `{ party: "seller" | "buyer" | "gate_staff" }`
- Uses the **service role only inside the function** (`SUPABASE_SERVICE_ROLE_KEY` secret)
- `auth.admin.generateLink` for that demo email, return `hashed_token`
- Client calls `supabase.auth.verifyOtp` / `setSession` so RLS and existing RPCs work as that party
- Switching Demo seller / Demo buyer / Demo gate staff repeats the same call for a different party
- Leave demo: `signOut()` back to cover

Because everyone lands on the same three demo user IDs, records persist in Supabase and the next browser sees them. They never appear in a normal signed-in wallet (different `owner_id`).

You will still need to **deploy this function** and run the new SQL yourself.

## Navigation (no mixed chrome)

Replace the shared arrival + tester strip in [src/App.tsx](src/App.tsx) with role-owned tab bars. Wrong-role screens redirect to that role’s home.

**Seller:** Home, Register ticket, Wallet (own tickets + current QR), Sell (list + that listing’s transfer/payment), Transfers (seller face check only), Account (name, face enrolled, sign out).

**Buyer:** Home, Buy (other parties’ active listings, reserve, HK$30 simulated fee), Wallet (tickets this buyer owns), Transfers (buyer face check only), Account.

**Gate staff:** Gate check (QR + face, admit/reject), Scan history, Sign out. No wallet, listings, buy, or payment/24h controls.

**Cover** becomes the start page: Sign in, Sign up, and a clearly labelled **Continue as demo**. Path C meetup stays a visual-only leftover, not mixed into live nav.

**Role switching is demo-only.** The labelled switcher (`Shared demo for testing`) appears only when `profile.is_demo` is true. Testers switch Demo seller / Demo buyer / Demo gate staff **without signing out** and without typing another account. Each switch calls `demo-session` for that party and `setSession`s the matching shared demo user, so records stay in Supabase against that party.

Normal signed-in accounts never see the switcher, cannot change `profiles.role`, and stay on their own role’s pages. Signing out and into another normal account remains possible, but testing all roles is done in the shared demo.

## Frontend files

- [src/lib/types.ts](src/lib/types.ts) / [src/lib/api.ts](src/lib/api.ts): `role`, `is_demo`, `signUp(..., role)`, `enterDemo(party)`, `loadGateScans`
- [src/screens/live.tsx](src/screens/live.tsx): role picker on sign-up; Account screen; gate scan history; hide the other party’s capture on Transfers
- New small chrome: role tab bar + demo switcher in [src/ui/chrome.tsx](src/ui/chrome.tsx)
- [src/App.tsx](src/App.tsx): after session, `homeFor(role)`; route allowlists per role; demo switcher only when `profile.is_demo`
- [.env.example](.env.example): keep `VITE_SUPABASE_PUBLISHABLE_KEY` only
- [README.md](README.md): three normal tester emails, demo deploy steps, page map

Existing live screens (`LiveRegisterScreen`, `LivePayScreen`, `LiveHandoverScreen`, `LiveGateScreen`, wallet/sell/listing) stay; they are hosted under the matching role’s tabs instead of the mixed tester strip.
