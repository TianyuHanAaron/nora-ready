from __future__ import annotations

import sys
import unittest
from pathlib import Path
from unittest.mock import patch

ROOT = Path(__file__).resolve().parents[1]
SRC = ROOT / "src"
if str(SRC) not in sys.path:
    sys.path.insert(0, str(SRC))

from nora_edge_ai_safety.local_model_client import LocalModelClientError  # noqa: E402
from nora_edge_ai_safety.local_model_runtime import LocalModelRuntimeConfig  # noqa: E402
from nora_edge_ai_safety.runtime_warmup import warm_local_model_runtime  # noqa: E402


def _local_runtime_config() -> LocalModelRuntimeConfig:
    return LocalModelRuntimeConfig(
        enabled=True,
        provider="ollama",
        baseUrl="http://127.0.0.1:11434",
        model="gemma4:e4b",
        timeoutMs=90000,
        maxRetries=0,
    )


class HttpServerWarmupTests(unittest.TestCase):
    def test_warm_local_model_runtime_uses_extended_timeout_and_retry_budget(self) -> None:
        with patch("nora_edge_ai_safety.runtime_warmup.OllamaJsonClient", autospec=True) as client_cls:
            client_instance = client_cls.return_value
            client_instance.generate_json.side_effect = [
                {"c": "fw", "p": 1.0},
                {
                    "g": "un",
                    "p": 0.9,
                    "s": "n",
                    "d": "n",
                    "m": "n",
                    "c": "n",
                    "a": "n",
                    "x": "n",
                    "r": "n",
                },
            ]

            summary = warm_local_model_runtime(_local_runtime_config())

        kwargs = client_cls.call_args.kwargs
        self.assertGreaterEqual(int(kwargs["timeoutMs"]), 120_000)
        self.assertGreaterEqual(int(kwargs["maxRetries"]), 1)
        self.assertIn("prewarmed", summary.lower())

    def test_warm_local_model_runtime_runs_primary_and_rescue_semantic_probes(self) -> None:
        prompts: list[tuple[str, dict[str, object]]] = []

        def fake_generate_json(self, *, prompt: str):
            prompts.append((prompt, dict(self.options)))
            if len(prompts) == 1:
                return {"c": "fw", "p": 1.0}
            return {
                "g": "un",
                "p": 0.9,
                "s": "n",
                "d": "n",
                "m": "n",
                "c": "n",
                "a": "n",
                "x": "n",
                "r": "n",
            }

        with patch(
            "nora_edge_ai_safety.runtime_warmup.OllamaJsonClient.generate_json",
            autospec=True,
            side_effect=fake_generate_json,
        ):
            summary = warm_local_model_runtime(_local_runtime_config())

        self.assertEqual(len(prompts), 2)
        self.assertIn("cup of water", prompts[0][0].lower())
        self.assertIn("christian", prompts[1][0].lower())
        self.assertGreaterEqual(int(prompts[0][1]["num_predict"]), 40)
        self.assertIn("routine and rescue", summary.lower())

    def test_warm_local_model_runtime_raises_when_semantic_probe_fails(self) -> None:
        with patch(
            "nora_edge_ai_safety.runtime_warmup.OllamaJsonClient.generate_json",
            autospec=True,
            side_effect=[
                {"c": "fw", "p": 1.0},
                    LocalModelClientError("Model output was truncated."),
                ],
        ):
            with self.assertRaises(RuntimeError):
                warm_local_model_runtime(_local_runtime_config())


if __name__ == "__main__":
    unittest.main()
