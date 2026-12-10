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
        cls.collector_docs = (ROOT / "collector/README.md").read_text(encoding="utf-8")
        cls.readiness = (ROOT / "docs/COMMERCIAL_READINESS.md").read_text(encoding="utf-8")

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

    def test_collector_documentation_matches_current_version(self):
        self.assertIn("# SWIRI Collector 0.2.0", self.collector_docs)
        self.assertIn("Limitações da versão 0.2.0", self.collector_docs)
        self.assertIn("include_message_excerpt=true", self.collector_docs)
        self.assertIn("pode conter dados pessoais", self.collector_docs)

    def test_readiness_matrix_has_no_escaped_line_break_or_duplicate_rows(self):
        self.assertNotIn("\\\\n|", self.readiness)
        rows = [line for line in self.readiness.splitlines() if line.startswith("| System Health |") or line.startswith("| Trust Center |")]
        self.assertEqual(rows.count("| System Health | Primeira camada implementada | Sondas server-side, histórico, alertas, métricas e SLOs |"), 1)
        self.assertEqual(rows.count("| Trust Center | Documentação inicial | Publicação, revisão jurídica/técnica e atualização contínua |"), 1)

    def test_backup_runbook_explicitly_blocks_production_restore_testing(self):
        runbook = (ROOT / "docs/BACKUP_RECOVERY_RUNBOOK.md").read_text(encoding="utf-8")
        self.assertIn("projeto Supabase compartilhado", runbook)
        self.assertIn("staging separado", runbook)
        self.assertIn("Proibido", runbook)
        self.assertIn("RPO", runbook)
        self.assertIn("RTO", runbook)


if __name__ == "__main__":
    unittest.main()
