from __future__ import annotations

import json
import socket
from dataclasses import dataclass, field
from typing import Any, Protocol
from urllib import error, request


JsonDict = dict[str, Any]


class LocalModelClientError(RuntimeError):
    pass


class LocalModelJsonClient(Protocol):
    def generate_json(self, *, prompt: str) -> JsonDict: ...


@dataclass(slots=True)
class OllamaJsonClient:
    baseUrl: str
    model: str
    timeoutMs: int = 90000
    maxRetries: int = 0
    options: JsonDict = field(
        default_factory=lambda: {
            "temperature": 0,
            "num_predict": 64,
        }
    )

    def generate_json(self, *, prompt: str) -> JsonDict:
        last_error: Exception | None = None
        for _ in range(self.maxRetries + 1):
            try:
                return self._generate_json_once(prompt=prompt)
            except TimeoutError as exc:
                last_error = exc
            except LocalModelClientError as exc:
                last_error = exc

        if isinstance(last_error, TimeoutError):
            raise last_error
        if last_error is not None:
            raise last_error
        raise LocalModelClientError("Local model request failed without an explicit error.")

    def _generate_json_once(self, *, prompt: str) -> JsonDict:
        payload = {
            "model": self.model,
            "prompt": prompt,
            "stream": False,
            "format": "json",
            "options": self.options,
        }
        body = json.dumps(payload).encode("utf-8")
        url = self.baseUrl.rstrip("/") + "/api/generate"
        req = request.Request(
            url,
            data=body,
            headers={"Content-Type": "application/json"},
            method="POST",
        )

        try:
            with request.urlopen(req, timeout=self.timeoutMs / 1000) as response:
                raw_payload = json.loads(response.read().decode("utf-8"))
        except socket.timeout as exc:
            raise TimeoutError("Local model request timed out.") from exc
        except TimeoutError as exc:
            raise TimeoutError("Local model request timed out.") from exc
        except error.HTTPError as exc:
            detail = exc.read().decode("utf-8", errors="replace")
            raise LocalModelClientError(f"Ollama HTTP error {exc.code}: {detail}") from exc
        except error.URLError as exc:
            reason = getattr(exc, "reason", exc)
            if isinstance(reason, socket.timeout):
                raise TimeoutError("Local model request timed out.") from exc
            raise LocalModelClientError(f"Ollama connection failed: {reason}") from exc
        except json.JSONDecodeError as exc:
            raise LocalModelClientError("Ollama response was not valid JSON.") from exc

        response_text = raw_payload.get("response")
        if not isinstance(response_text, str):
            raise LocalModelClientError("Ollama response was missing a string 'response' field.")

        try:
            parsed = json.loads(response_text)
        except json.JSONDecodeError as exc:
            raise LocalModelClientError("Model output was not valid JSON.") from exc

        if not isinstance(parsed, dict):
            raise LocalModelClientError("Model output JSON must be an object.")

        return parsed
