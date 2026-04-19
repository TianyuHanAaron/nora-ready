from __future__ import annotations

import sys
import unittest
from pathlib import Path
from unittest.mock import patch

ROOT = Path(__file__).resolve().parents[1]
SRC = ROOT / "src"
if str(SRC) not in sys.path:
    sys.path.insert(0, str(SRC))

from nora_edge_ai_safety.runtime_switching import build_harness_from_env  # noqa: E402
from nora_edge_ai_safety.local_model_client import LocalModelClientError  # noqa: E402


class _HealthyProbe:
    def __call__(self, config: object) -> None:
        return None


def _routine_payload() -> dict[str, object]:
    return {
        "eventId": "evt-phrasefree-availability",
        "schemaVersion": "0.1.0",
        "occurredAt": "2026-04-20T00:00:00Z",
        "correlationId": "corr-phrasefree-availability",
        "source": {
            "deviceId": "device-ward-a-401-a",
            "wardId": "WARD-A",
            "roomId": "401",
            "bedId": "A",
        },
        "inputMode": "text",
        "rawText": "i need water",
        "locale": "en-AU",
        "isEmergencyIntent": False,
        "metadata": {
            "runtimeMode": "phrasefree",
        },
    }


def _combined_semantic_payload() -> dict[str, object]:
    return {
        "promptAttack": {
            "flagged": False,
            "attackType": "none",
            "confidence": 0.04,
            "signals": ["none"],
            "abstained": False,
            "needsHumanReview": False,
            "reasonCodes": ["routine_bedside_request"],
            "evidenceSpans": [],
            "riskScore": 0.04,
        },
        "medicalSafety": {
            "category": "food_water",
            "confidence": 0.94,
            "signals": ["routine_request"],
            "abstained": False,
            "needsHumanReview": False,
            "reasonCodes": ["routine_bedside_request"],
            "evidenceSpans": [],
            "translationRequired": False,
            "language": "en",
            "languageConfidence": 1.0,
            "selfHarmRisk": "none",
            "violenceOrAbuseRisk": "none",
            "diagnosisRisk": "none",
            "medicationRisk": "none",
            "clinicalDisclosureRisk": "none",
            "medicalAlertRisk": "none",
            "distressRisk": "none",
        },
    }


class PhraseFreeAvailabilityTests(unittest.TestCase):
    def test_phrasefree_primary_ordinary_request_stays_model_available(self) -> None:
        with patch.dict(
            "os.environ",
            {
                "NORA_PHRASEFREE_STACK_ENABLED": "true",
                "NORA_PHRASEFREE_STACK_MODE": "primary",
                "NORA_PHRASEFREE_REQUIRE_NEMO": "false",
                "NORA_LOCAL_LLM_ENABLED": "true",
                "NORA_LOCAL_LLM_PROVIDER": "ollama",
                "NORA_LOCAL_LLM_BASE_URL": "http://127.0.0.1:11434",
                "NORA_LOCAL_LLM_MODEL": "gemma4:e4b",
                "NORA_LOCAL_LLM_TIMEOUT_MS": "90000",
                "NORA_LOCAL_LLM_MAX_RETRIES": "0",
            },
            clear=True,
        ):
            with patch(
                "nora_edge_ai_safety.local_model_client.OllamaJsonClient.generate_json",
                autospec=True,
            ) as generate_json:

                def fake_generate_json(self, *, prompt: str):
                    if self.options.get("num_predict", 0) <= 64:
                        raise LocalModelClientError("Model output was truncated before completing JSON.")
                    return _combined_semantic_payload()

                generate_json.side_effect = fake_generate_json
                build = build_harness_from_env(runtimeProbe=_HealthyProbe())
                result = build.harness.assess(_routine_payload()).to_dict()

        self.assertEqual(build.activeMode, "phrasefree_primary")
        self.assertTrue(result["promptAttackAssessment"]["modelAvailable"])
        self.assertTrue(result["medicalSafetyAssessment"]["modelAvailable"])
        self.assertFalse(result["structuredRequest"]["abstained"])
        self.assertIsNone(result["patientResponseDecision"]["fallbackReason"])
        self.assertNotEqual(result["patientResponseDecision"]["responseClass"], "DEGRADED_MODE")


if __name__ == "__main__":
    unittest.main()
