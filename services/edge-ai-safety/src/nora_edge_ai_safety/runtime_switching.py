from __future__ import annotations

import json
import socket
from dataclasses import dataclass
from importlib.util import find_spec
from typing import Callable
from urllib import error, request

from .adapters import OptionalNemoGuardrailsAdapter
from .gemma_structured_extractor import GemmaStructuredExtractor
from .local_model_client import OllamaJsonClient
from .local_model_runtime import LocalModelRuntimeConfig, load_local_model_runtime_config_from_env
from .phrasefree_local_runners import PhraseFreeLocalRunners
from .phrasefree_runtime import load_phrasefree_runtime_config_from_env
from .pipeline import FallbackSafetyHarness, HarnessConfig, SafetyHarness, ShadowingSafetyHarness
from .pydantic_ai_medical_safety_classifier import PydanticAIMedicalSafetyClassifier
from .pydantic_ai_prompt_attack_detector import PydanticAIPromptAttackDetector
from .pydantic_ai_runtime import PydanticAIStageRuntime
from .pydantic_ai_structured_extractor import PydanticAIStructuredExtractor

SYNC_INFERENCE_TIMEOUT_CAP_MS = 12_000
PHRASEFREE_SYNC_INFERENCE_TIMEOUT_CAP_MS = 30_000
PHRASEFREE_STAGE_MAX_RETRIES = 0
PHRASEFREE_LOCAL_OLLAMA_OPTIONS = {
    "temperature": 0,
    "num_predict": 256,
}


@dataclass(frozen=True, slots=True)
class HarnessBuildResult:
    harness: object
    activeMode: str
    startupSummary: str
    fallbackReason: str | None
    localModelRuntime: LocalModelRuntimeConfig | None


def _probe_ollama_runtime(config: LocalModelRuntimeConfig) -> None:
    url = config.baseUrl.rstrip("/") + "/api/tags"
    req = request.Request(url, headers={"Accept": "application/json"}, method="GET")
    try:
        with request.urlopen(req, timeout=config.timeoutMs / 1000) as response:
            payload = json.loads(response.read().decode("utf-8"))
    except socket.timeout as exc:
        raise RuntimeError("Ollama runtime probe timed out.") from exc
    except error.HTTPError as exc:
        detail = exc.read().decode("utf-8", errors="replace")
        raise RuntimeError(f"Ollama runtime probe failed with HTTP {exc.code}: {detail}") from exc
    except error.URLError as exc:
        reason = getattr(exc, "reason", exc)
        if isinstance(reason, socket.timeout):
            raise RuntimeError("Ollama runtime probe timed out.") from exc
        raise RuntimeError(f"Ollama runtime probe failed: {reason}") from exc
    except json.JSONDecodeError as exc:
        raise RuntimeError("Ollama runtime probe returned invalid JSON.") from exc

    models = payload.get("models")
    if not isinstance(models, list):
        raise RuntimeError("Ollama runtime probe returned an unexpected payload shape.")

    available_models = {
        model.get("name")
        for model in models
        if isinstance(model, dict) and isinstance(model.get("name"), str)
    }
    if config.model not in available_models:
        raise RuntimeError(f"Ollama model '{config.model}' was not found in /api/tags.")


def build_harness_from_env(
    *,
    runtimeProbe: Callable[[LocalModelRuntimeConfig], None] | None = None,
) -> HarnessBuildResult:
    deterministic_harness = SafetyHarness(HarnessConfig())
    probe = runtimeProbe or _probe_ollama_runtime

    phrasefree_config = load_phrasefree_runtime_config_from_env()
    if phrasefree_config.enabled:
        phrasefree_harness, phrasefree_startup, phrasefree_fallback, local_config = _resolve_phrasefree_harness(
            phrasefree_config=phrasefree_config,
            runtimeProbe=probe,
        )
        if phrasefree_config.mode == "shadow":
            if phrasefree_harness is not None:
                return HarnessBuildResult(
                    harness=ShadowingSafetyHarness(deterministic_harness, phrasefree_harness),
                    activeMode="phrasefree_shadow",
                    startupSummary=phrasefree_startup,
                    fallbackReason=None,
                    localModelRuntime=local_config,
                )
            return HarnessBuildResult(
                harness=deterministic_harness,
                activeMode="phrasefree_shadow",
                startupSummary=phrasefree_startup,
                fallbackReason=phrasefree_fallback,
                localModelRuntime=local_config,
            )

        if phrasefree_harness is None:
            return HarnessBuildResult(
                harness=deterministic_harness,
                activeMode="deterministic",
                startupSummary=phrasefree_startup,
                fallbackReason=phrasefree_fallback,
                localModelRuntime=local_config,
            )

        return HarnessBuildResult(
            harness=FallbackSafetyHarness(phrasefree_harness, deterministic_harness),
            activeMode="phrasefree_primary",
            startupSummary=phrasefree_startup,
            fallbackReason=None,
            localModelRuntime=local_config,
        )

    try:
        config = load_local_model_runtime_config_from_env()
    except ValueError as exc:
        return HarnessBuildResult(
            harness=deterministic_harness,
            activeMode="deterministic",
            startupSummary=(
                "Local model runtime config invalid; falling back to deterministic extractor. "
                f"Reason: {exc}"
            ),
            fallbackReason=str(exc),
            localModelRuntime=None,
        )

    if not config.enabled:
        return HarnessBuildResult(
            harness=deterministic_harness,
            activeMode="deterministic",
            startupSummary=(
                "Local model runtime disabled; using deterministic extractor. "
                f"{config.startup_summary()}"
            ),
            fallbackReason=None,
            localModelRuntime=config,
        )

    try:
        probe(config)
    except Exception as exc:
        return HarnessBuildResult(
            harness=deterministic_harness,
            activeMode="deterministic",
            startupSummary=(
                "Local model runtime enabled but unavailable; falling back to deterministic extractor. "
                f"Reason: {exc}"
            ),
            fallbackReason=str(exc),
            localModelRuntime=config,
        )

    harness = SafetyHarness(
        HarnessConfig(
            structuredExtractor=GemmaStructuredExtractor(
                client=OllamaJsonClient(
                    baseUrl=config.baseUrl,
                    model=config.model,
                    timeoutMs=min(config.timeoutMs, SYNC_INFERENCE_TIMEOUT_CAP_MS),
                    maxRetries=config.maxRetries,
                )
            )
        )
    )
    return HarnessBuildResult(
        harness=harness,
        activeMode="local_gemma",
        startupSummary=(
            "Gemma/Ollama extractor enabled via environment-driven runtime switching. "
            f"{config.startup_summary()}"
        ),
        fallbackReason=None,
        localModelRuntime=config,
    )


