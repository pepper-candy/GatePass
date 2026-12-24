---
name: Admin and kiosk links
overview: "Approved, not for build until the separate face-check / R2 video plan is also reviewed. Seeded login-only admin; events via admin UI or SQL; per-event venue kiosk links; Cover demo kiosk stays a tester shortcut. Seller, buyer, and gate staff stay distinct parties. No R2, video, or face-model work in this plan."
todos:
  - id: hold-both-plans
    content: Do not implement until this plan and the separate face-check / R2 video plan are both reviewed
    status: pending
  - id: restore-role-lock
    content: Keep seller, buyer, and gate_staff as distinct page sets; demo-only switch among Demo seller / Demo buyer / Demo gate staff without signing out
    status: pending
  - id: sql-admin-role
    content: "Migration: admin enum, gp_require_admin, kiosk_links, admin RPCs; keep tables insertable via Dashboard SQL; do not split event-manager vs system-admin yet"
    status: pending
  - id: seed-admin
    content: "README: seed one dashboard Auth user as admin; public sign-up never creates admin; password never in git; example SQL INSERT for events"
    status: pending
  - id: admin-ui
    content: One admin console for events, kiosk links, users, tickets, listings, payments, gate scans; later review can attach here; Cover quiet Admin sign-in
    status: pending
  - id: kiosk-link
    content: /kiosk/:token bound to one event; keep Cover Demo kiosk as tester shortcut
    status: pending
isProject: false
---

# Admin console and per-event kiosk links

**Status:** approved with corrections. **Do not implement yet.** A second plan (face-check and R2 video) will be written separately. Keep the two plans apart. Do not merge. Do not start coding until both have been reviewed.

This plan does **not** include R2, video upload, or face-model work.

## Parties and interfaces

Seller and buyer are **different roles and different parties**, not two names on one fan account.

- A normal **seller** stays on seller pages (register, list, seller wallet / sales).
- A normal **buyer** stays on buyer pages (browse, pay, buyer wallet / purchases).
- **Gate staff** stays on gate pages (QR + face, scan history).
- **Admin** is a fourth login-only operator. Public sign-up never creates an admin.
- Only the **shared demo** can switch among Demo seller, Demo buyer, and Demo gate staff **without signing out**. Normal accounts cannot change `profiles.role` from the browser.

Cover still has the three demo entrances plus Sign in. Once inside a demo party, restore the demo-only switcher. Admin is not on that switcher.

Current code merged seller and buyer into one fan home. This plan assumes that split is restored (seller pages / buyer pages / gate pages) before or with admin routing — not as part of the face-check plan.

```mermaid
flowchart LR
  cover[Cover]
  seller[Seller pages]
  buyer[Buyer pages]
  admin[Admin console]
  kioskDemo[Cover demo kiosk]
  kioskLink[Event kiosk URL]
  cover -->|"Demo seller or seller sign-in"| seller
  cover -->|"Demo buyer or buyer sign-in"| buyer
  cover -->|"Admin sign-in"| admin
  cover -->|"Demo kiosk tester"| kioskDemo
  demoSwitch[Demo switcher]
  seller -.->|"demo only"| demoSwitch
  buyer -.->|"demo only"| demoSwitch
  kioskDemo -.->|"demo only"| demoSwitch
  sqlEditor[Supabase SQL editor]
  admin -->|"Create event / mint kiosk"| kioskLink
  sqlEditor -->|"INSERT events and related rows"| db[(Postgres)]
  admin --> db
  kioskLink -->|"Bound to one event"| venue[Venue gate]
```

The course marketplace is a **pattern** (login-only admin, password out of git, RLS), not a screen-for-screen clone. Do not copy listing-review / ratings in this pass. **Later review** can hang off the same admin role.

## One admin, named admin

For now **one admin does everything**: events, kiosk links, users, tickets, listings, payments, gate scans, and later review. Data is small.

Keep the role named `admin`. Do **not** split event manager vs system admin in this pass. Do **not** design the schema so that split is impossible later (single `admin` enum value is enough; extra roles can be added later).

## Auth and privilege

- Add `admin` to [`account_role`](supabase/migrations/20241224140000_roles_and_demo.sql). Sign-up and `handle_new_user` **never** assign `admin`.
- Freeze `role` / `is_demo` for `authenticated`. Admin mutations go through `gp_require_admin()` SECURITY DEFINER RPCs only.
- Seed one Auth user in the dashboard. Password stays out of git. Cover gets a quiet Admin sign-in; if `profiles.role = admin`, land on the console.
- Browser uses only `VITE_SUPABASE_PUBLISHABLE_KEY`. No service role on the client.

## Two ways to create events (and other rows)

1. **Admin console** — `gp_admin_*` RPCs.
2. **Supabase SQL editor** — direct `INSERT` / `UPDATE`. RLS does not apply to dashboard Postgres.

Do not add triggers that reject inserts unless they come from an RPC. README includes a copy-paste `INSERT INTO public.events (...)`.

## What this admin controls

- **Events** — create / edit from the admin UI or SQL.
- **Kiosk links** — mint / rotate / revoke a secret URL **tied to one event**. Hash stored; plaintext shown once at mint.
- **Users** — list, deactivate / reactivate. Cannot self-promote in the UI.
- **Tickets** — list; revoke QR / mark used if something is wrong.
- **Listings / payments / transfers** — cancel, refund, or release via admin wrappers around existing RPCs.
- **Gate scans** — history by event.
- **Later review** — not built in this pass; same `admin` role will own it.

## Per-event kiosk

Table `kiosk_links` (`event_id`, `token_hash`, `created_by`, `expires_at`, `revoked_at`).

- Real venue URL: `https://<host>/kiosk/<token>`, scoped to that event.
- `gp_gate_check`: `gate_staff` **or** valid kiosk session; reject tickets whose `event_id` does not match the link.
- Cover **Demo kiosk** stays the shared `demo-gate@` tester shortcut (not event-scoped).

## UI

- Admin shell (web-width tables): Events | Kiosk links | Users | Tickets | Listings | Payments | Scans.
- `homeFor('admin')` → admin home. Seller / buyer / gate allowlists stay separate.
- `/kiosk/:token` for venue bookmarks.

## Out of scope for this plan

- Face-check model work, R2, video upload (separate plan)
- Splitting event manager vs system admin
- Marketplace listing-review / ratings screens (review comes later on this same admin)
- Public admin registration
- Putting admin on the three live demo cover cards
- Merging seller and buyer into one signed-in fan
