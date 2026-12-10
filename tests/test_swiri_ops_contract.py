import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]

class PlaybookGovernanceContractTests(unittest.TestCase):
    """Static contract checks; these do not replace authenticated integration tests."""

    @classmethod
    def setUpClass(cls):
        cls.governance = (ROOT / "docs/PLAYBOOK_GOVERNANCE.md").read_text(encoding="utf-8")
        cls.migration = (ROOT / "supabase/migrations/20261210_swiri_playbook_run_idempotency.sql").read_text(encoding="utf-8")

    def test_proposal_roles_are_documented(self):
        self.assertIn("owner", self.governance)
        self.assertIn("admin", self.governance)
        self.assertIn("analyst", self.governance)

    def test_decision_roles_are_restricted(self):
        self.assertIn("Usuários autenticados com papel `owner` ou `admin`", self.governance)

    def test_authenticated_owner_admin_can_decide_own_proposal(self):
        self.assertIn("inclusive quando forem os próprios proponentes", self.governance)
        self.assertNotIn("não pode aprovar nem rejeitar a própria proposta", self.governance)

    def test_execution_remains_manual_only(self):
        self.assertIn("`manual_only`", self.governance)
        self.assertIn("não executa comandos", self.governance)

    def test_idempotency_is_workspace_scoped_and_unique(self):
        self.assertIn("unique index", self.migration.lower())
        self.assertIn("(workspace_id, idempotency_key)", self.migration)
        self.assertIn("where idempotency_key is not null", self.migration.lower())

    def test_idempotency_documentation_covers_conflict_and_replay(self):
        self.assertIn("retornam a proposta original", self.governance)
        self.assertIn("HTTP 409", self.governance)

    def test_governance_documents_function_v4(self):
        self.assertIn("swiri-ops` v4", self.governance)

class PublicCounterMigrationContractTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.sql = (ROOT / "supabase/migrations/20261210_swiri_public_access_counter.sql").read_text(encoding="utf-8").lower()

    def test_counter_tables_have_rls_and_no_direct_client_grants(self):
        self.assertIn("enable row level security", self.sql)
        self.assertIn("revoke all on public.swiri_public_access_counter from anon, authenticated", self.sql)
        self.assertIn("revoke all on public.swiri_public_access_visitors from anon, authenticated", self.sql)

    def test_public_rpc_is_security_definer_with_empty_search_path(self):
        self.assertIn("security definer", self.sql)
        self.assertIn("set search_path = ''", self.sql)
        self.assertIn("grant execute on function public.swiri_register_public_access(uuid) to anon, authenticated", self.sql)

    def test_counter_window_is_24_hours(self):
        self.assertIn("interval '24 hours'", self.sql)

if __name__ == "__main__":
    unittest.main()
