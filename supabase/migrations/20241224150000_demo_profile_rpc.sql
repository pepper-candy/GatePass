-- Allow demo-session (service role) to mark shared demo profiles after Auth users exist.
create or replace function public.gp_mark_demo_profile(
  p_id uuid,
  p_name text,
  p_role public.account_role
)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, display_name, role, is_demo)
  values (p_id, p_name, p_role, true)
  on conflict (id) do update
    set display_name = excluded.display_name,
        role = excluded.role,
        is_demo = true;
end;
$$;

revoke all on function public.gp_mark_demo_profile(uuid, text, public.account_role) from public, anon, authenticated;
grant execute on function public.gp_mark_demo_profile(uuid, text, public.account_role) to service_role;
grant all on all tables in schema public to service_role;

notify pgrst, 'reload schema';
