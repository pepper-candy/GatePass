# GatePass

Venue-side check for concert resale in Hong Kong. Register an already-bought ticket, bind it to a face, resell it, hold payment until 24 hours after the show, and admit only the current face-bound owner at the gate.

This is a local prototype. It is not a primary ticket shop, not connected to Cityline / URBTIX / HKTIX APIs, and not a licensed payment product. It does **not** claim payment-grade face verification.

The browser only uses `VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY`. Never put the service role key, R2 keys, or any other secret in frontend code, `VITE_*`, or `.env.local`.

Cover **Demo seller**, **Demo buyer**, and **Kiosk** sign into real Auth users (`demo-seller@`, `demo-buyer@`, `demo-gate@`) and write to the main database. Only that shared demo can switch among those three without signing out. Admin is login-only. A normal seller or buyer stays on its own pages.

## Setup (new project)

1. Create a [Supabase](https://supabase.com) project.
2. Run **one** SQL file (the whole schema). SQL Editor: paste `supabase/setup.sql` and Run. Or CLI:

```powershell
cd C:\Users\mongk\Desktop\tnf_working\GatePass
npx supabase login
npx supabase link
npx supabase db query --yes -f supabase/setup.sql
```

3. Authentication → Sign In / Providers → Email: turn **off** Confirm email (so testers can sign in without a mailbox). Do **not** Add user for the shared demo emails.
4. Deploy Edge Functions:

```powershell
npx supabase functions deploy
```

5. Seed **one admin** (password stays out of git). Public sign-up never creates admin.
6. Set R2 secrets on Edge Functions only (bucket `gatepass` already exists). Not in `.env.local`.
7. Optional: put the two model files in `public/models/` (the app can also load them from public URLs).

`supabase/setup.sql` is the full current schema in one file. `supabase/migrations/` is patch history for a project that already ran an older subset — skip it on a fresh start.

## Install and run

```powershell
cd C:\Users\mongk\Desktop\tnf_working\GatePass
npm install
copy .env.example .env.local
```

Fill `.env.local`:

```
VITE_SUPABASE_URL=https://YOUR_PROJECT.supabase.co
VITE_SUPABASE_PUBLISHABLE_KEY=sb_publishable_...
```

```powershell
npm run dev
```

Open the URL Vite prints (default `http://localhost:5173`).

## Seed one admin

Authentication → Users → Add user: email + password you choose. Confirm the email. Then SQL Editor:

```sql
update public.profiles
set role = 'admin', is_demo = false
where id = (
  select id from auth.users where email = 'you@your-admin-email'
);
```

If the profile row is missing, insert it with that `auth.users.id`, `role = 'admin'`, `is_demo = false`.

Public sign-up only creates **seller** or **buyer**.

Events are insertable from the SQL editor (Postgres bypasses RLS):

```sql
insert into public.events (
  name, venue, location, starts_at, photo_url, primary_platform, backup_face_entry, face_value_hkd
) values (
  'Example Live',
  'AsiaWorld-Expo',
  'Hong Kong',
  '2026-06-20 20:00:00+08',
  null,
  'External',
  false,
  880
);
```

## R2 (existing private bucket `gatepass`)

Do **not** create the bucket again. Objects go under `reviews/{review_id}/start.jpg`, `flash.jpg`, `result.jpg`.

Set these as **Supabase Edge Function secrets** only:

```
R2_ACCOUNT_ID
R2_ACCESS_KEY_ID
R2_SECRET_ACCESS_KEY
R2_BUCKET=gatepass
```

```powershell
npx supabase secrets set R2_ACCOUNT_ID=your_account_id
npx supabase secrets set R2_ACCESS_KEY_ID=your_access_key
npx supabase secrets set R2_SECRET_ACCESS_KEY=your_secret
npx supabase secrets set R2_BUCKET=gatepass
```

Review stills are compressed JPEGs (start, RGB flash, result) for pass and fail. No video. `delete_after` is event start + 14 days.

`demo-session` uses the hosted service role. Do not copy that key into `.env.local`.

## Face-check models

- **MediaPipe Face Landmarker** (`face_landmarker.task`, Apache 2.0): one face, blink, small head turn. Landmarks are **not** the signature.
- **OpenCV Zoo SFace** (`face_recognition_sface_2021dec.onnx`) via ONNX Runtime Web: this **is** the face signature. Directory labelled Apache 2.0; training-data provenance is not a cleared commercial biometric licence.
- **RGB colour flash**: each flash is compared with a baseline frame taken just before it. A held-up photo should fail.

See `public/models/LICENCES.md`. InsightFace `buffalo_*` is not used. Matcher is cosine ≥ 0.36 on the server. Demo capture skips that match **only** when `profiles.is_demo` is true.

## Testing — admin and kiosk

1. Cover → **Admin sign-in**. Console: events, kiosk links, users, tickets, listings, payments, scans, review snapshots.
2. Create an event in the UI, or run the example `INSERT` above.
3. Kiosk links → mint for that event. Copy the URL shown once (`/kiosk/<token>`). It is bound to that event.
4. Cover → **Kiosk** is the shared `demo-gate@` shortcut (not event-scoped).
5. Cover → **Sign in** → **seller** account: register / list / seller wallet only.
6. Sign out, create a **buyer** account: browse / pay / buyer wallet only.
7. Cover → **Demo seller**. Use the demo switcher for Demo buyer and Demo gate staff. Admin is not on that switcher.

## Testing — face check and R2

1. Register a ticket, consent, **Start face check**. Same person at the kiosk **passes**.
2. A different person at the gate or seller resale check **fails**.
3. A phone/photo held up should fail the live check.
4. Pass and fail both upload start / flash / result stills. Admin → Review snapshots (short-lived GET).
5. Shared demo may use labelled **Demo capture**. A normal account never sees that button. Camera blocked on a normal account: **“A camera is required for the face check.”**

## Shared demo (full resale path)

1. Cover → **Demo seller**. Register, bind, list. Seller fee HK$0.
2. Switch to **Demo buyer**. Pay listing price + HK$30 (held).
3. Demo seller live face check, then Demo buyer check. Physical in-hand: 15-minute window. Tester: **Simulate 15-minute expiry**.
4. Ticket moves to the Demo buyer wallet. Seller’s old QR is revoked.
5. Cover **Kiosk** or `/kiosk/:token`. Paste buyer QR, face check, admit once. Second use fails.
6. Simulate 24 hours after the show on the payment card.

**Leave demo** is on Account. Uncollected physical tickets cannot start a new resale inside 72 hours before the event.

## Page map

- **Seller:** Arrival (Register / Sell), register, face bind, seller wallet, list.
- **Buyer:** Arrival (Browse), marketplace, pay, buyer wallet, purchases.
- **Gate staff:** Cover Demo kiosk, or `/kiosk/:token` for a real event.
- **Admin:** Console only.

## Still demo-only (visual, not wired)

Fan club jar, volunteer, POAP, primary-sale looking cards. No NFT, social credit, fan-club credit, or HKID in this product.
