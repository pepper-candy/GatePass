-- SFace signatures, cosine recheck, and review still metadata (bytes live on R2).

alter table public.face_bindings
  add column if not exists embedding real[];

create table if not exists public.face_reviews (
  id uuid primary key default gen_random_uuid(),
  ticket_id uuid references public.tickets (id) on delete set null,
  event_id uuid references public.events (id) on delete set null,
  user_id uuid references public.profiles (id) on delete set null,
  capture_kind public.capture_kind not null default 'camera',
  outcome text not null check (outcome in ('pass', 'fail')),
  purpose text not null default 'gate',
  r2_prefix text not null,
  created_at timestamptz not null default now(),
  delete_after timestamptz
);

create index if not exists face_reviews_created_idx on public.face_reviews (created_at desc);

alter table public.face_reviews enable row level security;
revoke all on table public.face_reviews from anon, authenticated, public;

create or replace function public.gp_embedding_cosine(a real[], b real[])
returns double precision
language sql
immutable
as $$
  select case
    when a is null or b is null then 0::double precision
    when coalesce(array_length(a, 1), 0) < 8 or array_length(a, 1) is distinct from array_length(b, 1) then 0::double precision
    else (
      select coalesce(sum(x::double precision * y::double precision), 0)
      from unnest(a, b) as t(x, y)
    )
  end;
$$;

create or replace function public.gp_bound_embedding(p_ticket_id uuid, p_user_id uuid)
returns real[]
language sql
stable
as $$
  select embedding
  from public.face_bindings
  where ticket_id = p_ticket_id
    and user_id = p_user_id
    and embedding is not null
    and array_length(embedding, 1) >= 8
  order by created_at desc
  limit 1;
$$;

create or replace function public.gp_face_ok(
  p_ticket_id uuid,
  p_user_id uuid,
  p_embedding real[],
  p_capture_kind public.capture_kind,
  p_require_match boolean
)
returns boolean
language plpgsql
stable
as $$
declare
  demo boolean := false;
  bound real[];
  score double precision;
begin
  select is_demo into demo from public.profiles where id = p_user_id;
  if p_capture_kind = 'demo' then
    return coalesce(demo, false);
  end if;
  if coalesce(array_length(p_embedding, 1), 0) < 8 then
    return false;
  end if;
  if not p_require_match then
    return true;
  end if;
  if coalesce(demo, false) then
    return true;
  end if;
  bound := public.gp_bound_embedding(p_ticket_id, p_user_id);
  if bound is null then
    return false;
  end if;
  score := public.gp_embedding_cosine(bound, p_embedding);
  return score >= 0.36;
end;
$$;

