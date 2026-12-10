-- SWIRI 3.8.0 — additive evidence, correction and collector receipt tables
create table if not exists public.swiri_evidence_records (
 id uuid primary key default gen_random_uuid(),
 workspace_id uuid not null references public.swiri_workspaces(id) on delete cascade,
 telemetry_event_id uuid references public.swiri_telemetry_events(id) on delete set null,
 detection_id uuid references public.swiri_detections(id) on delete set null,
 evidence_type text not null default 'event_snapshot' check (evidence_type in ('event_snapshot','report','file_reference','manual_note','correction_diff')),
 source text not null, title text not null, content jsonb not null default '{}'::jsonb,
 content_sha256 text not null check (content_sha256 ~ '^[a-f0-9]{64}$'),
 captured_at timestamptz not null default now(), captured_by uuid not null references auth.users(id),
 metadata jsonb not null default '{}'::jsonb, created_at timestamptz not null default now()
);
create index if not exists swiri_evidence_workspace_time_idx on public.swiri_evidence_records(workspace_id,captured_at desc);
create index if not exists swiri_evidence_event_idx on public.swiri_evidence_records(telemetry_event_id) where telemetry_event_id is not null;
alter table public.swiri_evidence_records enable row level security;
create policy swiri_evidence_select_member on public.swiri_evidence_records for select to authenticated using (
 exists(select 1 from public.swiri_workspaces w where w.id=workspace_id and w.owner_id=(select auth.uid()))
 or exists(select 1 from public.swiri_workspace_members m where m.workspace_id=workspace_id and m.user_id=(select auth.uid()))
);
create policy swiri_evidence_insert_analyst on public.swiri_evidence_records for insert to authenticated with check (
 captured_by=(select auth.uid()) and (exists(select 1 from public.swiri_workspaces w where w.id=workspace_id and w.owner_id=(select auth.uid()))
 or exists(select 1 from public.swiri_workspace_members m where m.workspace_id=workspace_id and m.user_id=(select auth.uid()) and m.role in ('admin','analyst')))
);
grant select,insert on public.swiri_evidence_records to authenticated;

create table if not exists public.swiri_correction_proposals (
 id uuid primary key default gen_random_uuid(), workspace_id uuid not null references public.swiri_workspaces(id) on delete cascade,
 incident_id uuid references public.swiri_incidents(id) on delete set null, detection_id uuid references public.swiri_detections(id) on delete set null,
 title text not null, rationale text not null, proposed_diff jsonb not null default '{}'::jsonb,
 risk_level text not null default 'medium' check (risk_level in ('low','medium','high','critical')),
 status text not null default 'draft' check (status in ('draft','pending_review','approved','rejected','applied_manually','verified','cancelled')),
 created_by uuid not null references auth.users(id), reviewed_by uuid references auth.users(id), review_note text,
 before_sha256 text check (before_sha256 is null or before_sha256 ~ '^[a-f0-9]{64}$'),
 after_sha256 text check (after_sha256 is null or after_sha256 ~ '^[a-f0-9]{64}$'),
 created_at timestamptz not null default now(), updated_at timestamptz not null default now(), reviewed_at timestamptz
);
create index if not exists swiri_correction_workspace_status_idx on public.swiri_correction_proposals(workspace_id,status,created_at desc);
alter table public.swiri_correction_proposals enable row level security;
create policy swiri_correction_select_member on public.swiri_correction_proposals for select to authenticated using (
 exists(select 1 from public.swiri_workspaces w where w.id=workspace_id and w.owner_id=(select auth.uid()))
 or exists(select 1 from public.swiri_workspace_members m where m.workspace_id=workspace_id and m.user_id=(select auth.uid()))
);
create policy swiri_correction_insert_analyst on public.swiri_correction_proposals for insert to authenticated with check (
 created_by=(select auth.uid()) and (exists(select 1 from public.swiri_workspaces w where w.id=workspace_id and w.owner_id=(select auth.uid()))
 or exists(select 1 from public.swiri_workspace_members m where m.workspace_id=workspace_id and m.user_id=(select auth.uid()) and m.role in ('admin','analyst')))
);
create policy swiri_correction_update_admin on public.swiri_correction_proposals for update to authenticated using (
 exists(select 1 from public.swiri_workspaces w where w.id=workspace_id and w.owner_id=(select auth.uid()))
 or exists(select 1 from public.swiri_workspace_members m where m.workspace_id=workspace_id and m.user_id=(select auth.uid()) and m.role in ('admin','analyst'))
) with check (
 exists(select 1 from public.swiri_workspaces w where w.id=workspace_id and w.owner_id=(select auth.uid()))
 or exists(select 1 from public.swiri_workspace_members m where m.workspace_id=workspace_id and m.user_id=(select auth.uid()) and m.role in ('admin','analyst'))
);
grant select,insert,update on public.swiri_correction_proposals to authenticated;

create table if not exists public.swiri_collector_sync_receipts (
 id uuid primary key default gen_random_uuid(), workspace_id uuid not null references public.swiri_workspaces(id) on delete cascade,
 collector_id text not null, external_event_id text not null, payload_sha256 text not null check (payload_sha256 ~ '^[a-f0-9]{64}$'),
 received_at timestamptz not null default now(), status text not null default 'accepted' check (status in ('accepted','duplicate','rejected')),
 metadata jsonb not null default '{}'::jsonb, unique(workspace_id,collector_id,external_event_id)
);
create index if not exists swiri_collector_receipts_workspace_time_idx on public.swiri_collector_sync_receipts(workspace_id,received_at desc);
alter table public.swiri_collector_sync_receipts enable row level security;
create policy swiri_collector_receipts_select_member on public.swiri_collector_sync_receipts for select to authenticated using (
 exists(select 1 from public.swiri_workspaces w where w.id=workspace_id and w.owner_id=(select auth.uid()))
 or exists(select 1 from public.swiri_workspace_members m where m.workspace_id=workspace_id and m.user_id=(select auth.uid()))
);
revoke all on public.swiri_collector_sync_receipts from anon,authenticated;
grant select on public.swiri_collector_sync_receipts to authenticated;
