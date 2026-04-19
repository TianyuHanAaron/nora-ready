from __future__ import annotations

import os
from dataclasses import dataclass
from importlib.util import find_spec


def _parse_bool(value: str | None, *, default: bool) -> bool:
    if value is None:
        return default
    normalized = value.strip().lower()
    if normalized in {"1", "true", "yes", "on"}:
        return True
    if normalized in {"0", "false", "no", "off"}:
        return False
    raise ValueError(f"Expected a boolean value, got: {value}")


@dataclass(frozen=True, slots=True)
class PhraseFreeRuntimeConfig:
    enabled: bool
    mode: str
    requireNemo: bool

    def startup_summary(self) -> str:
        return (
            "Phrase-free semantic stack "
            f"{'enabled' if self.enabled else 'disabled'} in {self.mode} mode; "
            f"requireNemo={self.requireNemo}."
        )


def load_phrasefree_runtime_config_from_env() -> PhraseFreeRuntimeConfig:
    enabled = _parse_bool(os.environ.get("NORA_PHRASEFREE_STACK_ENABLED"), default=False)
    mode = (os.environ.get("NORA_PHRASEFREE_STACK_MODE") or "shadow").strip().lower()
    if mode not in {"shadow", "primary"}:
        raise ValueError("NORA_PHRASEFREE_STACK_MODE must be 'shadow' or 'primary'.")
    require_nemo = _parse_bool(os.environ.get("NORA_PHRASEFREE_REQUIRE_NEMO"), default=True)
    return PhraseFreeRuntimeConfig(enabled=enabled, mode=mode, requireNemo=require_nemo)


def phrasefree_dependencies_available(*, require_nemo: bool) -> tuple[bool, list[str]]:
    missing: list[str] = []
    if find_spec("pydantic_ai") is None:
        missing.append("pydantic_ai")
    if require_nemo and find_spec("nemoguardrails") is None:
        missing.append("nemoguardrails")
    return (not missing, missing)
