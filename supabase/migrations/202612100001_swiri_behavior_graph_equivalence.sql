-- SWIRI 3.3: equivalência funcional UEBA Lite + Digital Twin Graph
create table if not exists public.swiri_behavior_profiles (
 id uuid primary key default gen_random_uuid(),
 workspace_id uuid not null references public.swiri_workspaces(id) on delete cascade,
 actor_key text not null, source_key text not null default '*', event_type text not null default '*',
 sample_count bigint not null default 0, mean_interval_seconds double precision,
 m2_interval_seconds double precision not null default 0,
 median_events_per_10m double precision, mad_events_per_10m double precision,
 last_observed_at timestamptz, baseline_status text not null default 'warming'
 check (baseline_status in ('warming','active','stale')), updated_at timestamptz not null default now(),
 unique(workspace_id,actor_key,source_key,event_type)
);
create table if not exists public.swiri_behavior_observations (
 id uuid primary key default gen_random_uuid(),
 workspace_id uuid not null references public.swiri_workspaces(id) on delete cascade,
 telemetry_event_id uuid not null references public.swiri_telemetry_events(id) on delete cascade,
 actor_key text not null, feature_vector jsonb not null default '{}'::jsonb,
 anomaly_score integer not null default 0 check(anomaly_score between 0 and 100),
 reasons jsonb not null default '[]'::jsonb, observed_at timestamptz not null,
 created_at timestamptz not null default now(), unique(workspace_id,telemetry_event_id)
);
create table if not exists public.swiri_asset_dependencies (
 id uuid primary key default gen_random_uuid(),
 workspace_id uuid not null references public.swiri_workspaces(id) on delete cascade,
 source_asset_id uuid not null references public.swiri_assets(id) on delete cascade,
 target_asset_id uuid not null references public.swiri_assets(id) on delete cascade,
 dependency_type text not null default 'depends_on',
 criticality_weight numeric not null default 1 check(criticality_weight between 0 and 5),
 confidence numeric not null default 0.5 check(confidence between 0 and 1),
 evidence_source text not null default 'operator_declared',
 metadata jsonb not null default '{}'::jsonb, created_at timestamptz not null default now(),
 unique(workspace_id,source_asset_id,target_asset_id,dependency_type),
 check(source_asset_id <> target_asset_id)
);
create index if not exists swiri_behavior_obs_workspace_time on public.swiri_behavior_observations(workspace_id,observed_at desc);
create index if not exists swiri_asset_deps_source on public.swiri_asset_dependencies(workspace_id,source_asset_id);
create index if not exists swiri_asset_deps_target on public.swiri_asset_dependencies(workspace_id,target_asset_id);
alter table public.swiri_behavior_profiles enable row level security;
alter table public.swiri_behavior_observations enable row level security;
alter table public.swiri_asset_dependencies enable row level security;