create or replace function public.gp_create_face_review(
  p_ticket_id uuid,
  p_event_id uuid,
  p_capture_kind public.capture_kind,
  p_outcome text,
  p_purpose text
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  uid uuid;
  rec public.face_reviews;
  ev timestamptz;
begin
  uid := auth.uid();
  if p_outcome not in ('pass', 'fail') then
    raise exception 'Invalid review outcome';
  end if;
  select starts_at into ev from public.events where id = p_event_id;
  insert into public.face_reviews (
    ticket_id, event_id, user_id, capture_kind, outcome, purpose, r2_prefix, delete_after
  ) values (
    p_ticket_id,
    p_event_id,
    uid,
    coalesce(p_capture_kind, 'camera'),
    p_outcome,
    coalesce(nullif(trim(p_purpose), ''), 'check'),
    '',
    coalesce(ev, now()) + interval '14 days'
  )
  returning * into rec;
  update public.face_reviews
  set r2_prefix = 'reviews/' || rec.id::text || '/'
  where id = rec.id
  returning * into rec;
  return jsonb_build_object('id', rec.id, 'r2_prefix', rec.r2_prefix);
end;
$$;

create or replace function public.gp_admin_list_reviews()
returns setof public.face_reviews
language plpgsql
security definer
set search_path = public
stable
as $$
begin
  perform public.gp_require_admin();
  return query select * from public.face_reviews order by created_at desc limit 200;
end;
$$;

drop function if exists public.gp_bind_face(uuid, boolean, public.capture_kind, text);

create or replace function public.gp_bind_face(
  p_ticket_id uuid,
  p_consent boolean,
  p_capture_kind public.capture_kind,
  p_derived_reference text,
  p_embedding real[] default null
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
  if not public.gp_face_ok(p_ticket_id, uid, p_embedding, p_capture_kind, false) then
    raise exception 'Face capture did not produce a signature';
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

  insert into public.face_bindings (ticket_id, user_id, consent_at, capture_kind, derived_reference, embedding)
  values (
    p_ticket_id,
    uid,
    now(),
    p_capture_kind,
    coalesce(nullif(p_derived_reference, ''), 'sface'),
    p_embedding
  );

  update public.profiles set face_enrolled = true where id = uid;

  if rec.status = 'registered' then
    update public.tickets
    set status = 'face_bound',
        qr_token = public.gp_new_qr_token(),
        qr_generation = rec.qr_generation + 1
    where id = p_ticket_id
    returning * into rec;
  else
    select * into rec from public.tickets where id = p_ticket_id;
  end if;

  return rec;
end;
$$;

drop function if exists public.gp_transfer_face_check(uuid, boolean, public.capture_kind, text);

create or replace function public.gp_transfer_face_check(
  p_transfer_id uuid,
  p_consent boolean,
  p_capture_kind public.capture_kind,
  p_derived_reference text,
  p_embedding real[] default null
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

  if side = 'seller' then
    if not public.gp_face_ok(xfer.ticket_id, uid, p_embedding, p_capture_kind, true) then
      raise exception 'Face did not match the bound seller';
    end if;
  else
    if not public.gp_face_ok(xfer.ticket_id, uid, p_embedding, p_capture_kind, false) then
      raise exception 'Face capture did not produce a signature';
    end if;
  end if;

  insert into public.face_bindings (ticket_id, user_id, consent_at, capture_kind, derived_reference, embedding)
  values (
    xfer.ticket_id,
    uid,
    now(),
    p_capture_kind,
    coalesce(nullif(p_derived_reference, ''), 'sface'),
    p_embedding
  );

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

drop function if exists public.gp_gate_check(text, boolean, public.capture_kind, text);
drop function if exists public.gp_gate_check(text, boolean, public.capture_kind, text, text);

create or replace function public.gp_gate_check(
  p_qr_payload text,
  p_consent boolean,
  p_capture_kind public.capture_kind,
  p_derived_reference text,
  p_kiosk_token text default null,
  p_embedding real[] default null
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

  if array_length(parts, 1) < 3 or parts[1] <> 'GP1' then
    reason := 'This is not a GatePass QR.';
    insert into public.gate_scans (ticket_id, presented_qr, scanner_id, result, reason, face_check_passed)
    values (null, p_qr_payload, uid, 'rejected', reason, false);
    return jsonb_build_object('result', 'rejected', 'reason', reason, 'face_check_passed', false);
  end if;

  begin
    tid := parts[2]::uuid;
  exception when others then
    reason := 'This QR could not be read.';
    insert into public.gate_scans (ticket_id, presented_qr, scanner_id, result, reason, face_check_passed)
    values (null, p_qr_payload, uid, 'rejected', reason, false);
    return jsonb_build_object('result', 'rejected', 'reason', reason, 'face_check_passed', false);
  end;

  token := parts[3];
  select * into rec from public.tickets where id = tid;

  if rec.id is null then
    reason := 'No ticket matches this QR.';
  elsif kiosk_event is not null and rec.event_id is distinct from kiosk_event then
    reason := 'This kiosk is for a different event.';
  elsif p_consent is not true then
    reason := 'A live face check is required at the gate.';
  elsif rec.id is not null and not public.gp_face_ok(rec.id, rec.owner_id, p_embedding, p_capture_kind, true) then
    reason := 'Face did not match the current owner.';
    face_ok := false;
  elsif rec.qr_token <> token then
    reason := 'This QR is a copy or belonged to a previous owner. Access was revoked.';
    face_ok := true;
  elsif rec.status in ('registered') then
    reason := 'This ticket is not face-bound yet, so it cannot be used at the gate.';
    face_ok := true;
  elsif rec.status in ('listed', 'transfer_pending') then
    reason := 'This ticket is paused while a resale is in progress.';
    face_ok := true;
  elsif rec.status = 'used' then
    reason := 'This pass was already used at the gate.';
    face_ok := true;
  elsif rec.status = 'refunded' then
    reason := 'This ticket was refunded and is not valid for entry.';
    face_ok := true;
  elsif rec.status not in ('face_bound', 'owned') then
    reason := 'This ticket is not valid for entry.';
    face_ok := true;
  else
    face_ok := true;
    admitted := true;
    reason := 'Admitted. Face-bound owner matched the current QR.';
    update public.tickets set status = 'used' where id = rec.id;
  end if;

  if rec.id is not null and public.gp_face_ok(rec.id, rec.owner_id, p_embedding, p_capture_kind, true) then
    if reason is distinct from 'Face did not match the current owner.' then
      face_ok := true;
    end if;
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

grant execute on function public.gp_bind_face(uuid, boolean, public.capture_kind, text, real[]) to authenticated;
grant execute on function public.gp_transfer_face_check(uuid, boolean, public.capture_kind, text, real[]) to authenticated;
grant execute on function public.gp_gate_check(text, boolean, public.capture_kind, text, text, real[]) to anon, authenticated;
grant execute on function public.gp_create_face_review(uuid, uuid, public.capture_kind, text, text) to anon, authenticated;
grant execute on function public.gp_admin_list_reviews() to authenticated;

notify pgrst, 'reload schema';
