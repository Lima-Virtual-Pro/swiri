-- Public aggregate access counter. One count per browser identifier per 24 hours.
create table if not exists public.swiri_public_access_counter (
  id smallint primary key check (id = 1),
  total bigint not null default 0 check (total >= 0),
  updated_at timestamptz not null default now()
);
insert into public.swiri_public_access_counter (id,total)
values (1,0)
on conflict (id) do nothing;

create table if not exists public.swiri_public_access_visitors (
  visitor_id uuid primary key,
  last_counted_at timestamptz not null
);

alter table public.swiri_public_access_counter enable row level security;
alter table public.swiri_public_access_visitors enable row level security;
revoke all on public.swiri_public_access_counter from anon, authenticated;
revoke all on public.swiri_public_access_visitors from anon, authenticated;

create or replace function public.swiri_register_public_access(p_visitor_id uuid)
returns bigint
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_rows bigint := 0;
  v_total bigint;
begin
  if p_visitor_id is null then
    raise exception 'visitor_id obrigatório';
  end if;

  insert into public.swiri_public_access_visitors(visitor_id,last_counted_at)
  values (p_visitor_id, now())
  on conflict (visitor_id) do update
    set last_counted_at = excluded.last_counted_at
    where public.swiri_public_access_visitors.last_counted_at < now() - interval '24 hours';

  get diagnostics v_rows = row_count;
  if v_rows > 0 then
    update public.swiri_public_access_counter
       set total = total + 1, updated_at = now()
     where id = 1;
  end if;

  select total into v_total
    from public.swiri_public_access_counter
   where id = 1;
  return coalesce(v_total, 0);
end;
$$;

revoke all on function public.swiri_register_public_access(uuid) from public;
grant execute on function public.swiri_register_public_access(uuid) to anon, authenticated;