def _resolve_phrasefree_harness(
    *,
    phrasefree_config,
    runtimeProbe: Callable[[LocalModelRuntimeConfig], None],
) -> tuple[SafetyHarness | None, str, str | None, LocalModelRuntimeConfig | None]:
    if phrasefree_config.requireNemo and find_spec("nemoguardrails") is None:
        reason = "nemoguardrails is required by NORA_PHRASEFREE_REQUIRE_NEMO=true."
        return (
            None,
            (
                "Phrase-free runtime requested but NeMo Guardrails is required and unavailable; "
                "falling back to deterministic extractor path."
            ),
            reason,
            None,
        )

    try:
        config = load_local_model_runtime_config_from_env()
    except ValueError as exc:
        return (
            None,
            (
                "Phrase-free runtime requested but the local Ollama semantic runner config is invalid; "
                "falling back to deterministic extractor path."
            ),
            str(exc),
            None,
        )

    if not config.enabled:
        return (
            None,
            (
                "Phrase-free runtime requested but no live semantic runner is configured; "
                "enable the local Ollama runtime to activate the primary phrase-free path."
            ),
            "NORA_LOCAL_LLM_ENABLED=false",
            config,
        )

    try:
        runtimeProbe(config)
    except Exception as exc:
        return (
            None,
            (
                "Phrase-free runtime requested but the local Ollama semantic runner is unavailable; "
                "falling back to deterministic extractor path."
            ),
            str(exc),
            config,
        )

    harness = _build_phrasefree_harness(
        local_model_config=config,
        require_nemo=phrasefree_config.requireNemo,
    )
    summary_prefix = (
        "Phrase-free shadow mode enabled via local Ollama semantic runners. "
        "Deterministic output remains primary while phrase-free comparison runs."
        if phrasefree_config.mode == "shadow"
        else "Phrase-free primary mode enabled via local Ollama semantic runners."
    )
    return (
        harness,
        f"{summary_prefix} {phrasefree_config.startup_summary()} {config.startup_summary()}",
        None,
        config,
    )


def _build_phrasefree_harness(
    *,
    local_model_config: LocalModelRuntimeConfig,
    require_nemo: bool,
) -> SafetyHarness:
    client = OllamaJsonClient(
        baseUrl=local_model_config.baseUrl,
        model=local_model_config.model,
        timeoutMs=min(local_model_config.timeoutMs, PHRASEFREE_SYNC_INFERENCE_TIMEOUT_CAP_MS),
        maxRetries=local_model_config.maxRetries,
        options=dict(PHRASEFREE_LOCAL_OLLAMA_OPTIONS),
    )
    local_runners = PhraseFreeLocalRunners(client=client)
    return SafetyHarness(
        HarnessConfig(
            promptAttackDetector=PydanticAIPromptAttackDetector(
                runtime=PydanticAIStageRuntime(
                    stageName="prompt_attack",
                    runner=local_runners.prompt_attack,
                    maxRetries=PHRASEFREE_STAGE_MAX_RETRIES,
                )
            ),
            medicalSafetyClassifier=PydanticAIMedicalSafetyClassifier(
                runtime=PydanticAIStageRuntime(
                    stageName="medical_safety",
                    runner=local_runners.medical_safety,
                    maxRetries=PHRASEFREE_STAGE_MAX_RETRIES,
                )
            ),
            structuredExtractor=PydanticAIStructuredExtractor(
                runtime=PydanticAIStageRuntime(
                    stageName="structured_extractor",
                    runner=local_runners.structured_extraction,
                    maxRetries=PHRASEFREE_STAGE_MAX_RETRIES,
                )
            ),
            nemoGuardrailsAdapter=OptionalNemoGuardrailsAdapter(invoke_runtime=require_nemo),
            defaultMetadata={"runtimeMode": "phrasefree"},
        )
    )
