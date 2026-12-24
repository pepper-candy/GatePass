---
name: Face check R2 videos
overview: Separate from the admin/kiosk plan. Do not implement until both plans are reviewed. On-device MediaPipe liveness plus SFace embeddings; Supabase stores and rechecks the signature. Review files are compressed still snapshots on private R2 bucket gatepass under reviews/. Prototype only, not payment-grade biometrics.
todos:
  - id: hold-review
    content: Do not implement until this plan and the admin/kiosk plan are both reviewed
    status: pending
  - id: models-liveness
    content: MediaPipe Face Landmarker (one face, blink, head turn) + app RGB flash; SFace ONNX embeddings via onnxruntime-web
    status: pending
  - id: rpc-match
    content: Store SFace signatures; server cosine recheck; Demo capture UI and skip-match only for shared demo is_demo; camera-blocked normal accounts see “A camera is required for the face check.”
    status: pending
  - id: r2-reviews
    content: Upload compressed stills (start, RGB flash, result) to R2 bucket gatepass under reviews/; admin short-lived GET; no video
    status: pending
isProject: false
---

# Face check and R2 review videos

**Status:** plan only. **Do not implement yet.** Keep this file separate from [admin and kiosk](.cursor/plans/admin_and_kiosk_links_7414583d.plan.md). Do not merge. Do not start coding until both plans are reviewed.

This plan does **not** add kiosk links, event CRUD, or admin user tables. It uses the `admin` role from the other plan only as the person who can open review snapshots.

Prototype reference (Alipay-like: look at the phone, face check, done). **Do not claim payment-grade, production biometrics, tamper-proof results, or resistance to camera injection.** On-device processing helps privacy; it does not make the client honest.

## Current problem (code)

[`src/lib/face.ts`](src/lib/face.ts) hashes camera pixels with SHA-256. Lighting changes the hash. [`src/screens/FaceCapture.tsx`](src/screens/FaceCapture.tsx) captures one frame after consent. Demo capture skips the camera. [`gp_gate_check`](supabase/migrations/20241224140000_roles_and_demo.sql) sets `face_ok` if consent is true and `p_derived_reference` is at least 8 characters — **no comparison** to the bound face. [`gp_bind_face`](supabase/migrations/20241224140000_roles_and_demo.sql) / [`gp_transfer_face_check`](src/lib/api.ts) store that string as `face_bindings.derived_reference`.

## Named models and licences

- **MediaPipe Face Landmarker** (`@mediapipe/tasks-vision`, `face_landmarker.task`): find **one** face in the guide; blink (`eyeBlinkLeft` / `eyeBlinkRight`); small head turn. **Apache 2.0**. Landmarks are **not** the face signature.
- **OpenCV Zoo SFace** (`face_recognition_sface_2021dec.onnx`, MobileFaceNet + SFace loss) via **ONNX Runtime Web**: this **is** the face signature (embedding). Directory labelled **Apache 2.0**. Training-set provenance of the checkpoint is not documented (CASIA-WebFace / VGGFace2 / MS1MV2 have research-only terms). Acceptable for this **non-production prototype**; not a cleared commercial biometric licence.
- **RGB colour-flash**: GatePass app code, not MediaPipe. Random R/G/B permutation; pass only if the **face ROI colour** follows that sequence. A held-up photo should fail.

**Do not use** InsightFace `buffalo_l` / `buffalo_s` weights (code MIT; pretrained recognition models **non-commercial** unless licensed). **Do not use** a paid cloud face API. **Do not use** MediaPipe Image Embedder as a face signature.

No secrets in the browser. Models load from `/models/` or the MediaPipe CDN. Only `VITE_SUPABASE_PUBLISHABLE_KEY` on the client.

## Product rules (unchanged)

- Seller, buyer, and gate staff stay **separate roles and parties**.
- Only shared demo can switch those three without signing out.
- Venue-side after official sale. No primary sale, NFT, or fan-club credit in this work.
- No HKID.

## User-visible flow (keep simple)

One oval. Consent **before** the camera starts, including: a few **review images** may be kept for admin review (not a video). Then: “Look at the phone.” Detect → blink → small head turn → RGB flash without listing those steps. Result is **Pass** or **Fail**.

**Demo capture** is only for shared demo (`is_demo`). If the camera is blocked on a **normal** account, hide Demo capture and show **“A camera is required for the face check.”**

```mermaid
flowchart TD
  consent[Consent including review images]
  cam[Camera in oval]
  oneFace[Exactly one face in guide]
  live[Blink and small head turn]
  rgb[RGB colour flash]
  embed[SFace signature]
  decide{Match needed?}
  bind[Store signature on ticket]
  match[Cosine vs bound signature]
  snaps[Compress stills start flash result]
  upload[Edge Function puts stills on R2 reviews]
  consent --> cam --> oneFace --> live --> rgb --> embed --> decide
  decide -->|Bind first time| bind
  decide -->|Seller resale or gate| match
  bind --> snaps --> upload
  match --> snaps --> upload
```

## Matching (unchanged intent)

- MediaPipe face points are **guides for liveness and crop**. They are **not** the signature.
- **SFace** creates the live signature.
- Compare live signature with the **bound** signature (current owner’s latest `face_bindings` row).
- **Supabase stores the signature** and **rechecks cosine** on `gp_bind_face` / `gp_transfer_face_check` / `gp_gate_check`. A stub client cannot skip match by sending a random long string.
- **Review snapshots are not used to decide the match.** They are admin evidence only.

Start from OpenCV SFace cosine threshold (~0.36) and tune on testers. Same person passes; a different person fails.

## On-device check (implementation design)

