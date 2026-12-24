-- Review auth, kiosk-scoped stills, freeze deactivated_at for the signed-in user.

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
    new.deactivated_at := old.deactivated_at;
  end if;
  return new;
end;
$$;

drop function if exists public.gp_create_face_review(uuid, uuid, public.capture_kind, text, text);

create or replace function public.gp_create_face_review(
  p_ticket_id uuid,
  p_event_id uuid,
  p_capture_kind public.capture_kind,
  p_outcome text,
  p_purpose text,
  p_kiosk_token text default null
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
  kiosk jsonb;
  kiosk_event uuid;
  ticket_event uuid;
begin
  if p_outcome not in ('pass', 'fail') then
    raise exception 'Invalid review outcome';
  end if;

  uid := auth.uid();
  kiosk_event := null;

  if p_kiosk_token is not null and length(trim(p_kiosk_token)) > 0 then
    kiosk := public.gp_resolve_kiosk(p_kiosk_token);
    kiosk_event := (kiosk->>'event_id')::uuid;
  elsif uid is null then
    raise exception 'Sign in required';
  else
    perform public.gp_require_user();
  end if;

  if p_ticket_id is not null then
    select event_id into ticket_event from public.tickets where id = p_ticket_id;
  end if;

  if kiosk_event is not null then
    if p_event_id is not null and p_event_id is distinct from kiosk_event then
      raise exception 'This kiosk is for a different event';
    end if;
    if ticket_event is not null and ticket_event is distinct from kiosk_event then
      raise exception 'This kiosk is for a different event';
    end if;
  end if;

  select starts_at into ev from public.events
  where id = coalesce(kiosk_event, p_event_id, ticket_event);

  insert into public.face_reviews (
    ticket_id, event_id, user_id, capture_kind, outcome, purpose, r2_prefix, delete_after
  ) values (
    p_ticket_id,
    coalesce(kiosk_event, p_event_id, ticket_event),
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

grant execute on function public.gp_create_face_review(uuid, uuid, public.capture_kind, text, text, text) to anon, authenticated;

notify pgrst, 'reload schema';
