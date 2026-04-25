from __future__ import annotations

import json
import os
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer

from .pipeline import SafetyHarness
from .runtime_switching import build_harness_from_env
from .runtime_warmup import warm_local_model_runtime


class _EdgeAiSafetyHandler(BaseHTTPRequestHandler):
    harness: SafetyHarness | None = None
    active_mode: str = "deterministic"
    startup_summary: str = "Deterministic runtime active."
    server_version = "NoraEdgeAiSafety/0.1"

    def do_GET(self) -> None:  # noqa: N802
        if self.path != "/health":
            self._write_json(404, {"error": "not_found"})
            return

        self._write_json(
            {
                "status": "ok",
                "service": "edge-ai-safety",
                "activeMode": self.active_mode,
                "startupSummary": self.startup_summary,
            }
        )

    def do_POST(self) -> None:  # noqa: N802
        if self.path != "/assess":
            self._write_json(404, {"error": "not_found"})
            return

        try:
            content_length = int(self.headers.get("Content-Length", "0"))
        except ValueError:
            self._write_json(400, {"error": "invalid_content_length"})
            return

        try:
            raw_body = self.rfile.read(content_length)
            payload = json.loads(raw_body.decode("utf-8") or "{}")
        except json.JSONDecodeError as exc:
            self._write_json(400, {"error": "invalid_json", "detail": str(exc)})
            return

        try:
            if self.harness is None:
                raise RuntimeError("edge-ai-safety harness not initialized")
            result = self.harness.assess(payload).to_dict()
        except KeyError as exc:
            self._write_json(400, {"error": "missing_required_field", "detail": str(exc)})
            return
        except Exception as exc:  # pragma: no cover - defensive runtime path
            self._write_json(500, {"error": "internal_error", "detail": str(exc)})
            return

        self._write_json(result)

    def log_message(self, fmt: str, *args: object) -> None:
        print(f"{self.address_string()} - {fmt % args}")

    def _write_json(self, status: int | dict[str, object], payload: dict[str, object] | None = None) -> None:
        response_status = status if isinstance(status, int) else 200
        response_payload = payload if payload is not None else status
        body = json.dumps(response_payload).encode("utf-8")

        self.send_response(response_status)
        self.send_header("Content-Type", "application/json")
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)

def main() -> None:
    harness_build = build_harness_from_env()
    host = os.environ.get("EDGE_AI_SAFETY_HOST", "127.0.0.1")
    port = int(os.environ.get("EDGE_AI_SAFETY_PORT", "4020"))
    warmup_summary = warm_local_model_runtime(harness_build.localModelRuntime)
    _EdgeAiSafetyHandler.harness = harness_build.harness
    _EdgeAiSafetyHandler.active_mode = harness_build.activeMode
    _EdgeAiSafetyHandler.startup_summary = (
        f"{harness_build.startupSummary} {warmup_summary}".strip()
        if warmup_summary
        else harness_build.startupSummary
    )
    server = ThreadingHTTPServer((host, port), _EdgeAiSafetyHandler)

    print(_EdgeAiSafetyHandler.startup_summary)
    print(f"NORA edge AI safety server listening on http://{host}:{port}")

    try:
        server.serve_forever()
    except KeyboardInterrupt:
        print("Stopping NORA edge AI safety server.")
    finally:
        server.server_close()


if __name__ == "__main__":
    main()
