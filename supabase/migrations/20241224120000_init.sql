-- GatePass prototype schema, RLS, and RPCs.
-- Ownership, QR rotation, payment state, and gate results only change through these functions.

create extension if not exists pgcrypto;

do $$ begin
  create type public.ticket_type as enum ('e_ticket', 'physical_uncollected', 'physical_in_hand');
exception when duplicate_object then null;
end $$;

do $$ begin
  create type public.ticket_status as enum (
    'registered', 'face_bound', 'listed', 'transfer_pending', 'owned', 'used', 'refunded'
  );
exception when duplicate_object then null;
end $$;

do $$ begin
  create type public.listing_status as enum ('active', 'reserved', 'locked', 'sold', 'cancelled');
exception when duplicate_object then null;
end $$;

do $$ begin
  create type public.transfer_status as enum ('pending', 'completed', 'expired', 'cancelled');
exception when duplicate_object then null;
end $$;

do $$ begin
  create type public.payment_status as enum ('held', 'released', 'refunded');
exception when duplicate_object then null;
end $$;

do $$ begin
  create type public.capture_kind as enum ('camera', 'demo');
exception when duplicate_object then null;
end $$;

do $$ begin
  create type public.gate_result as enum ('admitted', 'rejected');
exception when duplicate_object then null;
end $$;

create table if not exists public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  display_name text not null default '',
  face_enrolled boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.events (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  venue text not null,
  location text,
  starts_at timestamptz not null,
  photo_url text,
  primary_platform text not null default 'External',
  backup_face_entry boolean not null default false,
  face_value_hkd numeric(10, 2) not null default 0,
  created_at timestamptz not null default now()
);

