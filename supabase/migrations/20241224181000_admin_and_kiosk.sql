-- Admin console RPCs and per-event kiosk links.
-- Events stay insertable from the Supabase SQL editor (Postgres bypasses RLS).

alter table public.profiles
  add column if not exists deactivated_at timestamptz;

create table if not exists public.kiosk_links (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null references public.events (id) on delete cascade,
  token_hash text not null unique,
  label text not null default '',
  created_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  expires_at timestamptz,
  revoked_at timestamptz
);

create index if not exists kiosk_links_event_idx on public.kiosk_links (event_id);

alter table public.kiosk_links enable row level security;
revoke all on table public.kiosk_links from anon, authenticated, public;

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
    else 'buyer'::public.account_role
  end;
  insert into public.profiles (id, display_name, role, is_demo)
  values (
    new.id,
    coalesce(nullif(new.raw_user_meta_data->>'display_name', ''), split_part(new.email, '@', 1), 'Fan'),
    assigned,
    false
  )
  on conflict (id) do nothing;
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
  frozen timestamptz;
begin
  uid := auth.uid();
  if uid is null then
    raise exception 'Sign in required';
  end if;
  insert into public.profiles (id, display_name, role)
  values (uid, 'Fan', 'buyer')
  on conflict (id) do nothing;
  select deactivated_at into frozen from public.profiles where id = uid;
  if frozen is not null then
    raise exception 'This account is deactivated';
  end if;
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
    raise exception 'This action is for the % party', p_needed;
  end if;
  return uid;
end;
$$;

create or replace function public.gp_require_admin()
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
  if found is distinct from 'admin'::public.account_role then
    raise exception 'Admin only';
  end if;
  return uid;
end;
$$;

create or replace function public.gp_kiosk_hash(p_token text)
returns text
language sql
immutable
as $$
  select encode(extensions.digest(convert_to(p_token, 'UTF8'), 'sha256'), 'hex');
$$;

create or replace function public.gp_admin_upsert_event(
  p_id uuid,
  p_name text,
  p_venue text,
  p_location text,
  p_starts_at timestamptz,
  p_photo_url text,
  p_primary_platform text,
  p_backup_face_entry boolean,
  p_face_value_hkd numeric
)
returns public.events
language plpgsql
security definer
set search_path = public
as $$
declare
  rec public.events;
begin
  perform public.gp_require_admin();
  if p_id is null then
    insert into public.events (
      name, venue, location, starts_at, photo_url, primary_platform, backup_face_entry, face_value_hkd
    ) values (
      trim(p_name), trim(p_venue), nullif(trim(p_location), ''), p_starts_at,
      nullif(trim(p_photo_url), ''), coalesce(nullif(trim(p_primary_platform), ''), 'External'),
      coalesce(p_backup_face_entry, false), coalesce(p_face_value_hkd, 0)
    )
    returning * into rec;
  else
    update public.events set
      name = trim(p_name),
      venue = trim(p_venue),
      location = nullif(trim(p_location), ''),
      starts_at = p_starts_at,
      photo_url = nullif(trim(p_photo_url), ''),
      primary_platform = coalesce(nullif(trim(p_primary_platform), ''), primary_platform),
      backup_face_entry = coalesce(p_backup_face_entry, backup_face_entry),
      face_value_hkd = coalesce(p_face_value_hkd, face_value_hkd)
    where id = p_id
    returning * into rec;
    if rec.id is null then
      raise exception 'Event not found';
    end if;
  end if;
  return rec;
end;
$$;

create or replace function public.gp_admin_mint_kiosk(p_event_id uuid, p_label text default '')
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  uid uuid;
  token text;
  rec public.kiosk_links;
begin
  uid := public.gp_require_admin();
  if not exists (select 1 from public.events where id = p_event_id) then
    raise exception 'Event not found';
  end if;
  token := encode(extensions.gen_random_bytes(24), 'hex');
  insert into public.kiosk_links (event_id, token_hash, label, created_by)
  values (p_event_id, public.gp_kiosk_hash(token), coalesce(trim(p_label), ''), uid)
  returning * into rec;
  return jsonb_build_object(
    'id', rec.id,
    'event_id', rec.event_id,
    'label', rec.label,
    'token', token,
    'created_at', rec.created_at
  );
