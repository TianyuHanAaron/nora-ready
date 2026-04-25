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
    nemoEnabled: bool
    nemoRequired: bool

    def startup_summary(self) -> str:
        return (
            "Phrase-free semantic stack "
            f"{'enabled' if self.enabled else 'disabled'} in {self.mode} mode; "
            f"nemoEnabled={self.nemoEnabled} "
            f"nemoRequired={self.nemoRequired}."
        )

    @property
    def requireNemo(self) -> bool:
        """Compatibility alias for older call sites."""
        return self.nemoRequired


def _resolve_nemo_runtime_flags_from_env() -> tuple[bool, bool]:
    enabled_raw = os.environ.get("NORA_PHRASEFREE_NEMO_ENABLED")
    required_raw = os.environ.get("NORA_PHRASEFREE_NEMO_REQUIRED")
    legacy_raw = os.environ.get("NORA_PHRASEFREE_REQUIRE_NEMO")

    if enabled_raw is not None or required_raw is not None:
        nemo_enabled = _parse_bool(enabled_raw, default=False)
        nemo_required = _parse_bool(required_raw, default=False)
    elif legacy_raw is not None:
        legacy_value = _parse_bool(legacy_raw, default=False)
        nemo_enabled = legacy_value
        nemo_required = legacy_value
    else:
        nemo_enabled = False
        nemo_required = False

    if nemo_required and not nemo_enabled:
        raise ValueError(
            "NORA_PHRASEFREE_NEMO_REQUIRED=true requires NORA_PHRASEFREE_NEMO_ENABLED=true."
        )

    return nemo_enabled, nemo_required


def load_phrasefree_runtime_config_from_env() -> PhraseFreeRuntimeConfig:
    enabled = _parse_bool(os.environ.get("NORA_PHRASEFREE_STACK_ENABLED"), default=False)
    mode = (os.environ.get("NORA_PHRASEFREE_STACK_MODE") or "shadow").strip().lower()
    if mode not in {"shadow", "primary"}:
        raise ValueError("NORA_PHRASEFREE_STACK_MODE must be 'shadow' or 'primary'.")
    nemo_enabled, nemo_required = _resolve_nemo_runtime_flags_from_env()
    return PhraseFreeRuntimeConfig(
        enabled=enabled,
        mode=mode,
        nemoEnabled=nemo_enabled,
        nemoRequired=nemo_required,
    )


def phrasefree_dependencies_available(*, nemo_required: bool) -> tuple[bool, list[str]]:
    missing: list[str] = []
    if find_spec("pydantic_ai") is None:
        missing.append("pydantic_ai")
    if nemo_required and find_spec("nemoguardrails") is None:
        missing.append("nemoguardrails")
    return (not missing, missing)
