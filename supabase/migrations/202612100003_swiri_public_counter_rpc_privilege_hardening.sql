-- Public access counter is intentionally callable by anonymous visitors only.
revoke execute on function public.swiri_register_public_access(uuid) from authenticated, service_role;
grant execute on function public.swiri_register_public_access(uuid) to anon;
