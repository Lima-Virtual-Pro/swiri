import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]


class EngineCycleV31ContractTests(unittest.TestCase):
    """Static contract tests for SWIRI 3.3; authenticated end-to-end execution requires staging."""

    @classmethod
    def setUpClass(cls):
        cls.html = (ROOT / "index.html").read_text(encoding="utf-8")

    def test_engine_diagnostics_are_visible(self):
        for token in ('id="engineDiagnostics"', 'id="engineMetrics"', 'id="engineDiagnosticNote"'):
            self.assertIn(token, self.html)

    def test_analyzer_response_is_reconciled(self):
        for token in ("evaluated_rules", "matches_created", "result.detections", "metrics.errors"):
            self.assertIn(token, self.html)

    def test_scoring_count_comes_from_loaded_persisted_detections(self):
        self.assertIn('setEngine("scoring","done",detections.length', self.html)

    def test_ueba_lite_and_graph_simulation_are_not_overstated(self):
        self.assertIn('setEngine("ueba",metrics.behaviorErrors?"failed":"done"', self.html)
        self.assertIn("UEBA Lite Adaptativo", self.html)
        self.assertIn("Digital Twin Graph", self.html)
        self.assertIn("cenário hipotético", self.html.lower())
        self.assertIn("Nenhum ativo, incidente ou playbook foi alterado", (ROOT / "docs/SWIRI-3.3-INTELIGENCIA-OPERACIONAL.md").read_text(encoding="utf-8"))

    def test_mobile_engine_layout_prevents_page_level_horizontal_overflow(self):
        self.assertIn(".engine-diagnostics .grid{grid-template-columns:repeat(2,minmax(0,1fr))}", self.html)
        self.assertIn(".content{min-width:0;max-width:100%;overflow-x:hidden}", self.html)

    def test_reset_is_local_only(self):
        self.assertIn("Nenhum dado ou detecção do backend foi apagado", self.html)


if __name__ == "__main__":
    unittest.main()