Rewrite [`src/lib/face.ts`](src/lib/face.ts) and [`src/screens/FaceCapture.tsx`](src/screens/FaceCapture.tsx). Add helpers e.g. `src/lib/faceLiveness.ts`, `src/lib/faceEmbed.ts`. Wire [`src/screens/live.tsx`](src/screens/live.tsx) (register bind, transfer seller/buyer, gate).

1. **One face:** `numFaces: 1`. Zero faces or a second face → fail. Face must stay inside `.face-guide`.
2. **Liveness:** blink (both eyes) and a small yaw (about 15°) one way and back.
3. **RGB flash:** random permutation of red, green, blue overlays (~300–500ms each). Sample mean colour of the **face crop**. App CSS/canvas; MediaPipe does not do this.
4. **Embedding:** align crop from landmarks → SFace ONNX → L2-normalised vector. **Store this vector**, not a pixel SHA-256, not video, not snapshots in Postgres.
5. **Bind:** after a successful live check, `gp_bind_face` stores the embedding for the **seller** owner. Resale: **seller** live embedding must match the bound face; **buyer** then binds their own via `gp_transfer_face_check`.
6. **Gate:** `gp_gate_check` requires live check **and** cosine match to the **current owner**. No match → reject. Stop using “length >= 8”.
7. **Demo capture:** labelled “not a real face check”. **Show it only for shared demo (`is_demo`).** If the camera is blocked on a **normal** account, **hide** Demo capture and show **“A camera is required for the face check.”** RPCs may skip cosine **only** when `profiles.is_demo` is true. A normal user posting `capture_kind = demo` is rejected.

Matching in the browser is for UX; the RPC is the decision. Prototype only: a modified client can still lie about the camera.

## Review snapshots (not video)

For **each completed check**, pass **or** fail, save **still frames**, not a clip:

- Face at the **start**
- Face **during the RGB flash** (enough to see the colour on the face)
- Face at the **pass or fail** result

JPEG/WebP **compress** before upload, still clear enough to see the face and the flash. **Do not** use `MediaRecorder`. **Do not** record or upload a video.

Consent: “A few review images may be kept for admin review.” Not “video”.

## Database

New migration (do not fold into the admin/kiosk migration):

- `face_bindings.embedding` (`float4[]` or `jsonb`) — the SFace signature. `derived_reference` may stay as a short hash of the vector for logs; **not** the matcher.
- `face_reviews`: `id`, `ticket_id`, `event_id`, `user_id`, `capture_kind`, `outcome`, `purpose`, `r2_prefix` (folder of the three stills), `created_at`, `delete_after` (e.g. event `starts_at` + 14 days).
- RPCs take `p_embedding`; cosine vs bound embedding; **demo skip only if `is_demo`**.
- Admin lists reviews; signed GET URLs via Edge Function.

**Do not** store image bytes in Supabase.

## R2 (already prepared)

- Private bucket name: **`gatepass`**. Do **not** create the bucket again.
- Object keys under **`reviews/`** (e.g. `reviews/{review_id}/start.jpg`, `flash.jpg`, `result.jpg`).
- Secrets are **Supabase Edge Function secrets only**: `R2_ACCOUNT_ID`, `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY`, `R2_BUCKET`.
- **Do not** put R2 secrets in `.env.local` or in the browser (`VITE_*`).
- Edge Function `review-upload` (session JWT): signed PUT or server PUT of the three stills.
- Edge Function `review-url` (admin only): short-lived GET for a still. One admin reviews for now; no event-manager split in this plan.
- Deletion: `delete_after` then remove R2 objects and rows.

Deploy: `npx supabase functions deploy review-upload review-url` (bucket already exists).

## Admin review UI (this plan only)

**Review snapshots** list if `profiles.role = admin`: ticket, event, pass/fail, time, open the three stills. Not the rest of the admin console.

## Files to touch (when build is allowed)

- [`src/lib/face.ts`](src/lib/face.ts), new `src/lib/faceLiveness.ts`, `src/lib/faceEmbed.ts`
- [`src/screens/FaceCapture.tsx`](src/screens/FaceCapture.tsx), [`src/screens/live.tsx`](src/screens/live.tsx), [`src/lib/api.ts`](src/lib/api.ts), [`src/lib/types.ts`](src/lib/types.ts)
- [`package.json`](package.json): `@mediapipe/tasks-vision`, `onnxruntime-web`; `public/models/face_landmarker.task`, `public/models/face_recognition_sface_2021dec.onnx`
- `supabase/migrations/…_face_embeddings_and_reviews.sql`
- `supabase/functions/review-upload/index.ts`, `supabase/functions/review-url/index.ts`
- README: models, licences, existing R2 bucket `gatepass` and `reviews/` prefix, function secrets (not `.env.local`), deletion window, tester steps
- Minimal admin snapshot review screen (not the full admin plan)

## How to test

- Same person bind then gate (or resale seller check) **passes**
- Different person at gate or seller check **fails**
- Phone/photo held up **fails** the live check (RGB + no blink)
- Successful check **uploads** start / flash / result stills; failed check **uploads** those stills too
- Admin opens those images via a short-lived link
- Shared demo can use labelled **Demo capture**. A **normal** account never sees it; if the camera is blocked they see **“A camera is required for the face check.”** and cannot skip the real SFace match

## Out of scope

- Admin event CRUD, kiosk URLs, user deactivate (other plan)
- Creating the R2 bucket (already `gatepass`)
- Video recording / MediaRecorder
- Paid face APIs, InsightFace commercial weights, HKID, primary ticketing, NFT
- Claims of anti-spoofing against injected camera streams