end;
$$;

create or replace function public.gp_admin_revoke_kiosk(p_id uuid)
returns public.kiosk_links
language plpgsql
security definer
set search_path = public
as $$
declare
  rec public.kiosk_links;
begin
  perform public.gp_require_admin();
  update public.kiosk_links set revoked_at = now() where id = p_id and revoked_at is null
  returning * into rec;
  if rec.id is null then
    raise exception 'Kiosk link not found or already revoked';
  end if;
  return rec;
end;
$$;

create or replace function public.gp_admin_list_kiosk_links()
returns table (
  id uuid,
  event_id uuid,
  event_name text,
  label text,
  created_at timestamptz,
  expires_at timestamptz,
  revoked_at timestamptz
)
language plpgsql
security definer
set search_path = public
stable
as $$
begin
  perform public.gp_require_admin();
  return query
    select k.id, k.event_id, e.name, k.label, k.created_at, k.expires_at, k.revoked_at
    from public.kiosk_links k
    join public.events e on e.id = k.event_id
    order by k.created_at desc;
end;
$$;

create or replace function public.gp_resolve_kiosk(p_token text)
returns jsonb
language plpgsql
security definer
set search_path = public
stable
as $$
declare
  rec public.kiosk_links;
  ev public.events;
begin
  if length(coalesce(p_token, '')) < 16 then
    raise exception 'This kiosk link is not valid';
  end if;
  select * into rec from public.kiosk_links
  where token_hash = public.gp_kiosk_hash(trim(p_token));
  if rec.id is null or rec.revoked_at is not null then
    raise exception 'This kiosk link is not valid';
  end if;
  if rec.expires_at is not null and rec.expires_at < now() then
    raise exception 'This kiosk link has expired';
  end if;
  select * into ev from public.events where id = rec.event_id;
  return jsonb_build_object(
    'event_id', ev.id,
    'event_name', ev.name,
    'venue', ev.venue,
    'starts_at', ev.starts_at
  );
end;
$$;

create or replace function public.gp_admin_list_users()
returns table (
  id uuid,
  display_name text,
  role public.account_role,
  is_demo boolean,
  face_enrolled boolean,
  deactivated_at timestamptz,
  created_at timestamptz
)
language plpgsql
security definer
set search_path = public
stable
as $$
begin
  perform public.gp_require_admin();
  return query
    select p.id, p.display_name, p.role, p.is_demo, p.face_enrolled, p.deactivated_at, p.created_at
    from public.profiles p
    order by p.created_at desc;
end;
$$;

create or replace function public.gp_admin_set_user_active(p_user_id uuid, p_active boolean)
returns public.profiles
language plpgsql
security definer
set search_path = public
as $$
declare
  uid uuid;
  rec public.profiles;
begin
  uid := public.gp_require_admin();
  if p_user_id = uid then
    raise exception 'You cannot deactivate your own admin account';
  end if;
  update public.profiles
  set deactivated_at = case when p_active then null else now() end
  where id = p_user_id
  returning * into rec;
  if rec.id is null then
    raise exception 'User not found';
  end if;
  return rec;
end;
$$;

create or replace function public.gp_admin_list_tickets()
returns setof public.tickets
language plpgsql
security definer
set search_path = public
stable
as $$
begin
  perform public.gp_require_admin();
  return query select * from public.tickets order by created_at desc limit 200;
end;
$$;

create or replace function public.gp_admin_revoke_ticket(p_ticket_id uuid)
returns public.tickets
language plpgsql
security definer
set search_path = public
as $$
declare
  rec public.tickets;
begin
  perform public.gp_require_admin();
  update public.tickets
  set
    qr_token = public.gp_new_qr_token(),
    qr_generation = qr_generation + 1,
    status = case when status in ('used', 'refunded') then status else 'used' end
  where id = p_ticket_id
  returning * into rec;
  if rec.id is null then
    raise exception 'Ticket not found';
  end if;
  return rec;
end;
$$;

create or replace function public.gp_admin_list_listings()
returns setof public.listings
language plpgsql
security definer
set search_path = public
stable
as $$
begin
  perform public.gp_require_admin();
  return query select * from public.listings order by created_at desc limit 200;
