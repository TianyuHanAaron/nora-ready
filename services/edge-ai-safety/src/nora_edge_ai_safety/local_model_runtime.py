from __future__ import annotations

import os
from dataclasses import dataclass


def _parse_bool(value: str | None, *, default: bool) -> bool:
    if value is None:
        return default
    return value.strip().lower() in {"1", "true", "yes", "on"}


@dataclass(frozen=True, slots=True)
class LocalModelRuntimeConfig:
    enabled: bool
    provider: str
    baseUrl: str
    model: str
    timeoutMs: int
    maxRetries: int

    def startup_summary(self) -> str:
        status = "enabled" if self.enabled else "disabled"
        return (
            f"Local model runtime {status}: provider={self.provider} "
            f"model={self.model} base_url={self.baseUrl} "
            f"timeout_ms={self.timeoutMs} max_retries={self.maxRetries}"
        )


def load_local_model_runtime_config_from_env() -> LocalModelRuntimeConfig:
    enabled = _parse_bool(os.environ.get("NORA_LOCAL_LLM_ENABLED"), default=False)
    provider_value = os.environ.get("NORA_LOCAL_LLM_PROVIDER")
    base_url_value = os.environ.get("NORA_LOCAL_LLM_BASE_URL")
    model_value = os.environ.get("NORA_LOCAL_LLM_MODEL")

    provider = (provider_value.strip().lower() if provider_value is not None else "ollama")
    base_url = (base_url_value.strip() if base_url_value is not None else "http://127.0.0.1:11434")
    model = (model_value.strip() if model_value is not None else "gemma4:e4b")
    timeout_ms = int((os.environ.get("NORA_LOCAL_LLM_TIMEOUT_MS") or "90000").strip())
    max_retries = int((os.environ.get("NORA_LOCAL_LLM_MAX_RETRIES") or "0").strip())

    if enabled:
        if provider != "ollama":
            raise ValueError(
                "Unsupported local LLM provider for Stage 1 runtime preparation: "
                f"{provider}. Only 'ollama' is supported."
            )
        if not base_url:
            raise ValueError("NORA_LOCAL_LLM_BASE_URL must be set when NORA_LOCAL_LLM_ENABLED=true.")
        if not model:
            raise ValueError("NORA_LOCAL_LLM_MODEL must be set when NORA_LOCAL_LLM_ENABLED=true.")
        if timeout_ms <= 0:
            raise ValueError("NORA_LOCAL_LLM_TIMEOUT_MS must be a positive integer.")
        if max_retries < 0:
            raise ValueError("NORA_LOCAL_LLM_MAX_RETRIES must be zero or greater.")

    return LocalModelRuntimeConfig(
        enabled=enabled,
        provider=provider,
        baseUrl=base_url,
        model=model,
        timeoutMs=timeout_ms,
        maxRetries=max_retries,
    )
