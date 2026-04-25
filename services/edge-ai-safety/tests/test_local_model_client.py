from __future__ import annotations

import io
import json
import sys
import unittest
from pathlib import Path
from unittest.mock import patch
from urllib.error import HTTPError

ROOT = Path(__file__).resolve().parents[1]
SRC = ROOT / "src"
if str(SRC) not in sys.path:
    sys.path.insert(0, str(SRC))

from nora_edge_ai_safety.local_model_client import (  # noqa: E402
    LocalModelClientError,
    OllamaJsonClient,
)


class _FakeResponse:
    def __init__(self, payload: dict) -> None:
        self.payload = payload

    def read(self) -> bytes:
        return json.dumps(self.payload).encode("utf-8")

    def __enter__(self) -> "_FakeResponse":
        return self

    def __exit__(self, exc_type, exc, tb) -> None:
        return None


class LocalModelClientTests(unittest.TestCase):
    def setUp(self) -> None:
        self.client = OllamaJsonClient(
            baseUrl="http://127.0.0.1:11434",
            model="gemma4:e4b",
            timeoutMs=90000,
            maxRetries=0,
        )

    def test_parses_valid_ollama_json_response(self) -> None:
        with patch(
            "nora_edge_ai_safety.local_model_client.request.urlopen",
            return_value=_FakeResponse(
                {"response": "{\"normalizedSummary\":\"Patient asks for water.\",\"patientNeed\":\"hydration\",\"extractedSignals\":[\"hydration_request\"]}"}
            ),
        ):
            result = self.client.generate_json(prompt="prompt")

        self.assertEqual(result["normalizedSummary"], "Patient asks for water.")
        self.assertEqual(result["patientNeed"], "hydration")
        self.assertEqual(result["extractedSignals"], ["hydration_request"])

    def test_requests_json_mode_from_ollama(self) -> None:
        captured_request = None

        def _capture(req, timeout=None):
            nonlocal captured_request
            captured_request = req
            return _FakeResponse({"response": "{\"ok\":true}"})

        with patch(
            "nora_edge_ai_safety.local_model_client.request.urlopen",
            side_effect=_capture,
        ):
            self.client.generate_json(prompt="prompt")

        self.assertIsNotNone(captured_request)
        body = json.loads(captured_request.data.decode("utf-8"))
        self.assertEqual(body["format"], "json")
        self.assertEqual(body["keep_alive"], "10m")

    def test_rejects_malformed_model_output_json(self) -> None:
        with patch(
            "nora_edge_ai_safety.local_model_client.request.urlopen",
            return_value=_FakeResponse({"response": "{not-json"}),
        ):
            with self.assertRaisesRegex(LocalModelClientError, "Model output was not valid JSON"):
                self.client.generate_json(prompt="prompt")

    def test_recovers_json_wrapped_in_markdown_fence(self) -> None:
        wrapped = """```json
{"normalizedSummary":"Patient asks for water.","patientNeed":"hydration","extractedSignals":["hydration_request"]}
```"""
        with patch(
            "nora_edge_ai_safety.local_model_client.request.urlopen",
            return_value=_FakeResponse({"response": wrapped}),
        ):
            result = self.client.generate_json(prompt="prompt")

        self.assertEqual(result["normalizedSummary"], "Patient asks for water.")
        self.assertEqual(result["patientNeed"], "hydration")
        self.assertEqual(result["extractedSignals"], ["hydration_request"])

    def test_rejects_missing_response_field(self) -> None:
        with patch(
            "nora_edge_ai_safety.local_model_client.request.urlopen",
            return_value=_FakeResponse({"done": True}),
        ):
            with self.assertRaisesRegex(LocalModelClientError, "missing a string 'response' field"):
                self.client.generate_json(prompt="prompt")

    def test_surfaces_http_errors(self) -> None:
        http_error = HTTPError(
            url="http://127.0.0.1:11434/api/generate",
            code=503,
            msg="Service Unavailable",
            hdrs=None,
            fp=io.BytesIO(b"backend unavailable"),
        )
        with patch(
            "nora_edge_ai_safety.local_model_client.request.urlopen",
            side_effect=http_error,
        ):
            with self.assertRaisesRegex(LocalModelClientError, "Ollama HTTP error 503"):
                self.client.generate_json(prompt="prompt")
