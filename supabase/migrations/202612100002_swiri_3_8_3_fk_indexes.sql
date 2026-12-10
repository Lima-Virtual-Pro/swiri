-- SWIRI 3.8.3 — indexes for foreign-key lookup paths.
-- Scoped exclusively to SWIRI tables in the shared Lima Redator Supabase project.
-- Partial indexes omit nullable references and are safe to re-run.
create index if not exists swiri_correction_proposals_created_by_idx
  on public.swiri_correction_proposals (created_by);
create index if not exists swiri_correction_proposals_detection_id_idx
  on public.swiri_correction_proposals (detection_id)
  where detection_id is not null;
create index if not exists swiri_correction_proposals_incident_id_idx
  on public.swiri_correction_proposals (incident_id)
  where incident_id is not null;
create index if not exists swiri_correction_proposals_reviewed_by_idx
  on public.swiri_correction_proposals (reviewed_by)
  where reviewed_by is not null;
create index if not exists swiri_evidence_records_captured_by_idx
  on public.swiri_evidence_records (captured_by)
  where captured_by is not null;
create index if not exists swiri_evidence_records_detection_id_idx
  on public.swiri_evidence_records (detection_id)
  where detection_id is not null;