end;
$$;

create or replace function public.gp_admin_cancel_listing(p_listing_id uuid)
returns public.listings
language plpgsql
security definer
set search_path = public
as $$
declare
  rec public.listings;
begin
  perform public.gp_require_admin();
  update public.listings
  set status = 'cancelled', updated_at = now()
  where id = p_listing_id
  returning * into rec;
  if rec.id is null then
    raise exception 'Listing not found';
  end if;
  update public.tickets set status = 'face_bound'
  where id = rec.ticket_id and status = 'listed';
  return rec;
end;
$$;

create or replace function public.gp_admin_list_payments()
returns setof public.payments
language plpgsql
security definer
set search_path = public
stable
as $$
begin
  perform public.gp_require_admin();
  return query select * from public.payments order by created_at desc limit 200;
end;
$$;

create or replace function public.gp_admin_set_payment(p_payment_id uuid, p_status public.payment_status)
returns public.payments
language plpgsql
security definer
set search_path = public
as $$
declare
  rec public.payments;
begin
  perform public.gp_require_admin();
  if p_status not in ('released', 'refunded') then
    raise exception 'Admin can only release or refund a held payment';
  end if;
  update public.payments
  set status = p_status, settled_at = now()
  where id = p_payment_id
  returning * into rec;
  if rec.id is null then
    raise exception 'Payment not found';
  end if;
  return rec;
end;
$$;

create or replace function public.gp_admin_list_scans()
returns setof public.gate_scans
language plpgsql
security definer
set search_path = public
stable
as $$
begin
  perform public.gp_require_admin();
  return query select * from public.gate_scans order by created_at desc limit 200;
end;
$$;

drop function if exists public.gp_gate_check(text, boolean, public.capture_kind, text);

-- Seller register / bind / list; buyer pay. Gate staff or a valid event kiosk token at the gate.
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

create or replace function public.gp_gate_check(
  p_qr_payload text,
  p_consent boolean,
  p_capture_kind public.capture_kind,
  p_derived_reference text,
  p_kiosk_token text default null
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  uid uuid;
  kiosk jsonb;
  kiosk_event uuid;
  parts text[];
  tid uuid;
  token text;
  rec public.tickets;
  reason text;
  admitted boolean := false;
  face_ok boolean := false;
begin
  kiosk_event := null;
  if p_kiosk_token is not null and length(trim(p_kiosk_token)) > 0 then
    kiosk := public.gp_resolve_kiosk(p_kiosk_token);
    kiosk_event := (kiosk->>'event_id')::uuid;
    uid := auth.uid();
  else
    uid := public.gp_require_role('gate_staff');
  end if;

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
  elsif kiosk_event is not null and rec.event_id is distinct from kiosk_event then
    reason := 'This kiosk is for a different event.';
    face_ok := false;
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

grant execute on function public.gp_require_admin() to authenticated;
grant execute on function public.gp_admin_upsert_event(uuid, text, text, text, timestamptz, text, text, boolean, numeric) to authenticated;
grant execute on function public.gp_admin_mint_kiosk(uuid, text) to authenticated;
grant execute on function public.gp_admin_revoke_kiosk(uuid) to authenticated;
grant execute on function public.gp_admin_list_kiosk_links() to authenticated;
grant execute on function public.gp_admin_list_users() to authenticated;
grant execute on function public.gp_admin_set_user_active(uuid, boolean) to authenticated;
grant execute on function public.gp_admin_list_tickets() to authenticated;
grant execute on function public.gp_admin_revoke_ticket(uuid) to authenticated;
grant execute on function public.gp_admin_list_listings() to authenticated;
grant execute on function public.gp_admin_cancel_listing(uuid) to authenticated;
grant execute on function public.gp_admin_list_payments() to authenticated;
grant execute on function public.gp_admin_set_payment(uuid, public.payment_status) to authenticated;
grant execute on function public.gp_admin_list_scans() to authenticated;
grant execute on function public.gp_resolve_kiosk(text) to anon, authenticated;
grant execute on function public.gp_gate_check(text, boolean, public.capture_kind, text, text) to anon, authenticated;
grant execute on function public.gp_kiosk_hash(text) to authenticated;

notify pgrst, 'reload schema';
