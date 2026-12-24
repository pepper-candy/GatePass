# GatePass

Venue-side check for concert resale in Hong Kong. Register an already-bought ticket, bind it to a face, resell it, hold payment until 24 hours after the show, and admit only the current face-bound owner at the gate.

This is a local prototype. It is not a primary ticket shop, not connected to Cityline / URBTIX / HKTIX APIs, and not a licensed payment product.

## What you must do

1. Create (or open) a [Supabase](https://supabase.com) project. The app already expects keys in `.env.local`.
2. Run **both** SQL migrations in the Supabase SQL editor, in order.
3. Deploy the `demo-session` Edge Function (required for Continue as demo).
4. Turn **off** Confirm email: Authentication → Sign In / Providers → Email. That is only so **Sign in** testers can log in without a mailbox. Do **not** Add user for the shared demo.
5. Create three **normal** accounts in the app (Sign in card), one per role. Passwords are **not** stored in this repo. Do not create `demo-seller@` / `demo-buyer@` / `demo-gate@` in Authentication → Users.

Suggested normal tester emails (choose your own passwords and keep them somewhere safe):

- Seller: `seller@gatepass.demo`
- Buyer: `buyer@gatepass.demo`
- Gate staff: `gate@gatepass.demo`

Do not put those passwords in client code.

Shared demo parties (`demo-seller@gatepass.demo`, `demo-buyer@gatepass.demo`, `demo-gate@gatepass.demo`) are created by the `demo-session` function on first **Continue as demo**, not by adding users in Authentication.

## Install and run (Windows PowerShell)

From the project folder:

```powershell
cd C:\Users\mongk\Desktop\tnf_working\GatePass
npm install
copy .env.example .env.local
```

Fill `.env.local` with the project URL and **publishable** key (not the service role key):

```
VITE_SUPABASE_URL=https://YOUR_PROJECT.supabase.co
VITE_SUPABASE_PUBLISHABLE_KEY=sb_publishable_...
```

Then:

```powershell
npm run dev
```

Open the URL Vite prints (default `http://localhost:5173`).

On a phone browser on the same network, the 390×844 frame fills the screen. It is not restyled.

## Supabase migration

1. Open the Supabase dashboard → SQL Editor.
2. Paste and run `supabase/migrations/20241224120000_init.sql`.
3. Paste and run `supabase/migrations/20241224140000_roles_and_demo.sql`.

That creates tables, Row Level Security, RPCs, and immutable `profiles.role` / `is_demo`. The three shared demo users are created on first **Continue as demo**, not by this SQL.

The browser only uses the URL and publishable key. The service role key must never go in frontend code or `.env.local`.

## Deploy Continue as demo

The shared demo signs into the seeded parties through an Edge Function that uses the **service role only on the server**.

1. Install the [Supabase CLI](https://supabase.com/docs/guides/cli) and log in.
2. Link the project, then deploy:

```powershell
npx supabase functions deploy demo-session
```

`supabase/config.toml` sets `verify_jwt = false` for this function so the cover screen can call it before a session exists. Hosted functions already receive `SUPABASE_SERVICE_ROLE_KEY`; do not copy that key into `.env.local`.

Until this function is deployed, **Continue as demo** will fail. Normal email/password accounts still work.

## Testing (shared demo — preferred)

Do **not** sign out and into another account just to test another role. Use the shared demo:

1. Cover → **Continue as demo**. No email or password. You land as Demo seller. Records are the same three parties in Supabase for every tester.
2. Register an already-bought ticket, bind a face (camera, or **Demo capture** if the camera is blocked), list it. Seller fee is HK$0.
3. Use the **Shared demo for testing** switcher to become Demo buyer. Do not sign out. Open the listing. Pay the listing price plus HK$30. Payment is simulated and held.
4. Switch back to Demo seller and complete the seller live face check, then Demo buyer for the buyer check. For a physical ticket already in hand, both must finish within 15 minutes. Tester control: **Simulate 15-minute expiry**.
5. The ticket moves to the Demo buyer wallet. The seller’s old QR is revoked.
6. Switch to Demo gate staff. Paste the buyer QR, complete the face check, admit once. Second use fails. The seller’s old QR is rejected with a plain-language reason. Scan history is on the History tab.
7. Switch back to Demo seller or Demo buyer. On that listing/pass, **simulate 24 hours after the show**. If entry succeeded, seller payout is released. If entry failed, the buyer is refunded.
8. Refresh. The same rows are still in Supabase. They never appear in a normal signed-in wallet.

**Leave demo** returns to the cover. Normal accounts never see the role switcher and cannot change `profiles.role` from the browser.

Uncollected physical tickets cannot start a new resale inside 72 hours before the event. That cutoff is shown on the listing screen.

## Normal accounts (one role each)

Sign in or create an account and pick seller, buyer, or gate staff **once**. That account stays on its own pages. Signing out and into a different normal account is still possible, but testing every role should be done in the shared demo.

## Page map

**Seller:** Home, Register ticket, Wallet (own tickets + current QR), Sell, Transfers (seller face check only), Account.

**Buyer:** Home, Buy (other parties’ listings, reserve, HK$30 simulated fee), Wallet, Transfers (buyer face check only), Account.

**Gate staff:** Gate check (QR + face), Scan history, Account. No wallet, listings, buy, or payment controls.

## Screens connected to Supabase

- Sign in / sign up (role chosen at sign-up)
- Continue as demo (Edge Function + session as a seeded party)
- Register your already-bought ticket
- Face bind (camera or labelled demo capture)
- Wallet (status: registered, face-bound, listed, transfer pending, owned, used, refunded)
- List for resale
- Marketplace browse and reserve
- Simulated payment (held / released / refunded)
- Dual live face check, including the 15-minute in-hand window
- Gate check and scan history
- Tester “24 hours after the show” on the listing/pass payment card

## Still demo-only (visual, not wired)

- Cover Path C meetup slideshow
- Fan club / queue priority / Credit jar
- Volunteer, POAP, club benefits
- Friend transfer
- Primary-sale looking event cards (GatePass does not sell first-hand tickets)
- Licensed-escrow / NFT / social-credit labels that remain in the original Figma copy on those demo screens

## Face capture

The prototype stores only a derived SHA-256 reference, not a production biometric, and does not ask for HKID. Consent is required before the camera starts.
