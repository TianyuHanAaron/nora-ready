from __future__ import annotations

from .pipeline import HarnessConfig, SafetyHarness


def create_app() -> object:
    try:
        from fastapi import FastAPI, HTTPException
    except ModuleNotFoundError as exc:  # pragma: no cover - dependency optional in this repo state
        raise RuntimeError(
            "FastAPI is not installed. Install the Python service dependencies with uv before running the HTTP service."
        ) from exc

    app = FastAPI(title="NORA Edge AI Safety", version="0.1.0")
    harness = SafetyHarness(HarnessConfig())

    @app.get("/health")
    def health() -> dict[str, str]:
        return {"status": "ok"}

    @app.post("/assess")
    def assess(payload: dict) -> dict:
        try:
            return harness.assess(payload).to_dict()
        except KeyError as exc:
            raise HTTPException(status_code=400, detail=f"Missing required field: {exc}") from exc

    return app