create table if not exists public.tickets (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null references public.events (id) on delete restrict,
  owner_id uuid not null references public.profiles (id) on delete restrict,
  ticket_reference text not null,
  ticket_type public.ticket_type not null,
  status public.ticket_status not null default 'registered',
  section text not null default '',
  row_label text not null default '',
  seat text not null default '',
  source text not null default 'External',
  face_value_hkd numeric(10, 2) not null default 0,
  qr_token text not null default encode(gen_random_bytes(16), 'hex'),
  qr_generation integer not null default 1,
  event_name text not null,
  venue text not null,
  event_starts_at timestamptz not null,
  photo_url text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create unique index if not exists tickets_reference_unique
  on public.tickets (lower(ticket_reference));

create table if not exists public.face_bindings (
  id uuid primary key default gen_random_uuid(),
  ticket_id uuid not null references public.tickets (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  consent_at timestamptz not null default now(),
  capture_kind public.capture_kind not null,
  derived_reference text not null,
  created_at timestamptz not null default now()
);

create table if not exists public.listings (
  id uuid primary key default gen_random_uuid(),
  ticket_id uuid not null references public.tickets (id) on delete cascade,
  seller_id uuid not null references public.profiles (id) on delete restrict,
  seller_display_name text not null default '',
  price_hkd numeric(10, 2) not null check (price_hkd > 0),
  status public.listing_status not null default 'active',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create unique index if not exists listings_one_open
  on public.listings (ticket_id)
  where status in ('active', 'reserved', 'locked');

create table if not exists public.transfers (
  id uuid primary key default gen_random_uuid(),
  listing_id uuid not null references public.listings (id) on delete restrict,
  ticket_id uuid not null references public.tickets (id) on delete restrict,
  seller_id uuid not null references public.profiles (id) on delete restrict,
  buyer_id uuid not null references public.profiles (id) on delete restrict,
  seller_display_name text not null default '',
  buyer_display_name text not null default '',
  window_seconds integer,
  window_expires_at timestamptz,
  seller_face_verified_at timestamptz,
  buyer_face_verified_at timestamptz,
  seller_qr_at_start text not null,
  revoked_seller_qr text,
  buyer_qr_after text,
  status public.transfer_status not null default 'pending',
  created_at timestamptz not null default now(),
  completed_at timestamptz
);

create table if not exists public.payments (
  id uuid primary key default gen_random_uuid(),
  transfer_id uuid not null references public.transfers (id) on delete restrict,
  listing_id uuid not null references public.listings (id) on delete restrict,
  ticket_id uuid not null references public.tickets (id) on delete restrict,
  buyer_id uuid not null references public.profiles (id) on delete restrict,
  seller_id uuid not null references public.profiles (id) on delete restrict,
  ticket_price_hkd numeric(10, 2) not null,
  buyer_fee_hkd numeric(10, 2) not null default 30,
  seller_fee_hkd numeric(10, 2) not null default 0,
  status public.payment_status not null default 'held',
  held_until timestamptz not null,
  created_at timestamptz not null default now(),
  settled_at timestamptz
);

create table if not exists public.gate_scans (
  id uuid primary key default gen_random_uuid(),
  ticket_id uuid references public.tickets (id) on delete set null,
  presented_qr text not null,
  scanner_id uuid references public.profiles (id) on delete set null,
  result public.gate_result not null,
  reason text not null,
  face_check_passed boolean not null default false,
  created_at timestamptz not null default now()
);

-- Profile on sign-up
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, display_name)
  values (
    new.id,
    coalesce(nullif(new.raw_user_meta_data->>'display_name', ''), split_part(new.email, '@', 1), 'Fan')
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

create or replace function public.gp_touch_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists tickets_touch on public.tickets;
create trigger tickets_touch before update on public.tickets
  for each row execute function public.gp_touch_updated_at();

drop trigger if exists listings_touch on public.listings;
create trigger listings_touch before update on public.listings
  for each row execute function public.gp_touch_updated_at();

drop trigger if exists profiles_touch on public.profiles;
create trigger profiles_touch before update on public.profiles
  for each row execute function public.gp_touch_updated_at();

create or replace function public.gp_protect_profile()
returns trigger
language plpgsql
as $$
begin
  if current_user = 'authenticated' then
    new.id := old.id;
    new.face_enrolled := old.face_enrolled;
  end if;
  return new;
end;
$$;

drop trigger if exists profiles_protect on public.profiles;
create trigger profiles_protect before update on public.profiles
  for each row execute function public.gp_protect_profile();

-- Helpers
create or replace function public.gp_ticket_case(p_type public.ticket_type)
returns integer
language sql immutable
as $$
  select case p_type
    when 'e_ticket' then 1
    when 'physical_uncollected' then 2
    else 3
  end;
$$;

create or replace function public.gp_qr_payload(p_ticket_id uuid, p_token text)
returns text
language sql immutable
as $$
  select 'GP1.' || p_ticket_id::text || '.' || p_token;
$$;

create or replace function public.gp_require_user()
returns uuid
language plpgsql
volatile
as $$
declare
  uid uuid;
begin
  uid := auth.uid();
  if uid is null then
    raise exception 'Sign in required';
  end if;
  insert into public.profiles (id, display_name)
  values (uid, 'Fan')
  on conflict (id) do nothing;
  return uid;
end;
$$;

create or replace function public.gp_find_or_create_event(
  p_name text,
  p_venue text,
  p_starts_at timestamptz,
  p_source text,
  p_face_value numeric
)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  eid uuid;
begin
  select id into eid
  from public.events
  where lower(name) = lower(p_name)
    and lower(venue) = lower(p_venue)
    and starts_at = p_starts_at
  limit 1;

  if eid is null then
    insert into public.events (name, venue, starts_at, primary_platform, face_value_hkd, photo_url)
    values (p_name, p_venue, p_starts_at, coalesce(nullif(p_source, ''), 'External'), coalesce(p_face_value, 0), null)
    returning id into eid;
  end if;
  return eid;
end;
$$;

create or replace function public.gp_register_ticket(
  p_event_name text,
  p_venue text,
  p_starts_at timestamptz,
  p_section text,
  p_row text,
  p_seat text,
  p_ticket_type public.ticket_type,
  p_ticket_reference text,
  p_source text default 'External',
  p_face_value numeric default 0
)
returns public.tickets
language plpgsql
security definer
set search_path = public
as $$
declare
  uid uuid;
  eid uuid;
  rec public.tickets;
begin
  uid := public.gp_require_user();
  if length(trim(p_ticket_reference)) < 4 then
    raise exception 'Enter a ticket reference of at least 4 characters';
  end if;
  if exists (
    select 1 from public.tickets
    where lower(ticket_reference) = lower(trim(p_ticket_reference))
  ) then
    raise exception 'This ticket reference is already registered';
  end if;

  eid := public.gp_find_or_create_event(trim(p_event_name), trim(p_venue), p_starts_at, p_source, p_face_value);

  insert into public.tickets (
    event_id, owner_id, ticket_reference, ticket_type, status,
    section, row_label, seat, source, face_value_hkd,
    event_name, venue, event_starts_at, photo_url
  )
  select
    eid, uid, trim(p_ticket_reference), p_ticket_type, 'registered',
    trim(p_section), trim(p_row), trim(p_seat), coalesce(nullif(trim(p_source), ''), 'External'),
    coalesce(p_face_value, e.face_value_hkd),
    e.name, e.venue, e.starts_at, e.photo_url
  from public.events e
  where e.id = eid
  returning * into rec;

  return rec;
end;
$$;

create or replace function public.gp_bind_face(
  p_ticket_id uuid,
  p_consent boolean,
  p_capture_kind public.capture_kind,
  p_derived_reference text
)
returns public.tickets
language plpgsql
security definer
set search_path = public
as $$
declare
  uid uuid;
  rec public.tickets;
begin
  uid := public.gp_require_user();
  if p_consent is not true then
    raise exception 'Consent is required before a face bind';
  end if;
  if length(coalesce(p_derived_reference, '')) < 8 then
    raise exception 'Face capture did not produce a reference';
  end if;

  select * into rec from public.tickets where id = p_ticket_id;
  if rec.id is null then
    raise exception 'Ticket not found';
  end if;
  if rec.owner_id <> uid then
    raise exception 'Only the current owner can bind a face to this ticket';
  end if;
  if rec.status in ('used', 'refunded') then
    raise exception 'This ticket can no longer be bound';
  end if;

  insert into public.face_bindings (ticket_id, user_id, consent_at, capture_kind, derived_reference)
  values (p_ticket_id, uid, now(), p_capture_kind, p_derived_reference);

  update public.profiles set face_enrolled = true where id = uid;

  if rec.status = 'registered' then
    update public.tickets
    set status = 'face_bound',
        qr_token = encode(gen_random_bytes(16), 'hex'),
        qr_generation = rec.qr_generation + 1
    where id = p_ticket_id
    returning * into rec;
  else
    select * into rec from public.tickets where id = p_ticket_id;
  end if;

  return rec;
end;
$$;

create or replace function public.gp_list_ticket(
  p_ticket_id uuid,
  p_price_hkd numeric
)
returns public.listings
language plpgsql
security definer
set search_path = public
as $$
declare
  uid uuid;
  rec public.tickets;
  listing public.listings;
begin
  uid := public.gp_require_user();
  if p_price_hkd is null or p_price_hkd <= 0 then
    raise exception 'Set a listing price';
  end if;

  select * into rec from public.tickets where id = p_ticket_id for update;
  if rec.id is null then
    raise exception 'Ticket not found';
  end if;
  if rec.owner_id <> uid then
    raise exception 'Only the owner can list this ticket';
  end if;
  if rec.status not in ('face_bound', 'owned') then
    raise exception 'Only a face-bound ticket can be listed';
  end if;
  if rec.ticket_type = 'physical_uncollected' and rec.event_starts_at < now() + interval '72 hours' then
    raise exception 'Uncollected physical tickets cannot be listed inside 72 hours before the event';
  end if;

  insert into public.listings (ticket_id, seller_id, seller_display_name, price_hkd, status)
  values (
    p_ticket_id,
    uid,
    coalesce((select display_name from public.profiles where id = uid), 'Seller'),
    p_price_hkd,
    'active'
  )
  returning * into listing;

  update public.tickets set status = 'listed' where id = p_ticket_id;
  return listing;
end;
$$;

create or replace function public.gp_reserve_and_pay(p_listing_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  uid uuid;
  listing public.listings;
  rec public.tickets;
  xfer public.transfers;
  pay public.payments;
  window_secs integer;
  window_end timestamptz;
  listing_state public.listing_status;
begin
  uid := public.gp_require_user();

  select * into listing from public.listings where id = p_listing_id for update;
  if listing.id is null then
    raise exception 'Listing not found';
  end if;
  if listing.status <> 'active' then
    raise exception 'This listing is no longer available';
  end if;
  if listing.seller_id = uid then
    raise exception 'You cannot reserve your own listing';
  end if;

  select * into rec from public.tickets where id = listing.ticket_id for update;
  if rec.status <> 'listed' then
    raise exception 'This ticket is not listed';
  end if;

  window_secs := case when rec.ticket_type = 'physical_in_hand' then 15 * 60 else null end;
  window_end := case when window_secs is not null then now() + make_interval(secs => window_secs) else null end;
  listing_state := case when rec.ticket_type = 'physical_in_hand' then 'locked'::public.listing_status else 'reserved'::public.listing_status end;

  insert into public.transfers (
    listing_id, ticket_id, seller_id, buyer_id,
    seller_display_name, buyer_display_name,
    window_seconds, window_expires_at, seller_qr_at_start, status
  )
  values (
    listing.id, rec.id, listing.seller_id, uid,
    coalesce(listing.seller_display_name, 'Seller'),
    coalesce((select display_name from public.profiles where id = uid), 'Buyer'),
    window_secs, window_end, rec.qr_token, 'pending'
  )
  returning * into xfer;

  insert into public.payments (
    transfer_id, listing_id, ticket_id, buyer_id, seller_id,
    ticket_price_hkd, buyer_fee_hkd, seller_fee_hkd, status, held_until
  )
  values (
    xfer.id, listing.id, rec.id, uid, listing.seller_id,
    listing.price_hkd, 30, 0, 'held', rec.event_starts_at + interval '24 hours'
  )
  returning * into pay;

  update public.listings set status = listing_state where id = listing.id;
  update public.tickets set status = 'transfer_pending' where id = rec.id;

  return jsonb_build_object('transfer', to_jsonb(xfer), 'payment', to_jsonb(pay));
end;
$$;

create or replace function public.gp_complete_transfer_if_ready(p_transfer_id uuid)
returns public.transfers
language plpgsql
security definer
set search_path = public
as $$
declare
  xfer public.transfers;
  rec public.tickets;
  new_token text;
begin
  select * into xfer from public.transfers where id = p_transfer_id for update;
  if xfer.status <> 'pending' then
    return xfer;
  end if;
  if xfer.window_expires_at is not null and now() > xfer.window_expires_at then
    return xfer;
  end if;
  if xfer.seller_face_verified_at is null or xfer.buyer_face_verified_at is null then
    return xfer;
  end if;

  new_token := encode(gen_random_bytes(16), 'hex');
  select * into rec from public.tickets where id = xfer.ticket_id for update;

  update public.tickets
  set owner_id = xfer.buyer_id,
      status = 'owned',
      qr_token = new_token,
      qr_generation = rec.qr_generation + 1
  where id = rec.id;

  update public.listings set status = 'sold' where id = xfer.listing_id;

  update public.transfers
  set status = 'completed',
      completed_at = now(),
      revoked_seller_qr = xfer.seller_qr_at_start,
      buyer_qr_after = new_token
  where id = xfer.id
  returning * into xfer;

  return xfer;
end;
$$;

create or replace function public.gp_expire_transfer(p_transfer_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  uid uuid;
  xfer public.transfers;
begin
  uid := public.gp_require_user();
  select * into xfer from public.transfers where id = p_transfer_id for update;
  if xfer.id is null then
    raise exception 'Transfer not found';
  end if;
  if xfer.seller_id <> uid and xfer.buyer_id <> uid then
    raise exception 'Not a party to this transfer';
  end if;
  if xfer.status <> 'pending' then
    return jsonb_build_object('transfer', to_jsonb(xfer));
  end if;
  if xfer.window_expires_at is null or now() < xfer.window_expires_at then
    raise exception 'The 15-minute window has not expired yet';
  end if;

  update public.transfers set status = 'expired' where id = xfer.id returning * into xfer;
  update public.listings set status = 'cancelled' where id = xfer.listing_id;
  update public.tickets set status = 'face_bound' where id = xfer.ticket_id and status = 'transfer_pending';
  update public.payments
    set status = 'refunded', settled_at = now()
    where transfer_id = xfer.id and status = 'held';

  return jsonb_build_object('transfer', to_jsonb(xfer), 'payment_status', 'refunded');
end;
$$;

create or replace function public.gp_transfer_face_check(
  p_transfer_id uuid,
  p_consent boolean,
  p_capture_kind public.capture_kind,
  p_derived_reference text
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  uid uuid;
  xfer public.transfers;
  rec public.tickets;
  role text;
begin
  uid := public.gp_require_user();
  if p_consent is not true then
    raise exception 'Consent is required before a live face check';
  end if;
  if length(coalesce(p_derived_reference, '')) < 8 then
    raise exception 'Face capture did not produce a reference';
  end if;

  select * into xfer from public.transfers where id = p_transfer_id for update;
  if xfer.id is null then
    raise exception 'Transfer not found';
  end if;
  if xfer.status <> 'pending' then
    raise exception 'This transfer is no longer pending';
  end if;
  if xfer.window_expires_at is not null and now() > xfer.window_expires_at then
    update public.transfers set status = 'expired' where id = xfer.id returning * into xfer;
    update public.listings set status = 'cancelled' where id = xfer.listing_id;
    update public.tickets set status = 'face_bound' where id = xfer.ticket_id and status = 'transfer_pending';
    update public.payments
      set status = 'refunded', settled_at = now()
      where transfer_id = xfer.id and status = 'held';
    return jsonb_build_object(
      'role', case when uid = xfer.seller_id then 'seller' else 'buyer' end,
      'transfer', to_jsonb(xfer),
      'expired', true
    );
  end if;

  if uid = xfer.seller_id then
    role := 'seller';
  elsif uid = xfer.buyer_id then
    role := 'buyer';
  else
    raise exception 'Sign in as the seller or the buyer to complete this face check';
  end if;

  select * into rec from public.tickets where id = xfer.ticket_id;

  insert into public.face_bindings (ticket_id, user_id, consent_at, capture_kind, derived_reference)
  values (xfer.ticket_id, uid, now(), p_capture_kind, p_derived_reference);

  update public.profiles set face_enrolled = true where id = uid;

  if role = 'seller' then
    update public.transfers set seller_face_verified_at = now() where id = xfer.id;
  else
    update public.transfers set buyer_face_verified_at = now() where id = xfer.id;
  end if;

  xfer := public.gp_complete_transfer_if_ready(p_transfer_id);

  return jsonb_build_object('role', role, 'transfer', to_jsonb(xfer));
end;
$$;

create or replace function public.gp_gate_check(
  p_qr_payload text,
  p_consent boolean,
  p_capture_kind public.capture_kind,
  p_derived_reference text
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  uid uuid;
  parts text[];
  tid uuid;
  token text;
  rec public.tickets;
  reason text;
  admitted boolean := false;
  face_ok boolean := false;
begin
  uid := public.gp_require_user();
  parts := string_to_array(trim(p_qr_payload), '.');

  if p_consent is true and length(coalesce(p_derived_reference, '')) >= 8 then
    face_ok := true;
  end if;

  if array_length(parts, 1) < 3 or parts[1] <> 'GP1' then
    reason := 'This is not a GatePass QR.';
    insert into public.gate_scans (ticket_id, presented_qr, scanner_id, result, reason, face_check_passed)
    values (null, p_qr_payload, uid, 'rejected', reason, face_ok);
    return jsonb_build_object('result', 'rejected', 'reason', reason, 'face_check_passed', face_ok);
  end if;

  begin
    tid := parts[2]::uuid;
  exception when others then
    reason := 'This QR could not be read.';
    insert into public.gate_scans (ticket_id, presented_qr, scanner_id, result, reason, face_check_passed)
    values (null, p_qr_payload, uid, 'rejected', reason, face_ok);
    return jsonb_build_object('result', 'rejected', 'reason', reason, 'face_check_passed', face_ok);
  end;

  token := parts[3];
  select * into rec from public.tickets where id = tid;

  if rec.id is null then
    reason := 'No ticket matches this QR.';
  elsif not face_ok then
    reason := 'A live face check is required at the gate.';
  elsif rec.qr_token <> token then
    reason := 'This QR is a copy or belonged to a previous owner. Access was revoked.';
  elsif rec.status in ('registered') then
    reason := 'This ticket is not face-bound yet, so it cannot be used at the gate.';
  elsif rec.status in ('listed', 'transfer_pending') then
    reason := 'This ticket is paused while a resale is in progress.';
  elsif rec.status = 'used' then
    reason := 'This pass was already used at the gate.';
  elsif rec.status = 'refunded' then
    reason := 'This ticket was refunded and is not valid for entry.';
  elsif rec.status not in ('face_bound', 'owned') then
    reason := 'This ticket is not valid for entry.';
  else
    admitted := true;
    reason := 'Admitted. Face-bound owner matched the current QR.';
    update public.tickets set status = 'used' where id = rec.id;
  end if;

  insert into public.gate_scans (ticket_id, presented_qr, scanner_id, result, reason, face_check_passed)
  values (rec.id, p_qr_payload, uid, case when admitted then 'admitted'::public.gate_result else 'rejected'::public.gate_result end, reason, face_ok);

  if admitted then
    rec.status := 'used';
  end if;

  return jsonb_build_object(
    'result', case when admitted then 'admitted' else 'rejected' end,
    'reason', reason,
    'face_check_passed', face_ok,
    'ticket_id', rec.id,
    'status', rec.status
  );
end;
$$;

create or replace function public.gp_simulate_24h_after_show(p_ticket_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  uid uuid;
  rec public.tickets;
  pay public.payments;
  new_status public.payment_status;
begin
  uid := public.gp_require_user();
  select * into rec from public.tickets where id = p_ticket_id;
  if rec.id is null then
    raise exception 'Ticket not found';
  end if;

  select * into pay
  from public.payments
  where ticket_id = p_ticket_id
  order by created_at desc
  limit 1;

  if pay.id is null then
    raise exception 'No held payment for this ticket';
  end if;
  if pay.buyer_id <> uid and pay.seller_id <> uid then
    raise exception 'Only the buyer or seller can run this tester control';
  end if;
  if pay.status <> 'held' then
    return jsonb_build_object('payment', to_jsonb(pay), 'note', 'Payment already settled');
  end if;

  if rec.status = 'used' then
    new_status := 'released';
  else
    new_status := 'refunded';
    if rec.status <> 'used' and rec.owner_id = pay.buyer_id then
      update public.tickets set status = 'refunded' where id = rec.id and status <> 'used';
    end if;
  end if;

  update public.payments
  set status = new_status,
      held_until = now(),
      settled_at = now()
  where id = pay.id
  returning * into pay;

  return jsonb_build_object(
    'payment', to_jsonb(pay),
    'entry', rec.status,
    'note', case
      when new_status = 'released' then 'Entry succeeded. Seller payout released.'
      else 'Entry failed. Buyer refunded.'
    end
  );
end;
$$;

create or replace function public.gp_simulate_window_expiry(p_transfer_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  uid uuid;
  xfer public.transfers;
begin
  uid := public.gp_require_user();
  select * into xfer from public.transfers where id = p_transfer_id for update;
  if xfer.id is null then
    raise exception 'Transfer not found';
  end if;
  if xfer.seller_id <> uid and xfer.buyer_id <> uid then
    raise exception 'Not a party to this transfer';
  end if;
  if xfer.status <> 'pending' then
    return jsonb_build_object('transfer', to_jsonb(xfer));
  end if;

  update public.transfers
    set window_expires_at = now() - interval '1 second'
    where id = xfer.id;

  return public.gp_expire_transfer(p_transfer_id);
end;
$$;

-- RLS
alter table public.profiles enable row level security;
alter table public.events enable row level security;
alter table public.tickets enable row level security;
alter table public.face_bindings enable row level security;
alter table public.listings enable row level security;
alter table public.transfers enable row level security;
alter table public.payments enable row level security;
alter table public.gate_scans enable row level security;

revoke all on table public.profiles from anon, authenticated, public;
revoke all on table public.events from anon, authenticated, public;
revoke all on table public.tickets from anon, authenticated, public;
revoke all on table public.face_bindings from anon, authenticated, public;
revoke all on table public.listings from anon, authenticated, public;
revoke all on table public.transfers from anon, authenticated, public;
revoke all on table public.payments from anon, authenticated, public;
revoke all on table public.gate_scans from anon, authenticated, public;

grant select, update on table public.profiles to authenticated;
grant select on table public.events to authenticated;
grant select on table public.tickets to authenticated;
grant select on table public.face_bindings to authenticated;
grant select on table public.listings to authenticated;
grant select on table public.transfers to authenticated;
grant select on table public.payments to authenticated;
grant select on table public.gate_scans to authenticated;

drop policy if exists profiles_select on public.profiles;
create policy profiles_select on public.profiles
  for select to authenticated using (id = auth.uid());

drop policy if exists profiles_update on public.profiles;
create policy profiles_update on public.profiles
  for update to authenticated using (id = auth.uid()) with check (id = auth.uid());

drop policy if exists events_select on public.events;
create policy events_select on public.events
  for select to authenticated using (true);

drop policy if exists tickets_select on public.tickets;
create policy tickets_select on public.tickets
  for select to authenticated using (
    owner_id = auth.uid()
    or exists (
      select 1 from public.listings l
      where l.ticket_id = tickets.id
        and l.status in ('active', 'reserved', 'locked')
    )
    or exists (
      select 1 from public.transfers t
      where t.ticket_id = tickets.id
        and (t.seller_id = auth.uid() or t.buyer_id = auth.uid())
    )
  );

drop policy if exists face_bindings_select on public.face_bindings;
create policy face_bindings_select on public.face_bindings
  for select to authenticated using (user_id = auth.uid());

drop policy if exists listings_select on public.listings;
create policy listings_select on public.listings
  for select to authenticated using (
    status in ('active', 'reserved', 'locked')
    or seller_id = auth.uid()
    or exists (
      select 1 from public.transfers t
      where t.listing_id = listings.id and t.buyer_id = auth.uid()
    )
  );

drop policy if exists transfers_select on public.transfers;
create policy transfers_select on public.transfers
  for select to authenticated using (seller_id = auth.uid() or buyer_id = auth.uid());

drop policy if exists payments_select on public.payments;
create policy payments_select on public.payments
  for select to authenticated using (seller_id = auth.uid() or buyer_id = auth.uid());

drop policy if exists gate_scans_select on public.gate_scans;
create policy gate_scans_select on public.gate_scans
  for select to authenticated using (
    scanner_id = auth.uid()
    or exists (
      select 1 from public.tickets tk
      where tk.id = gate_scans.ticket_id and tk.owner_id = auth.uid()
    )
    or exists (
      select 1 from public.transfers t
      where t.ticket_id = gate_scans.ticket_id
        and (t.seller_id = auth.uid() or t.buyer_id = auth.uid())
    )
  );

grant execute on function public.gp_register_ticket(text, text, timestamptz, text, text, text, public.ticket_type, text, text, numeric) to authenticated;
grant execute on function public.gp_bind_face(uuid, boolean, public.capture_kind, text) to authenticated;
grant execute on function public.gp_list_ticket(uuid, numeric) to authenticated;
grant execute on function public.gp_reserve_and_pay(uuid) to authenticated;
grant execute on function public.gp_transfer_face_check(uuid, boolean, public.capture_kind, text) to authenticated;
grant execute on function public.gp_expire_transfer(uuid) to authenticated;
grant execute on function public.gp_gate_check(text, boolean, public.capture_kind, text) to authenticated;
grant execute on function public.gp_simulate_24h_after_show(uuid) to authenticated;
grant execute on function public.gp_simulate_window_expiry(uuid) to authenticated;

-- Catalog events testers can register against (future dates so the 72h cutoff can be shown).
insert into public.events (name, venue, location, starts_at, photo_url, primary_platform, backup_face_entry, face_value_hkd)
select * from (values
  ('Neon Harbour Live'::text, 'AsiaWorld–Arena'::text, 'Chek Lap Kok'::text, '2027-01-24 20:00:00+08'::timestamptz, 'https://images.unsplash.com/photo-1615040828700-db6eb9616c6f?auto=format&fit=crop&w=800&q=86'::text, 'Cityline'::text, true, 680::numeric),
  ('Harbour Lights', 'AsiaWorld–Expo', 'Chek Lap Kok', '2027-02-18 19:30:00+08', 'https://images.unsplash.com/photo-1499364615650-ec38552f4f34?auto=format&fit=crop&w=500&q=82', 'Cityline', false, 480),
  ('Mira Chen', 'Hong Kong Coliseum', 'Hung Hom', '2027-03-02 20:15:00+08', 'https://images.unsplash.com/photo-1546707012-c46675f12716?auto=format&fit=crop&w=500&q=82', 'URBTIX', true, 780),
  ('Afterglow', 'KITEC Music Zone', 'Kowloon Bay', '2027-03-14 20:00:00+08', 'https://images.unsplash.com/photo-1509824227185-9c5a01ceba0d?auto=format&fit=crop&w=500&q=82', 'HKTIX', false, 420),
  ('The Paper Kites', 'The Box, Freespace', 'West Kowloon', '2027-03-23 19:45:00+08', 'https://images.unsplash.com/photo-1574282775995-e87dc2a0c4fd?auto=format&fit=crop&w=500&q=82', 'URBTIX', true, 560),
  ('City Echoes', 'MacPherson Stadium', 'Mong Kok', '2027-04-06 20:15:00+08', 'https://images.unsplash.com/photo-1609800029525-b91fdea39774?auto=format&fit=crop&w=500&q=82', 'URBTIX', false, 380),
  ('Night & Day', 'Queen Elizabeth Stadium', 'Wan Chai', '2027-04-19 20:30:00+08', 'https://images.unsplash.com/photo-1429514513361-8fa32282fd5f?auto=format&fit=crop&w=500&q=82', 'HKTIX', true, 620)
) as seed(name, venue, location, starts_at, photo_url, primary_platform, backup_face_entry, face_value_hkd)
where not exists (select 1 from public.events e where e.name = seed.name and e.venue = seed.venue);
