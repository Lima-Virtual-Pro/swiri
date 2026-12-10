import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]


class EngineCycleV3ContractTests(unittest.TestCase):
    """Static UI contract; live data-path tests require an authenticated staging workspace."""

    @classmethod
    def setUpClass(cls):
        cls.html = (ROOT / "index.html").read_text(encoding="utf-8")

    def test_six_engines_are_explicitly_catalogued(self):
        for engine in ("correlation", "heuristics", "ueba", "scoring", "playbooks", "impact"):
            self.assertIn('id:"' + engine + '"', self.html)

    def test_ueba_and_digital_twin_are_not_claimed_as_implemented(self):
        self.assertIn('setEngine("ueba","context"', self.html)
        self.assertIn("baseline estatístico contínuo ainda não implementado", self.html)
        self.assertIn("simulação de dependências ainda não implementada", self.html)

    def test_cycle_uses_real_telemetry_and_backend_analyzer(self):
        self.assertIn('from("swiri_telemetry_events").select("id,source,event_type,observed_at,payload")', self.html)
        self.assertIn('"/functions/v1/swiri-analyze"', self.html)
        self.assertIn("matches_created", self.html)
        self.assertIn("engineIntelPanel", self.html)
        self.assertIn("metrics.uncovered", self.html)

    def test_progress_and_counts_are_runtime_derived(self):
        self.assertIn("setEngine(id,status,count,percent,detail)", self.html)
        self.assertIn("Processados: '+st.count", self.html)
        self.assertNotIn("processed:4", self.html.lower())

    def test_reset_does_not_delete_backend_records(self):
        self.assertIn("Nenhum dado ou detecção do backend foi apagado", self.html)
        self.assertIn("delete engineState[x.id]", self.html)

    def test_playbooks_remain_manual_and_no_external_execution_is_claimed(self):
        self.assertIn("Governança manual; sem execução", self.html)
        self.assertIn("execution_mode", self.html)


if __name__ == "__main__":
    unittest.main()
