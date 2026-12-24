# GatePass

Venue-side check for concert resale in Hong Kong. Register an already-bought ticket, bind it to a face, resell it, hold payment until 24 hours after the show, and admit only the current face-bound owner at the gate.

This is a local prototype. It is not a primary ticket shop, not connected to Cityline / URBTIX / HKTIX APIs, and not a licensed payment product. It does **not** claim payment-grade face verification.

## What you must do

1. Create (or open) a [Supabase](https://supabase.com) project. The app already expects keys in `.env.local`.
2. Run **every** SQL file in `supabase/migrations/` in filename order (see commands below). Do not skip `20241224180000` before `20241224181000`.
3. Deploy Edge Functions: `demo-session`, `review-upload`, `review-url`.
4. Turn **off** Confirm email: Authentication → Sign In / Providers → Email. That is only so **Sign in** testers can log in without a mailbox. Do **not** Add user for the shared demo emails.
5. Seed **one admin** in the dashboard (password stays out of git). Public sign-up never creates admin.
6. Set R2 secrets on Edge Functions only (bucket `gatepass` already exists). Do not put them in `.env.local`.
7. Optional: download the two model files into `public/models/` (the app can also load them from public URLs).

The browser only uses `VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY`. Never put the service role key, R2 keys, or any other secret in frontend code, `VITE_*`, or `.env.local`.

Cover **Demo seller**, **Demo buyer**, and **Kiosk** sign into **real Auth users** (`demo-seller@`, `demo-buyer@`, `demo-gate@`). They write to the **main database**. Only that shared demo can switch among those three without signing out. Admin is not on the switcher. A normal signed-in seller or buyer stays on its own pages.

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

## Apply SQL (run in this order)

Open Supabase → SQL Editor, or from PowerShell after `npx supabase login` and `npx supabase link`:

```powershell
cd C:\Users\mongk\Desktop\tnf_working\GatePass
Get-Content supabase\migrations\20241224120000_init.sql | npx supabase db query
Get-Content supabase\migrations\20241224140000_roles_and_demo.sql | npx supabase db query
Get-Content supabase\migrations\20241224150000_demo_profile_rpc.sql | npx supabase db query
Get-Content supabase\migrations\20241224160000_open_user_actions.sql | npx supabase db query
Get-Content supabase\migrations\20241224170000_pgcrypto_qr_token.sql | npx supabase db query
npx supabase db query --remote=lfwavglqcuopisuyzmhd --yes -f supabase/migrations/20241224180000_account_role_admin.sql
npx supabase db query --remote=lfwavglqcuopisuyzmhd --yes -f supabase/migrations/20241224181000_admin_and_kiosk.sql
npx supabase db query --remote=lfwavglqcuopisuyzmhd --yes -f supabase/migrations/20241224190000_face_embeddings_and_reviews.sql
npx supabase db query --remote=lfwavglqcuopisuyzmhd --yes -f supabase/migrations/20241224200000_admin_lists_volatile.sql
npx supabase db query --remote=lfwavglqcuopisuyzmhd --yes -f supabase/migrations/20241224210000_review_auth_and_deactivate.sql
```

If `180000`–`200000` are already applied, run **only** the latest:

```powershell
npx supabase db query --remote=lfwavglqcuopisuyzmhd --yes -f supabase/migrations/20241224210000_review_auth_and_deactivate.sql
```

`180000` only adds the `admin` enum value. Finish it before `181000`. Do not rename the existing `2024*` files.

Events stay insertable from the SQL editor (Postgres bypasses RLS). Example:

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

## Seed one admin (dashboard, by hand)

1. Authentication → Users → Add user: email + password you choose. Confirm the email. **Do not** put this password in git.
2. SQL editor:

```sql
update public.profiles
set role = 'admin', is_demo = false
where id = (
  select id from auth.users where email = 'you@your-admin-email'
);
```

If the profile row is missing, insert it with that `auth.users.id`, `role = 'admin'`, `is_demo = false`.

Public sign-up only creates **seller** or **buyer**. It never assigns `admin` or `gate_staff`.

## Deploy Edge Functions

```powershell
cd C:\Users\mongk\Desktop\tnf_working\GatePass
npx supabase functions deploy demo-session
npx supabase functions deploy review-upload
npx supabase functions deploy review-url
```

`demo-session` already uses the hosted service role. Do not copy that key into `.env.local`.

## R2 (existing private bucket `gatepass`)

Do **not** create the bucket again. Objects go under `reviews/{review_id}/start.jpg`, `flash.jpg`, `result.jpg`.

Set these as **Supabase Edge Function secrets** (Project Settings → Edge Functions → Secrets, or CLI). Never in `.env.local` or `VITE_*`:

```
R2_ACCOUNT_ID
R2_ACCESS_KEY_ID
R2_SECRET_ACCESS_KEY
R2_BUCKET=gatepass
```

CLI:

```powershell
npx supabase secrets set R2_ACCOUNT_ID=your_account_id
npx supabase secrets set R2_ACCESS_KEY_ID=your_access_key
npx supabase secrets set R2_SECRET_ACCESS_KEY=your_secret
npx supabase secrets set R2_BUCKET=gatepass
```

Review stills are compressed JPEGs (start, RGB flash, result) for **pass and fail**. There is no video and no MediaRecorder. `delete_after` is event start + 14 days.

## Face-check models

- **MediaPipe Face Landmarker** (`face_landmarker.task`, Apache 2.0): one face, blink, small head turn. Landmarks are **not** the signature.
- **OpenCV Zoo SFace** (`face_recognition_sface_2021dec.onnx`, normal 2021dec, not quantized) via ONNX Runtime Web: this **is** the face signature. Directory labelled Apache 2.0; training-data provenance is not a cleared commercial biometric licence.
- **RGB colour flash**: GatePass app code. Each flash is compared with a baseline frame taken just before it; the face colour must shift toward the flashed colour (not whichever RGB channel is strongest). A held-up photo should fail.

See `public/models/LICENCES.md`. InsightFace `buffalo_*` is not used. The matcher is cosine similarity ≥ 0.36 on the server. Demo capture skips that match **only** when `profiles.is_demo` is true.

## Testing — admin and kiosk

1. Cover → **Admin sign-in** with the seeded admin. Land on the console (events, kiosk links, users, tickets, listings, payments, scans, review snapshots).
2. Create an event in the UI, or run the example `INSERT` above.
3. Kiosk links → mint for that event. Copy the URL shown once (`/kiosk/<token>`). Open it in another tab. It is bound to that event; a ticket for a different event is rejected.
4. Cover → **Kiosk** still opens the shared `demo-gate@` tester shortcut (not event-scoped).
5. Cover → **Sign in** → create a **seller** account. You stay on seller pages (register / list / seller wallet). You cannot switch to buyer without signing out and using a different account.
6. Sign out, create a **buyer** account. Browse / pay / buyer wallet only.
7. Cover → **Demo seller**. Use the **demo switcher** to Demo buyer and Demo gate staff without signing out. Admin is not on that switcher. A normal account never sees the switcher.

## Testing — face check and R2

1. Demo seller (or a seller account with a camera): register a ticket, consent, **Start face check**. Look at the phone (one face, blink, small head turn, RGB flash). Same person then at the kiosk **passes**.
2. A different person at the gate or on the seller resale check **fails**. Server cosine is the decision, not “string length ≥ 8”.
3. A phone/photo held up should fail the live check (no blink / RGB mismatch).
4. Pass **and** fail both upload start / flash / result stills. Admin → Review snapshots → open the three stills (short-lived GET).
5. Shared demo may use labelled **Demo capture**. A **normal** account never sees that button. If the camera is blocked on a normal account, the copy is **“A camera is required for the face check.”**

## Shared demo (preferred for the full resale path)

1. Cover → **Demo seller**. Register, bind, list. Seller fee HK$0.
2. Switch to **Demo buyer** (no sign-out). Open the listing. Pay listing price + HK$30. Payment is simulated and held.
3. Switch to **Demo seller** for the seller live face check, then **Demo buyer** for the buyer check. Physical in-hand: 15-minute window. Tester: **Simulate 15-minute expiry**.
4. Ticket moves to the Demo buyer wallet. Seller’s old QR is revoked.
5. Cover **Kiosk** or an event `/kiosk/:token`. Paste buyer QR, complete the face check, admit once. Second use fails.
6. Simulate 24 hours after the show on the payment card.

**Leave demo** is on Account. Uncollected physical tickets cannot start a new resale inside 72 hours before the event.

## Page map

- **Seller:** Arrival (Register / Sell), register, face bind, seller wallet, list.
- **Buyer:** Arrival (Browse), marketplace, pay, buyer wallet, purchases.
- **Gate staff:** Cover Demo kiosk, or `/kiosk/:token` for a real event.
- **Admin:** Console only.

## Still demo-only (visual, not wired)

Fan club / queue priority / Credit jar, volunteer, POAP, primary-sale looking cards. No NFT, social credit, fan-club credit, or HKID in this product.
