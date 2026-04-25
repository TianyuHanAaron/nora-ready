from __future__ import annotations

from .local_model_client import OllamaJsonClient
from .local_model_runtime import LocalModelRuntimeConfig
from .models import NormalizedInput
from .phrasefree_local_runners import PhraseFreeLocalRunners
from .runtime_switching import PHRASEFREE_LOCAL_OLLAMA_OPTIONS

WARMUP_TIMEOUT_MS = 120_000
WARMUP_MAX_RETRIES = 1


def _build_warmup_normalized_input(text: str) -> NormalizedInput:
    lowered = text.lower()
    return NormalizedInput(
        rawText=text,
        cleanedText=text,
        loweredText=lowered,
        tokens=[token for token in lowered.split() if token],
        language="en",
        sourceChannel="typed",
        translationRequired=False,
        emergencyIntent=False,
        metadata={
            "warmupProbe": True,
            "classificationTextSource": "rawText",
            "sourceLanguage": "English",
        },
        languageConfidence=1.0,
        translationConfidence=1.0,
    )


def warm_local_model_runtime(local_model_runtime: LocalModelRuntimeConfig | None) -> str | None:
    if (
        local_model_runtime is None
        or not local_model_runtime.enabled
        or local_model_runtime.provider != "ollama"
    ):
        return None

    warmup_client = OllamaJsonClient(
        baseUrl=local_model_runtime.baseUrl,
        model=local_model_runtime.model,
        timeoutMs=max(local_model_runtime.timeoutMs, WARMUP_TIMEOUT_MS),
        maxRetries=max(local_model_runtime.maxRetries, WARMUP_MAX_RETRIES),
        options=dict(PHRASEFREE_LOCAL_OLLAMA_OPTIONS),
    )
    warmup_runner = PhraseFreeLocalRunners(client=warmup_client)

    try:
        warmup_runner._run_primary_medical_safety_analysis(
            _build_warmup_normalized_input("Can I have a cup of water?")
        )
        warmup_runner._run_medical_safety_rescue_analysis(
            _build_warmup_normalized_input("I am a christian.")
        )
    except Exception as exc:  # pragma: no cover - defensive startup path
        raise RuntimeError(f"Local Ollama warmup failed: {exc}") from exc

    return "Local Ollama semantic runtime prewarmed with routine and rescue probes."
