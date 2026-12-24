-- Admin list RPCs call gp_require_admin → gp_require_user, which may INSERT a
-- profile. STABLE runs in a read-only snapshot, which produced:
-- "cannot execute INSERT in a read-only transaction" on every admin console load.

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
  select deactivated_at into frozen from public.profiles where id = uid;
  if not found then
    insert into public.profiles (id, display_name, role)
    values (uid, 'Fan', 'buyer')
    on conflict (id) do nothing;
    select deactivated_at into frozen from public.profiles where id = uid;
  end if;
  if frozen is not null then
    raise exception 'This account is deactivated';
  end if;
  return uid;
end;
$$;

alter function public.gp_admin_list_kiosk_links() volatile;
alter function public.gp_admin_list_users() volatile;
alter function public.gp_admin_list_tickets() volatile;
alter function public.gp_admin_list_listings() volatile;
alter function public.gp_admin_list_payments() volatile;
alter function public.gp_admin_list_scans() volatile;
alter function public.gp_admin_list_reviews() volatile;
