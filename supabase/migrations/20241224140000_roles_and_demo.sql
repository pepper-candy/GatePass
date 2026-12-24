-- Roles, immutable profile fields, RPC guards, shared demo parties, gate-staff scan history.

do $$ begin
  create type public.account_role as enum ('seller', 'buyer', 'gate_staff');
exception when duplicate_object then null;
end $$;

alter table public.profiles
  add column if not exists role public.account_role not null default 'buyer';

alter table public.profiles
  add column if not exists is_demo boolean not null default false;

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  assigned public.account_role;
begin
  assigned := case new.raw_user_meta_data->>'role'
    when 'seller' then 'seller'::public.account_role
    when 'gate_staff' then 'gate_staff'::public.account_role
    else 'buyer'::public.account_role
  end;
  insert into public.profiles (id, display_name, role, is_demo)
  values (
    new.id,
    coalesce(nullif(new.raw_user_meta_data->>'display_name', ''), split_part(new.email, '@', 1), 'Fan'),
    assigned,
    coalesce((new.raw_user_meta_data->>'is_demo')::boolean, false)
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

create or replace function public.gp_protect_profile()
returns trigger
language plpgsql
as $$
begin
  if current_user = 'authenticated' then
    new.id := old.id;
    new.face_enrolled := old.face_enrolled;
    new.role := old.role;
    new.is_demo := old.is_demo;
  end if;
  return new;
end;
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
  insert into public.profiles (id, display_name, role)
  values (uid, 'Fan', 'buyer')
  on conflict (id) do nothing;
  return uid;
end;
$$;

create or replace function public.gp_require_role(p_needed public.account_role)
returns uuid
language plpgsql
volatile
as $$
declare
  uid uuid;
  found public.account_role;
begin
  uid := public.gp_require_user();
  select role into found from public.profiles where id = uid;
  if found is distinct from p_needed then
    raise exception 'This action is only for the % role', p_needed;
  end if;
  return uid;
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
  uid := public.gp_require_role('seller');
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
  uid := public.gp_require_role('seller');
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
  uid := public.gp_require_role('seller');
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
  uid := public.gp_require_role('buyer');

  select * into listing from public.listings where id = p_listing_id for update;
  if listing.id is null then
    raise exception 'Listing not found';
  end if;
  if listing.status <> 'active' then
    raise exception 'This listing is no longer available';
  end if;
  if listing.seller_id = uid then
    raise exception 'A resale needs two parties. You cannot act as both seller and buyer.';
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
  side text;
  my_role public.account_role;
begin
  uid := public.gp_require_user();
  select role into my_role from public.profiles where id = uid;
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
    side := 'seller';
    if my_role is distinct from 'seller' then
      raise exception 'Only the seller party can complete the seller face check';
    end if;
  elsif uid = xfer.buyer_id then
    side := 'buyer';
    if my_role is distinct from 'buyer' then
      raise exception 'Only the buyer party can complete the buyer face check';
    end if;
  else
    raise exception 'This account is not a party to this transfer';
  end if;

  select * into rec from public.tickets where id = xfer.ticket_id;

  insert into public.face_bindings (ticket_id, user_id, consent_at, capture_kind, derived_reference)
  values (xfer.ticket_id, uid, now(), p_capture_kind, p_derived_reference);

  update public.profiles set face_enrolled = true where id = uid;

  if side = 'seller' then
    update public.transfers set seller_face_verified_at = now() where id = xfer.id;
  else
    update public.transfers set buyer_face_verified_at = now() where id = xfer.id;
  end if;

  xfer := public.gp_complete_transfer_if_ready(p_transfer_id);

  return jsonb_build_object('role', side, 'transfer', to_jsonb(xfer));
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
  uid := public.gp_require_role('gate_staff');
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

drop policy if exists gate_scans_select on public.gate_scans;
create policy gate_scans_select on public.gate_scans
  for select to authenticated using (
    scanner_id = auth.uid()
    or exists (
      select 1 from public.profiles p
      where p.id = auth.uid() and p.role = 'gate_staff'
    )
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

-- Shared demo parties. Login is via the demo-session Edge Function, not the browser.
create or replace function public.gp_seed_demo_user(
  p_id uuid,
  p_email text,
  p_name text,
  p_role public.account_role
)
returns void
language plpgsql
security definer
set search_path = public, auth
as $$
begin
  if not exists (select 1 from auth.users where id = p_id) then
    insert into auth.users (
      instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
      raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
      confirmation_token, email_change, email_change_token_new, recovery_token
    ) values (
      '00000000-0000-0000-0000-000000000000',
      p_id,
      'authenticated',
      'authenticated',
      p_email,
      crypt(gen_random_uuid()::text, gen_salt('bf')),
      now(),
      '{"provider":"email","providers":["email"]}'::jsonb,
      jsonb_build_object('display_name', p_name, 'role', p_role::text, 'is_demo', true),
      now(),
      now(),
      '',
      '',
      '',
      ''
    );
  end if;

  if not exists (select 1 from auth.identities where user_id = p_id and provider = 'email') then
    insert into auth.identities (
      id, user_id, identity_data, provider, provider_id, last_sign_in_at, created_at, updated_at
    ) values (
      gen_random_uuid(),
      p_id,
      jsonb_build_object('sub', p_id::text, 'email', p_email),
      'email',
      p_id::text,
      now(),
      now(),
      now()
    );
  end if;

  insert into public.profiles (id, display_name, role, is_demo)
  values (p_id, p_name, p_role, true)
  on conflict (id) do update
    set display_name = excluded.display_name,
        role = excluded.role,
        is_demo = true;
end;
$$;

select public.gp_seed_demo_user(
  'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaa1',
  'demo-seller@gatepass.demo',
  'Demo seller',
  'seller'
);
select public.gp_seed_demo_user(
  'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaa2',
  'demo-buyer@gatepass.demo',
  'Demo buyer',
  'buyer'
);
select public.gp_seed_demo_user(
  'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaa3',
  'demo-gate@gatepass.demo',
  'Demo gate staff',
  'gate_staff'
);

revoke all on function public.gp_seed_demo_user(uuid, text, text, public.account_role) from public, anon, authenticated;
grant execute on function public.gp_require_role(public.account_role) to authenticated;
