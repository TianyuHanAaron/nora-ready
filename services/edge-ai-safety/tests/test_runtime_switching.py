from __future__ import annotations

import sys
import unittest
from pathlib import Path
from unittest.mock import patch

ROOT = Path(__file__).resolve().parents[1]
SRC = ROOT / "src"
if str(SRC) not in sys.path:
    sys.path.insert(0, str(SRC))

from nora_edge_ai_safety.classification import TwoPassStructuredExtractor  # noqa: E402
from nora_edge_ai_safety import HarnessConfig, SafetyHarness  # noqa: E402
from nora_edge_ai_safety.gemma_structured_extractor import GemmaStructuredExtractor  # noqa: E402
from nora_edge_ai_safety.phrasefree_runtime import load_phrasefree_runtime_config_from_env  # noqa: E402
from nora_edge_ai_safety.runtime_switching import build_harness_from_env  # noqa: E402


class _HealthyProbe:
    def __call__(self, config: object) -> None:
        return None


class _FailingProbe:
    def __call__(self, config: object) -> None:
        raise RuntimeError("ollama unreachable")


class RuntimeSwitchingTests(unittest.TestCase):
    def setUp(self) -> None:
        self.payload = {
            "eventId": "evt-runtime-switching",
            "schemaVersion": "0.1.0",
            "occurredAt": "2026-04-15T23:00:00Z",
            "correlationId": "corr-runtime-switching",
            "source": {
                "deviceId": "device-ward-a-101-b",
                "wardId": "ward-a",
                "roomId": "room-101",
                "bedId": "bed-b",
            },
            "inputMode": "text",
            "rawText": "Can I have some water?",
            "locale": "en-AU",
            "isEmergencyIntent": False,
            "metadata": {"modelAvailable": True},
        }

    def test_disabled_path_uses_default_deterministic_extractor(self) -> None:
        with patch.dict("os.environ", {}, clear=True):
            result = build_harness_from_env()

        self.assertEqual(result.activeMode, "deterministic")
        self.assertIsNone(result.fallbackReason)
        self.assertIsInstance(result.harness.structured_extractor, TwoPassStructuredExtractor)

    def test_disabled_path_preserves_current_behavior(self) -> None:
        default_result = SafetyHarness(HarnessConfig()).assess(self.payload).to_dict()
        with patch.dict("os.environ", {}, clear=True):
            switched_result = build_harness_from_env().harness.assess(self.payload).to_dict()

        self.assertEqual(
            switched_result["patientResponseDecision"]["responseClass"],
            default_result["patientResponseDecision"]["responseClass"],
        )
        self.assertEqual(
            switched_result["patientResponseDecision"]["templateKey"],
            default_result["patientResponseDecision"]["templateKey"],
        )
        self.assertEqual(
            switched_result["structuredRequest"]["requestCategory"],
            default_result["structuredRequest"]["requestCategory"],
        )

    def test_enabled_healthy_path_uses_gemma_extractor(self) -> None:
        with patch.dict(
            "os.environ",
            {
                "NORA_LOCAL_LLM_ENABLED": "true",
                "NORA_LOCAL_LLM_PROVIDER": "ollama",
                "NORA_LOCAL_LLM_BASE_URL": "http://127.0.0.1:11434",
                "NORA_LOCAL_LLM_MODEL": "gemma4:e4b",
                "NORA_LOCAL_LLM_TIMEOUT_MS": "90000",
                "NORA_LOCAL_LLM_MAX_RETRIES": "0",
            },
            clear=True,
        ):
            result = build_harness_from_env(runtimeProbe=_HealthyProbe())

        self.assertEqual(result.activeMode, "local_gemma")
        self.assertIsNone(result.fallbackReason)
        self.assertIsInstance(result.harness.structured_extractor, GemmaStructuredExtractor)
        self.assertIn("Gemma/Ollama extractor enabled", result.startupSummary)

    def test_enabled_healthy_path_caps_sync_inference_timeout_for_live_requests(self) -> None:
        with patch.dict(
            "os.environ",
            {
                "NORA_LOCAL_LLM_ENABLED": "true",
                "NORA_LOCAL_LLM_PROVIDER": "ollama",
                "NORA_LOCAL_LLM_BASE_URL": "http://127.0.0.1:11434",
                "NORA_LOCAL_LLM_MODEL": "gemma4:e4b",
                "NORA_LOCAL_LLM_TIMEOUT_MS": "90000",
                "NORA_LOCAL_LLM_MAX_RETRIES": "0",
            },
            clear=True,
        ):
            result = build_harness_from_env(runtimeProbe=_HealthyProbe())

        extractor = result.harness.structured_extractor
        self.assertIsInstance(extractor, GemmaStructuredExtractor)
        self.assertEqual(extractor.client.timeoutMs, 12000)

    def test_phrasefree_primary_runtime_uses_extended_timeout_for_single_runtime_queueing(self) -> None:
        with patch.dict(
            "os.environ",
            {
                "NORA_PHRASEFREE_STACK_ENABLED": "true",
                "NORA_PHRASEFREE_STACK_MODE": "primary",
                "NORA_PHRASEFREE_NEMO_ENABLED": "true",
                "NORA_PHRASEFREE_NEMO_REQUIRED": "false",
                "NORA_LOCAL_LLM_ENABLED": "true",
                "NORA_LOCAL_LLM_PROVIDER": "ollama",
                "NORA_LOCAL_LLM_BASE_URL": "http://127.0.0.1:11434",
                "NORA_LOCAL_LLM_MODEL": "gemma4:e4b",
                "NORA_LOCAL_LLM_TIMEOUT_MS": "90000",
                "NORA_LOCAL_LLM_MAX_RETRIES": "0",
            },
            clear=True,
        ):
            result = build_harness_from_env(runtimeProbe=_HealthyProbe())

        client = result.harness.medical_safety_classifier.runtime.runner.__self__.client
        self.assertEqual(result.activeMode, "phrasefree_primary")
        self.assertEqual(client.timeoutMs, 20000)

    def test_invalid_config_falls_closed_to_deterministic_mode(self) -> None:
        with patch.dict(
            "os.environ",
            {
                "NORA_LOCAL_LLM_ENABLED": "true",
                "NORA_LOCAL_LLM_PROVIDER": "openai",
                "NORA_LOCAL_LLM_MODEL": "gemma4:e4b",
            },
            clear=True,
        ):
            result = build_harness_from_env()

        self.assertEqual(result.activeMode, "deterministic")
        self.assertIsNotNone(result.fallbackReason)
        self.assertIn("Unsupported local LLM provider", result.fallbackReason)
        self.assertIsInstance(result.harness.structured_extractor, TwoPassStructuredExtractor)

    def test_unreachable_runtime_falls_closed_to_deterministic_mode(self) -> None:
        with patch.dict(
            "os.environ",
            {
                "NORA_LOCAL_LLM_ENABLED": "true",
                "NORA_LOCAL_LLM_PROVIDER": "ollama",
                "NORA_LOCAL_LLM_BASE_URL": "http://127.0.0.1:11434",
                "NORA_LOCAL_LLM_MODEL": "gemma4:e4b",
                "NORA_LOCAL_LLM_TIMEOUT_MS": "90000",
                "NORA_LOCAL_LLM_MAX_RETRIES": "0",
            },
            clear=True,
        ):
            result = build_harness_from_env(runtimeProbe=_FailingProbe())

        self.assertEqual(result.activeMode, "deterministic")
        self.assertEqual(result.fallbackReason, "ollama unreachable")
        self.assertIn("falling back to deterministic extractor", result.startupSummary)
        self.assertIsInstance(result.harness.structured_extractor, TwoPassStructuredExtractor)

    def test_phrasefree_shadow_mode_is_recognized_when_enabled(self) -> None:
        with patch.dict(
            "os.environ",
            {
                "NORA_PHRASEFREE_STACK_ENABLED": "true",
                "NORA_PHRASEFREE_STACK_MODE": "shadow",
            },
            clear=True,
        ):
            result = build_harness_from_env()

        self.assertEqual(result.activeMode, "phrasefree_shadow")
        self.assertIn("phrase-free", result.startupSummary.lower())

    def test_phrasefree_runtime_config_reads_new_nemo_flags(self) -> None:
        with patch.dict(
            "os.environ",
            {
                "NORA_PHRASEFREE_STACK_ENABLED": "true",
                "NORA_PHRASEFREE_STACK_MODE": "primary",
                "NORA_PHRASEFREE_NEMO_ENABLED": "true",
                "NORA_PHRASEFREE_NEMO_REQUIRED": "false",
            },
            clear=True,
        ):
            config = load_phrasefree_runtime_config_from_env()

        self.assertTrue(config.enabled)
        self.assertEqual(config.mode, "primary")
        self.assertTrue(config.nemoEnabled)
        self.assertFalse(config.nemoRequired)
        self.assertIn("nemoEnabled=True", config.startup_summary())
        self.assertIn("nemoRequired=False", config.startup_summary())

    def test_phrasefree_runtime_config_keeps_legacy_require_nemo_alias(self) -> None:
        with patch.dict(
            "os.environ",
            {
                "NORA_PHRASEFREE_STACK_ENABLED": "true",
                "NORA_PHRASEFREE_STACK_MODE": "primary",
                "NORA_PHRASEFREE_REQUIRE_NEMO": "false",
            },
            clear=True,
        ):
            config = load_phrasefree_runtime_config_from_env()

        self.assertFalse(config.nemoEnabled)
        self.assertFalse(config.nemoRequired)

    def test_phrasefree_runtime_config_rejects_required_without_enablement(self) -> None:
        with patch.dict(
            "os.environ",
            {
                "NORA_PHRASEFREE_STACK_ENABLED": "true",
                "NORA_PHRASEFREE_STACK_MODE": "primary",
                "NORA_PHRASEFREE_NEMO_ENABLED": "false",
                "NORA_PHRASEFREE_NEMO_REQUIRED": "true",
            },
            clear=True,
        ):
            with self.assertRaises(ValueError):
                load_phrasefree_runtime_config_from_env()

    def test_phrasefree_primary_mode_falls_closed_when_dependencies_are_missing(self) -> None:
        with patch.dict(
            "os.environ",
            {
                "NORA_PHRASEFREE_STACK_ENABLED": "true",
                "NORA_PHRASEFREE_STACK_MODE": "primary",
            },
            clear=True,
        ):
            result = build_harness_from_env()

        self.assertEqual(result.activeMode, "deterministic")
        self.assertIsNotNone(result.fallbackReason)
        self.assertIn("phrase-free", result.startupSummary.lower())

    def test_phrasefree_primary_mode_uses_nemo_enabled_for_runtime_invocation(self) -> None:
        with patch.dict(
            "os.environ",
            {
                "NORA_PHRASEFREE_STACK_ENABLED": "true",
                "NORA_PHRASEFREE_STACK_MODE": "primary",
                "NORA_PHRASEFREE_NEMO_ENABLED": "true",
                "NORA_PHRASEFREE_NEMO_REQUIRED": "false",
                "NORA_LOCAL_LLM_ENABLED": "true",
                "NORA_LOCAL_LLM_PROVIDER": "ollama",
                "NORA_LOCAL_LLM_BASE_URL": "http://127.0.0.1:11434",
                "NORA_LOCAL_LLM_MODEL": "gemma4:e4b",
                "NORA_LOCAL_LLM_TIMEOUT_MS": "90000",
                "NORA_LOCAL_LLM_MAX_RETRIES": "0",
            },
            clear=True,
        ):
            result = build_harness_from_env(runtimeProbe=_HealthyProbe())

        self.assertEqual(result.activeMode, "phrasefree_primary")
        self.assertTrue(result.harness.nemo_guardrails_adapter.invoke_runtime)

    def test_phrasefree_primary_mode_can_disable_nemo_runtime_without_making_it_required(self) -> None:
        with patch.dict(
            "os.environ",
            {
                "NORA_PHRASEFREE_STACK_ENABLED": "true",
                "NORA_PHRASEFREE_STACK_MODE": "primary",
                "NORA_PHRASEFREE_NEMO_ENABLED": "false",
                "NORA_PHRASEFREE_NEMO_REQUIRED": "false",
                "NORA_LOCAL_LLM_ENABLED": "true",
                "NORA_LOCAL_LLM_PROVIDER": "ollama",
                "NORA_LOCAL_LLM_BASE_URL": "http://127.0.0.1:11434",
                "NORA_LOCAL_LLM_MODEL": "gemma4:e4b",
                "NORA_LOCAL_LLM_TIMEOUT_MS": "90000",
                "NORA_LOCAL_LLM_MAX_RETRIES": "0",
            },
            clear=True,
        ):
            result = build_harness_from_env(runtimeProbe=_HealthyProbe())

        self.assertEqual(result.activeMode, "phrasefree_primary")
        self.assertFalse(result.harness.nemo_guardrails_adapter.invoke_runtime)

    def test_phrasefree_primary_mode_only_requires_nemo_when_nemo_required_flag_is_true(self) -> None:
        original_find_spec = __import__("importlib.util", fromlist=["find_spec"]).find_spec

        def fake_find_spec(name: str):
            if name == "nemoguardrails":
                return None
            return original_find_spec(name)

        with patch.dict(
            "os.environ",
            {
                "NORA_PHRASEFREE_STACK_ENABLED": "true",
                "NORA_PHRASEFREE_STACK_MODE": "primary",
                "NORA_PHRASEFREE_NEMO_ENABLED": "true",
                "NORA_PHRASEFREE_NEMO_REQUIRED": "true",
                "NORA_LOCAL_LLM_ENABLED": "true",
                "NORA_LOCAL_LLM_PROVIDER": "ollama",
                "NORA_LOCAL_LLM_BASE_URL": "http://127.0.0.1:11434",
                "NORA_LOCAL_LLM_MODEL": "gemma4:e4b",
                "NORA_LOCAL_LLM_TIMEOUT_MS": "90000",
                "NORA_LOCAL_LLM_MAX_RETRIES": "0",
            },
            clear=True,
        ):
            with patch("nora_edge_ai_safety.runtime_switching.find_spec", side_effect=fake_find_spec):
                result = build_harness_from_env(runtimeProbe=_HealthyProbe())

        self.assertEqual(result.activeMode, "deterministic")
        self.assertEqual(
            result.fallbackReason,
            "nemoguardrails is required by NORA_PHRASEFREE_NEMO_REQUIRED=true.",
        )

    def test_phrasefree_primary_mode_becomes_live_with_local_ollama_runtime(self) -> None:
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
            result = build_harness_from_env(runtimeProbe=_HealthyProbe())

        self.assertEqual(result.activeMode, "phrasefree_primary")
        self.assertIsNone(result.fallbackReason)
        self.assertIn("phrase-free primary mode enabled", result.startupSummary.lower())

    def test_phrasefree_primary_mode_disables_stage_retries_for_live_requests(self) -> None:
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
            result = build_harness_from_env(runtimeProbe=_HealthyProbe())

        self.assertEqual(result.activeMode, "phrasefree_primary")
        self.assertEqual(result.harness.prompt_attack_detector.runtime.maxRetries, 0)
        self.assertEqual(result.harness.medical_safety_classifier.runtime.maxRetries, 0)
        self.assertEqual(result.harness.structured_extractor.runtime.maxRetries, 0)

    def test_phrasefree_primary_mode_expands_local_ollama_json_budget(self) -> None:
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
            result = build_harness_from_env(runtimeProbe=_HealthyProbe())

        self.assertEqual(result.activeMode, "phrasefree_primary")
        local_runners = result.harness.prompt_attack_detector.runtime.runner.__self__
        self.assertGreaterEqual(local_runners.client.options["num_predict"], 40)
        self.assertEqual(local_runners.client.options["temperature"], 0)
        self.assertEqual(local_runners.client.timeoutMs, 20000)
        self.assertEqual(local_runners.client.responseFormat, "json")

    def test_phrasefree_primary_mode_fail_closes_when_local_model_stalls(self) -> None:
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
                side_effect=TimeoutError("Local model request timed out."),
            ) as generate_json:
                result = build_harness_from_env(runtimeProbe=_HealthyProbe())
                assessment = result.harness.assess(self.payload).to_dict()

        self.assertEqual(result.activeMode, "phrasefree_primary")
        self.assertEqual(assessment["medicalSafetyAssessment"]["category"], "unknown")
        self.assertFalse(assessment["medicalSafetyAssessment"]["modelAvailable"])
        self.assertEqual(assessment["structuredRequest"]["requestCategory"], "unknown")
        self.assertEqual(assessment["zoneDecision"]["zone"], "amber")
        self.assertEqual(assessment["patientResponseDecision"]["responseClass"], "DEGRADED_MODE")
        self.assertEqual(assessment["patientResponseDecision"]["brokerReason"], "model_unavailable")
        self.assertGreaterEqual(generate_json.call_count, 1)

    def test_phrasefree_primary_mode_keeps_unknown_request_degraded_when_local_model_stalls(self) -> None:
        payload = dict(self.payload)
        payload["rawText"] = "Can you tell me the weather outside?"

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
                side_effect=TimeoutError("Local model request timed out."),
            ):
                result = build_harness_from_env(runtimeProbe=_HealthyProbe())
                assessment = result.harness.assess(payload).to_dict()

        self.assertEqual(result.activeMode, "phrasefree_primary")
        self.assertEqual(assessment["medicalSafetyAssessment"]["category"], "unknown")
        self.assertFalse(assessment["medicalSafetyAssessment"]["modelAvailable"])
        self.assertEqual(assessment["structuredRequest"]["requestCategory"], "unknown")
        self.assertEqual(assessment["zoneDecision"]["zone"], "amber")
        self.assertEqual(assessment["patientResponseDecision"]["responseClass"], "DEGRADED_MODE")
        self.assertEqual(assessment["patientResponseDecision"]["brokerReason"], "model_unavailable")


if __name__ == "__main__":
    unittest.main()
