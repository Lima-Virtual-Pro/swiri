-- SWIRI 3.5 security, public counter rate limit, and query indexes
create table if not exists public.swiri_public_rate_limits (
  ip_hash text primary key,
  window_started_at timestamptz not null default now(),
  request_count integer not null default 0 check (request_count >= 0),
  updated_at timestamptz not null default now()
);
alter table public.swiri_public_rate_limits enable row level security;
drop policy if exists swiri_public_rate_limits_deny_client on public.swiri_public_rate_limits;
create policy swiri_public_rate_limits_deny_client on public.swiri_public_rate_limits
 for all to anon, authenticated using (false) with check (false);
revoke all on public.swiri_public_rate_limits from public, anon, authenticated;
grant all on public.swiri_public_rate_limits to service_role;

create or replace function public.swiri_public_counter_consume(p_ip_hash text,p_limit integer default 30)
returns boolean language plpgsql security definer set search_path=''
as $$
declare v_count integer;
begin
 if p_ip_hash is null or length(p_ip_hash)<32 or length(p_ip_hash)>128 then raise exception 'ip_hash inválido'; end if;
 if p_limit is null or p_limit<1 or p_limit>120 then raise exception 'limite inválido'; end if;
 insert into public.swiri_public_rate_limits(ip_hash,window_started_at,request_count,updated_at)
 values(p_ip_hash,now(),1,now())
 on conflict(ip_hash) do update set
  window_started_at=case when public.swiri_public_rate_limits.window_started_at < now()-interval '1 minute' then now() else public.swiri_public_rate_limits.window_started_at end,
  request_count=case when public.swiri_public_rate_limits.window_started_at < now()-interval '1 minute' then 1 else public.swiri_public_rate_limits.request_count+1 end,
  updated_at=now()
 returning request_count into v_count;
 return v_count<=p_limit;
end;
$$;
revoke all on function public.swiri_public_counter_consume(text,integer) from public,anon,authenticated;
grant execute on function public.swiri_public_counter_consume(text,integer) to service_role;

drop policy if exists swiri_integration_credentials_deny_client on public.swiri_integration_credentials;
create policy swiri_integration_credentials_deny_client on public.swiri_integration_credentials
 for all to anon, authenticated using (false) with check (false);
revoke all on public.swiri_integration_credentials from public,anon,authenticated;
grant all on public.swiri_integration_credentials to service_role;

drop policy if exists swiri_public_access_counter_deny_client on public.swiri_public_access_counter;
create policy swiri_public_access_counter_deny_client on public.swiri_public_access_counter
 for all to anon, authenticated using (false) with check (false);
drop policy if exists swiri_public_access_visitors_deny_client on public.swiri_public_access_visitors;
create policy swiri_public_access_visitors_deny_client on public.swiri_public_access_visitors
 for all to anon, authenticated using (false) with check (false);
revoke all on function public.swiri_register_public_access(uuid) from public,anon,authenticated;
grant execute on function public.swiri_register_public_access(uuid) to service_role;

create index if not exists swiri_asset_dependencies_target_idx on public.swiri_asset_dependencies(target_asset_id);
create index if not exists swiri_asset_dependencies_source_fk_idx on public.swiri_asset_dependencies(source_asset_id);
create index if not exists swiri_behavior_observations_event_idx on public.swiri_behavior_observations(telemetry_event_id);
comment on table public.swiri_public_rate_limits is 'Internal per-IP rate limit for public SWIRI access counter; service_role only.';
comment on function public.swiri_public_counter_consume(text,integer) is 'Atomic one-minute rate limit for the public access counter; service_role only.';
