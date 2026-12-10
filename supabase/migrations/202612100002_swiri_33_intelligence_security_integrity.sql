-- SWIRI 3.3: security and tenant-integrity hardening
create unique index if not exists swiri_assets_workspace_id_id_uq on public.swiri_assets(workspace_id,id);
create unique index if not exists swiri_telemetry_workspace_id_id_uq on public.swiri_telemetry_events(workspace_id,id);
do $$ begin
 if not exists(select 1 from pg_constraint where conname='swiri_asset_deps_source_workspace_fk') then
  alter table public.swiri_asset_dependencies add constraint swiri_asset_deps_source_workspace_fk foreign key(workspace_id,source_asset_id) references public.swiri_assets(workspace_id,id) on delete cascade;
 end if;
 if not exists(select 1 from pg_constraint where conname='swiri_asset_deps_target_workspace_fk') then
  alter table public.swiri_asset_dependencies add constraint swiri_asset_deps_target_workspace_fk foreign key(workspace_id,target_asset_id) references public.swiri_assets(workspace_id,id) on delete cascade;
 end if;
 if not exists(select 1 from pg_constraint where conname='swiri_behavior_event_workspace_fk') then
  alter table public.swiri_behavior_observations add constraint swiri_behavior_event_workspace_fk foreign key(workspace_id,telemetry_event_id) references public.swiri_telemetry_events(workspace_id,id) on delete cascade;
 end if;
end $$;
drop policy if exists swiri_behavior_profiles_member on public.swiri_behavior_profiles;
drop policy if exists swiri_behavior_observations_member on public.swiri_behavior_observations;
drop policy if exists swiri_asset_dependencies_member on public.swiri_asset_dependencies;
create policy swiri_behavior_profiles_read on public.swiri_behavior_profiles for select to authenticated
using (exists(select 1 from public.swiri_workspaces w where w.id=workspace_id and (w.owner_id=(select auth.uid()) or exists(select 1 from public.swiri_workspace_members m where m.workspace_id=w.id and m.user_id=(select auth.uid())))));
create policy swiri_behavior_observations_read on public.swiri_behavior_observations for select to authenticated
using (exists(select 1 from public.swiri_workspaces w where w.id=workspace_id and (w.owner_id=(select auth.uid()) or exists(select 1 from public.swiri_workspace_members m where m.workspace_id=w.id and m.user_id=(select auth.uid())))));
create policy swiri_asset_dependencies_read on public.swiri_asset_dependencies for select to authenticated
using (exists(select 1 from public.swiri_workspaces w where w.id=workspace_id and (w.owner_id=(select auth.uid()) or exists(select 1 from public.swiri_workspace_members m where m.workspace_id=w.id and m.user_id=(select auth.uid())))));
create policy swiri_asset_dependencies_insert on public.swiri_asset_dependencies for insert to authenticated
with check (exists(select 1 from public.swiri_workspaces w where w.id=workspace_id and (w.owner_id=(select auth.uid()) or exists(select 1 from public.swiri_workspace_members m where m.workspace_id=w.id and m.user_id=(select auth.uid()) and m.role in ('admin','analyst')))));
create policy swiri_asset_dependencies_update on public.swiri_asset_dependencies for update to authenticated
using (exists(select 1 from public.swiri_workspaces w where w.id=workspace_id and (w.owner_id=(select auth.uid()) or exists(select 1 from public.swiri_workspace_members m where m.workspace_id=w.id and m.user_id=(select auth.uid()) and m.role in ('admin','analyst')))))
with check (exists(select 1 from public.swiri_workspaces w where w.id=workspace_id and (w.owner_id=(select auth.uid()) or exists(select 1 from public.swiri_workspace_members m where m.workspace_id=w.id and m.user_id=(select auth.uid()) and m.role in ('admin','analyst')))));
create policy swiri_asset_dependencies_delete on public.swiri_asset_dependencies for delete to authenticated
using (exists(select 1 from public.swiri_workspaces w where w.id=workspace_id and (w.owner_id=(select auth.uid()) or exists(select 1 from public.swiri_workspace_members m where m.workspace_id=w.id and m.user_id=(select auth.uid()) and m.role in ('admin','analyst')))));
revoke insert,update,delete on public.swiri_behavior_profiles,public.swiri_behavior_observations from authenticated;
grant select on public.swiri_behavior_profiles,public.swiri_behavior_observations to authenticated;
grant select,insert,update,delete on public.swiri_asset_dependencies to authenticated;
