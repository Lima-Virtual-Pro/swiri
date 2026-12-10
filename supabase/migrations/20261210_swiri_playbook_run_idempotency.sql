-- Prevent duplicate playbook proposals when clients retry the same request.
create unique index if not exists swiri_playbook_runs_workspace_idempotency_uidx
on public.swiri_playbook_runs (workspace_id, idempotency_key)
where idempotency_key is not null;
