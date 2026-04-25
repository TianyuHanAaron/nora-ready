from __future__ import annotations

from .runtime_switching import build_harness_from_env
from .runtime_warmup import warm_local_model_runtime


def create_app() -> object:
    try:
        from fastapi import FastAPI, HTTPException
    except ModuleNotFoundError as exc:  # pragma: no cover - dependency optional in this repo state
        raise RuntimeError(
            "FastAPI is not installed. Install the Python service dependencies with uv before running the HTTP service."
        ) from exc

    app = FastAPI(title="NORA Edge AI Safety", version="0.1.0")
    harness_build = build_harness_from_env()
    warmup_summary = warm_local_model_runtime(harness_build.localModelRuntime)
    harness = harness_build.harness

    @app.get("/health")
    def health() -> dict[str, str]:
        return {
            "status": "ok",
            "service": "edge-ai-safety",
            "activeMode": harness_build.activeMode,
            "startupSummary": (
                f"{harness_build.startupSummary} {warmup_summary}".strip()
                if warmup_summary
                else harness_build.startupSummary
            ),
        }

    @app.post("/assess")
    def assess(payload: dict) -> dict:
        try:
            return harness.assess(payload).to_dict()
        except KeyError as exc:
            raise HTTPException(status_code=400, detail=f"Missing required field: {exc}") from exc

    return app
