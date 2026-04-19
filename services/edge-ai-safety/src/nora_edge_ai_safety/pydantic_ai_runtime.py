from __future__ import annotations

from dataclasses import dataclass
from importlib.util import find_spec
from typing import Any, Callable


class PydanticAIRuntimeUnavailable(RuntimeError):
    pass


def ensure_pydantic_ai_available() -> None:
    if find_spec("pydantic_ai") is None:
        raise PydanticAIRuntimeUnavailable("pydantic_ai is not installed in the Python environment.")


@dataclass(slots=True)
class PydanticAIStageRuntime:
    stageName: str
    runner: Callable[..., dict[str, Any]] | None = None
    maxRetries: int = 2

    def run(self, **kwargs: Any) -> dict[str, Any]:
        if self.runner is None:
            ensure_pydantic_ai_available()
            raise PydanticAIRuntimeUnavailable(
                f"{self.stageName} runner is not configured yet even though pydantic_ai is installed."
            )

        last_exc: Exception | None = None
        for _ in range(self.maxRetries + 1):
            try:
                payload = self.runner(**kwargs)
                if not isinstance(payload, dict):
                    raise TypeError(f"{self.stageName} runner must return a dict payload.")
                return payload
            except Exception as exc:  # pragma: no cover - retries are exercised indirectly
                last_exc = exc
        assert last_exc is not None
        raise last_exc
