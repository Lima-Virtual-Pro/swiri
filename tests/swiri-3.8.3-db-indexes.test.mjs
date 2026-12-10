import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const migration = readFileSync(new URL("../supabase/migrations/202612100002_swiri_3_8_3_fk_indexes.sql", import.meta.url), "utf8");
test("3.8.3 migration is idempotent and scoped to SWIRI foreign-key indexes", () => {
  assert.equal((migration.match(/create index if not exists/gi) || []).length, 6);
  assert.match(migration, /swiri_correction_proposals_created_by_idx/);
  assert.match(migration, /swiri_correction_proposals_detection_id_idx/);
  assert.match(migration, /swiri_correction_proposals_incident_id_idx/);
  assert.match(migration, /swiri_correction_proposals_reviewed_by_idx/);
  assert.match(migration, /swiri_evidence_records_captured_by_idx/);
  assert.match(migration, /swiri_evidence_records_detection_id_idx/);
  assert.doesNotMatch(migration, /\b(drop|truncate|delete|alter table)\b/i);
});
