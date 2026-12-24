-- Fan actions are open to every signed-in user. Gate check stays the venue kiosk.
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
  if p_needed = 'gate_staff' then
    select role into found from public.profiles where id = uid;
    if found is distinct from 'gate_staff' then
      raise exception 'Gate check is the venue kiosk';
    end if;
  end if;
  return uid;
end;
$$;
