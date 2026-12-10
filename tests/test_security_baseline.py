import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]


class SecurityBaselineContractTests(unittest.TestCase):
    """Static regression guards; not a runtime penetration or RLS test."""

    @classmethod
    def setUpClass(cls):
        cls.scan = (ROOT / ".github/workflows/swiri-security-scan.yml").read_text(encoding="utf-8")
        cls.counter = (ROOT / "supabase/migrations/20261210_swiri_public_access_counter.sql").read_text(encoding="utf-8").lower()
        cls.idempotency = (ROOT / "supabase/migrations/20261210_swiri_playbook_run_idempotency.sql").read_text(encoding="utf-8").lower()
        cls.collector = (ROOT / "collector/swiri_collector.py").read_text(encoding="utf-8")

    def test_security_scanner_covers_workflow_directory(self):
        self.assertIn("--scanners vuln,misconfig,secret", self.scan)
        self.assertNotIn("skip-dirs: .git,.github", self.scan)
        self.assertIn("--severity HIGH,CRITICAL", self.scan)
        self.assertIn("--ignore-unfixed", self.scan)
        self.assertIn("--exit-code 1", self.scan)

    def test_security_scanner_preserves_sarif(self):
        self.assertIn("format sarif", self.scan)
        self.assertIn("trivy-results.sarif", self.scan)
        self.assertIn("retention-days: 30", self.scan)

    def test_public_counter_tables_are_not_directly_exposed(self):
        self.assertIn("enable row level security", self.counter)
        self.assertIn("revoke all on public.swiri_public_access_counter from anon, authenticated", self.counter)
        self.assertIn("revoke all on public.swiri_public_access_visitors from anon, authenticated", self.counter)

    def test_public_counter_rpc_has_hardened_execution_context(self):
        self.assertIn("security definer", self.counter)
        self.assertIn("set search_path = ''", self.counter)
        self.assertIn("revoke all on function public.swiri_register_public_access(uuid) from public", self.counter)
        self.assertIn("grant execute on function public.swiri_register_public_access(uuid) to anon, authenticated", self.counter)

    def test_playbook_idempotency_is_scoped_to_workspace(self):
        self.assertIn("unique index", self.idempotency)
        self.assertIn("(workspace_id, idempotency_key)", self.idempotency)
        self.assertIn("where idempotency_key is not null", self.idempotency)

    def test_collector_requires_https_ingestion(self):
        self.assertIn('startswith("https://")', self.collector)
        self.assertIn('parsed.scheme != "https"', self.collector)

    def test_collector_does_not_offer_remote_command_execution(self):
        self.assertNotIn("shell=True", self.collector)
        self.assertNotIn("os.system(", self.collector)
        self.assertNotIn("subprocess.Popen(", self.collector)
        self.assertIn("sem resposta remota", self.collector.lower())

    def test_collector_opt_in_message_excerpt_is_explicit(self):
        self.assertIn('"include_message_excerpt",False', self.collector)
        self.assertIn('if cfg.get("include_message_excerpt")', self.collector)


if __name__ == "__main__":
    unittest.main()
