-- SWIRI 3.8.4: corrige políticas cuja associação de membro não correlacionava
-- o workspace do membro com o workspace da linha protegida.
-- O helper SECURITY DEFINER já existente aplica owner/member e papéis por workspace.

DROP POLICY IF EXISTS swiri_collector_receipts_select_member ON public.swiri_collector_sync_receipts;
CREATE POLICY swiri_collector_receipts_select_member
  ON public.swiri_collector_sync_receipts
  FOR SELECT TO authenticated
  USING (private.swiri_has_access(workspace_id, NULL::text[]));

DROP POLICY IF EXISTS swiri_correction_insert_analyst ON public.swiri_correction_proposals;
CREATE POLICY swiri_correction_insert_analyst
  ON public.swiri_correction_proposals
  FOR INSERT TO authenticated
  WITH CHECK (
    created_by = (SELECT auth.uid())
    AND private.swiri_has_access(workspace_id, ARRAY['owner','admin','analyst']::text[])
  );

DROP POLICY IF EXISTS swiri_correction_select_member ON public.swiri_correction_proposals;
CREATE POLICY swiri_correction_select_member
  ON public.swiri_correction_proposals
  FOR SELECT TO authenticated
  USING (private.swiri_has_access(workspace_id, NULL::text[]));

DROP POLICY IF EXISTS swiri_correction_update_admin ON public.swiri_correction_proposals;
CREATE POLICY swiri_correction_update_admin
  ON public.swiri_correction_proposals
  FOR UPDATE TO authenticated
  USING (private.swiri_has_access(workspace_id, ARRAY['owner','admin','analyst']::text[]))
  WITH CHECK (private.swiri_has_access(workspace_id, ARRAY['owner','admin','analyst']::text[]));

DROP POLICY IF EXISTS swiri_evidence_insert_analyst ON public.swiri_evidence_records;
CREATE POLICY swiri_evidence_insert_analyst
  ON public.swiri_evidence_records
  FOR INSERT TO authenticated
  WITH CHECK (
    captured_by = (SELECT auth.uid())
    AND private.swiri_has_access(workspace_id, ARRAY['owner','admin','analyst']::text[])
  );

DROP POLICY IF EXISTS swiri_evidence_select_member ON public.swiri_evidence_records;
CREATE POLICY swiri_evidence_select_member
  ON public.swiri_evidence_records
  FOR SELECT TO authenticated
  USING (private.swiri_has_access(workspace_id, NULL::text[]));
