-- Hosted Postgres keeps pgcrypto in the extensions schema.
-- SECURITY DEFINER RPCs with search_path = public cannot see gen_random_bytes.

create schema if not exists extensions;
create extension if not exists pgcrypto with schema extensions;

create or replace function public.gp_new_qr_token()
returns text
language sql
volatile
set search_path = public, extensions
as $$
  select encode(gen_random_bytes(16), 'hex');
$$;

alter table public.tickets
  alter column qr_token set default public.gp_new_qr_token();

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

  new_token := public.gp_new_qr_token();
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
