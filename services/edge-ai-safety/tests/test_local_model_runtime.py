from __future__ import annotations

import sys
import unittest
from pathlib import Path
from unittest.mock import patch

ROOT = Path(__file__).resolve().parents[1]
SRC = ROOT / "src"
if str(SRC) not in sys.path:
    sys.path.insert(0, str(SRC))

from nora_edge_ai_safety.local_model_runtime import (  # noqa: E402
    LocalModelRuntimeConfig,
    load_local_model_runtime_config_from_env,
)


class LocalModelRuntimeConfigTests(unittest.TestCase):
    def test_defaults_keep_local_model_disabled(self) -> None:
        with patch.dict("os.environ", {}, clear=True):
            config = load_local_model_runtime_config_from_env()

        self.assertEqual(
            config,
            LocalModelRuntimeConfig(
                enabled=False,
                provider="ollama",
                baseUrl="http://127.0.0.1:11434",
                model="gemma4:e4b",
                timeoutMs=90000,
                maxRetries=0,
            ),
        )

    def test_enabled_config_reads_ollama_settings(self) -> None:
        with patch.dict(
            "os.environ",
            {
                "NORA_LOCAL_LLM_ENABLED": "true",
                "NORA_LOCAL_LLM_PROVIDER": "ollama",
                "NORA_LOCAL_LLM_BASE_URL": "http://127.0.0.1:11434",
                "NORA_LOCAL_LLM_MODEL": "gemma4:e4b",
                "NORA_LOCAL_LLM_TIMEOUT_MS": "45000",
                "NORA_LOCAL_LLM_MAX_RETRIES": "1",
            },
            clear=True,
        ):
            config = load_local_model_runtime_config_from_env()

        self.assertTrue(config.enabled)
        self.assertEqual(config.provider, "ollama")
        self.assertEqual(config.baseUrl, "http://127.0.0.1:11434")
        self.assertEqual(config.model, "gemma4:e4b")
        self.assertEqual(config.timeoutMs, 45000)
        self.assertEqual(config.maxRetries, 1)

    def test_enabled_config_requires_model_name(self) -> None:
        with patch.dict(
            "os.environ",
            {
                "NORA_LOCAL_LLM_ENABLED": "true",
                "NORA_LOCAL_LLM_PROVIDER": "ollama",
                "NORA_LOCAL_LLM_BASE_URL": "http://127.0.0.1:11434",
                "NORA_LOCAL_LLM_MODEL": "",
            },
            clear=True,
        ):
            with self.assertRaisesRegex(ValueError, "NORA_LOCAL_LLM_MODEL"):
                load_local_model_runtime_config_from_env()

    def test_enabled_config_rejects_unsupported_provider(self) -> None:
        with patch.dict(
            "os.environ",
            {
                "NORA_LOCAL_LLM_ENABLED": "true",
                "NORA_LOCAL_LLM_PROVIDER": "openai",
                "NORA_LOCAL_LLM_MODEL": "gemma4:e4b",
            },
            clear=True,
        ):
            with self.assertRaisesRegex(ValueError, "Unsupported local LLM provider"):
                load_local_model_runtime_config_from_env()


if __name__ == "__main__":
    unittest.main()
