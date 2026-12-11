import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const migration=readFileSync(new URL("../supabase/migrations/20261211024629_swiri_rls_workspace_correlation_fix.sql",import.meta.url),"utf8");
const edge=readFileSync(new URL("../supabase/functions/swiri-assistant/index.ts",import.meta.url),"utf8");
test("RLS correction scopes policies to the protected row workspace",()=>{
  assert.ok(migration.includes("private.swiri_has_access(workspace_id"));
  assert.doesNotMatch(migration,/m\\.workspace_id\\s*=\\s*m\\.workspace_id/);
  for(const name of ["swiri_collector_receipts_select_member","swiri_correction_insert_analyst","swiri_correction_select_member","swiri_correction_update_admin","swiri_evidence_insert_analyst","swiri_evidence_select_member"]) assert.ok(migration.includes(name));
});
test("assistant request body is byte-limited and typed",()=>{
  assert.ok(edge.includes("readJsonLimited(req,16384)"));
  assert.ok(edge.includes('typeof body.workspace_id!=="string"'));
  assert.ok(edge.includes('typeof body.message!=="string"'));
  assert.ok(edge.includes("BODY_TOO_LARGE"));
});
test("assistant validates ownership or explicit membership and does not use service role",()=>{
  assert.ok(edge.includes("workspace.owner_id===userData.user.id"));
  assert.ok(edge.includes('from("swiri_workspace_members")'));
  assert.ok(edge.includes("auth.getUser()"));
  assert.doesNotMatch(edge,/SUPABASE_SERVICE_ROLE_KEY|service_role/);
});
