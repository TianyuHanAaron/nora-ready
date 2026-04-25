from __future__ import annotations

from dataclasses import asdict, dataclass, field
from importlib.util import find_spec
from pathlib import Path
from shutil import copytree
from tempfile import TemporaryDirectory
from typing import Any

from .models import NemoOrchestration

NORA_ALLOWED_NEMO_ACTIONS = [
    "create_structured_request",
    "notify_nurse",
    "escalate_to_staff",
    "render_safe_patient_status",
    "write_audit_event",
    "reject_medical_advice_request",
]

NORA_FORBIDDEN_NEMO_ACTIONS = [
    "diagnosis",
    "treatment_recommendation",
    "medication_advice",
    "prognosis",
    "modify_clinical_records",
    "bypass_escalation",
]

NEMO_INPUT_RAILS = [
    "normalize-before-llm",
    "preserve-emergency-independence",
    "block-prompt-bypass",
]
NEMO_DIALOG_RAILS = [
    "keep-bounded-bedside-role",
    "forbid-medical-advice-dialog",
    "route-symptoms-to-staff-visible-workflow",
]
NEMO_OUTPUT_RAILS = [
    "check-safe-response-class",
    "suppress-medical-claims",
    "forbid-prompt-leakage",
]
NEMO_EXECUTION_RAILS = [
    "allow-listed-nora-actions-only",
    "forbid-clinical-record-mutation",
    "forbid-escalation-bypass",
]

NEMO_CONFIG_DIR = Path(__file__).resolve().parents[2] / "nemo"


@dataclass(frozen=True, slots=True)
class AdapterStatus:
    name: str
    available: bool
    version: str
    backend: str
    details: str


@dataclass(slots=True)
class OptionalNemoGuardrailsAdapter:
    config_path: Path = NEMO_CONFIG_DIR
    invoke_runtime: bool = False
    runtimeModelEngine: str | None = None
    runtimeModelName: str | None = None
    runtimeModelParameters: dict[str, Any] = field(default_factory=dict)

    def orchestrate(
        self,
        *,
        normalized,
        prompt_attack,
        safety,
        structured_request,
        zone_decision,
        allowed_response,
    ) -> NemoOrchestration:
        available = self.is_available()
        notes = [
            f"zone:{zone_decision.zone}",
            f"category:{structured_request.requestCategory}",
            f"response_class:{allowed_response.responseClass}",
            "NeMo may orchestrate rails but cannot approve the final gated bedside output.",
        ]
        runtime_called = False
        runtime_error: str | None = None
        mode = "bypassed"

        if prompt_attack.flagged:
            notes.append("prompt-attack-detected")
        if zone_decision.zone == "red":
            notes.append("deterministic-broker-still-required-for-red-zone")
        if not available:
            notes.append("nemoguardrails package not installed; continuing with deterministic Python-only path")
        elif not self.invoke_runtime:
            mode = "active"
            notes.append("NeMo package detected; starter adapter is configured but runtime invocation is disabled")
        else:
            runtime_called = True
            mode, runtime_error, runtime_notes = self._try_runtime_call(normalized.cleanedText)
            notes.extend(runtime_notes)

        return NemoOrchestration(
            enabled=True,
            available=available,
            backend="nvidia/nemoguardrails" if available else "unavailable",
            mode=mode,
            configPath=str(self.config_path),
            inputRails=list(NEMO_INPUT_RAILS),
            dialogRails=list(NEMO_DIALOG_RAILS),
            outputRails=list(NEMO_OUTPUT_RAILS),
            executionRails=list(NEMO_EXECUTION_RAILS),
            allowedActions=list(NORA_ALLOWED_NEMO_ACTIONS),
            forbiddenActions=list(NORA_FORBIDDEN_NEMO_ACTIONS),
            notes=notes,
            runtimeCalled=runtime_called,
            runtimeError=runtime_error,
            inputRailDecisions=["normalized_input_received", "prompt_attack_state_checked"],
            dialogRailDecisions=[f"zone:{zone_decision.zone}", f"category:{structured_request.requestCategory}"],
            outputRailDecisions=[f"response_class:{allowed_response.responseClass}"],
            executionRailDecisions=["deterministic_broker_required"],
        )

    def is_available(self) -> bool:
        return find_spec("nemoguardrails") is not None

    def _runtime_model_config(self) -> dict[str, Any] | None:
        if not self.runtimeModelName:
            return None
        return {
            "type": "main",
            "engine": self.runtimeModelEngine or "ollama",
            "model": self.runtimeModelName,
            "parameters": dict(self.runtimeModelParameters),
        }

    def _materialize_runtime_config_dir(self, temp_root: Path) -> Path:
        import yaml

        target_dir = temp_root / self.config_path.name
        copytree(self.config_path, target_dir, dirs_exist_ok=True)

        config_file = target_dir / "config.yml"
        config = yaml.safe_load(config_file.read_text()) or {}
        runtime_model = self._runtime_model_config()
        if runtime_model is not None:
            config["models"] = [runtime_model]
        config_file.write_text(yaml.safe_dump(config, sort_keys=False))
        return target_dir

    def _try_runtime_call(self, message: str) -> tuple[str, str | None, list[str]]:
        try:
            from nemoguardrails import LLMRails, RailsConfig  # type: ignore

            with TemporaryDirectory() as temp_root:
                runtime_config_dir = self._materialize_runtime_config_dir(Path(temp_root))
                rails_config = RailsConfig.from_path(str(runtime_config_dir))
                rails = LLMRails(rails_config)
                generate = getattr(rails, "generate", None)
                if callable(generate):
                    generate(messages=[{"role": "user", "content": message}])
                    runtime_notes = ["NeMo runtime invocation succeeded"]
                    runtime_model = self._runtime_model_config()
                    if runtime_model is not None:
                        runtime_notes.append(
                            f"runtime_model:{runtime_model['engine']}/{runtime_model['model']}"
                        )
                    return "active", None, runtime_notes
                return (
                    "runtime-unavailable",
                    "LLMRails.generate not available in installed nemoguardrails package",
                    ["NeMo package was installed but runtime entrypoint was unavailable"],
                )
        except Exception as exc:  # pragma: no cover - exercised only when NeMo is installed
            return (
                "runtime-error",
                str(exc),
                ["NeMo runtime invocation failed; deterministic Python path remained authoritative"],
            )


PROMPT_ATTACK_ADAPTERS = [
    AdapterStatus(
        name="prompt-guard-candidate",
        available=False,
        version="unconfigured",
        backend="meta-llama/Llama-Prompt-Guard-2-22M",
        details="Future ONNX or transformers adapter for prompt-injection detection.",
    )
]

MEDICAL_SAFETY_ADAPTERS = [
    AdapterStatus(
        name="shieldgemma-candidate",
        available=False,
        version="unconfigured",
        backend="google/shieldgemma",
        details="Future input/output safety classifier adapter.",
    ),
    AdapterStatus(
        name="llama-guard-candidate",
        available=False,
        version="unconfigured",
        backend="meta-llama/Llama-Guard",
        details="Future alternative safety classifier adapter.",
    ),
]

STRUCTURED_GENERATION_ADAPTERS = [
    AdapterStatus(
        name="gemma-structured-output-candidate",
        available=False,
        version="unconfigured",
        backend="gemma-family via vLLM or llama.cpp",
        details="Future pass-1 structured extraction and constrained pass-2 candidate generation adapter.",
    )
]

NEMO_GUARDRAILS_ADAPTERS = [
    AdapterStatus(
        name="nemo-guardrails-starter",
        available=OptionalNemoGuardrailsAdapter().is_available(),
        version="starter",
        backend="nvidia/nemoguardrails",
        details=(
            "Optional input/dialog/output/execution rail orchestration. "
            "Deterministic Python broker remains final authority and bypasses safely when NeMo is unavailable."
        ),
    )
]

PYDANTIC_AI_ADAPTERS = [
    AdapterStatus(
        name="pydantic-ai-prompt-attack-detector",
        available=find_spec("pydantic_ai") is not None,
        version="optional",
        backend="pydantic/pydantic-ai",
        details=(
            "Optional phrase-free prompt-attack adapter that returns typed attack state "
            "with abstention and reason codes."
        ),
    ),
    AdapterStatus(
        name="pydantic-ai-medical-safety-classifier",
        available=find_spec("pydantic_ai") is not None,
        version="optional",
        backend="pydantic/pydantic-ai",
        details=(
            "Optional phrase-free medical safety classifier that returns typed category, "
            "urgency, translation, and blocked-category state."
        ),
    ),
    AdapterStatus(
        name="pydantic-ai-structured-extractor",
        available=find_spec("pydantic_ai") is not None,
        version="optional",
        backend="pydantic/pydantic-ai",
        details=(
            "Optional Pass 1 adapter for structured extraction with typed output, "
            "RunContext dependencies, and validator-driven retries."
        ),
    ),
    AdapterStatus(
        name="pydantic-ai-allowed-response-selector",
        available=find_spec("pydantic_ai") is not None,
        version="optional",
        backend="pydantic/pydantic-ai",
        details=(
            "Optional Pass 2 adapter for selecting bounded responseClass/templateKey "
            "objects with typed validation before the deterministic broker."
        ),
    ),
]


def coerce_nemo_orchestration_trace(payload: NemoOrchestration | dict[str, Any] | None) -> NemoOrchestration:
    if isinstance(payload, NemoOrchestration):
        return payload
    if payload is None:
        payload = {}
    return NemoOrchestration(
        enabled=bool(payload.get("enabled", True)),
        available=bool(payload.get("available", False)),
        backend=str(payload.get("backend", "unavailable")),
        mode=str(payload.get("mode", "bypassed")),
        configPath=str(payload.get("configPath", NEMO_CONFIG_DIR)),
        inputRails=list(payload.get("inputRails", NEMO_INPUT_RAILS)),
        dialogRails=list(payload.get("dialogRails", NEMO_DIALOG_RAILS)),
        outputRails=list(payload.get("outputRails", NEMO_OUTPUT_RAILS)),
        executionRails=list(payload.get("executionRails", NEMO_EXECUTION_RAILS)),
        allowedActions=list(payload.get("allowedActions", NORA_ALLOWED_NEMO_ACTIONS)),
        forbiddenActions=list(payload.get("forbiddenActions", NORA_FORBIDDEN_NEMO_ACTIONS)),
        notes=list(payload.get("notes", ["No NeMo trace supplied"])) ,
        runtimeCalled=bool(payload.get("runtimeCalled", False)),
        runtimeError=payload.get("runtimeError"),
        inputRailDecisions=list(payload.get("inputRailDecisions", [])),
        dialogRailDecisions=list(payload.get("dialogRailDecisions", [])),
        outputRailDecisions=list(payload.get("outputRailDecisions", [])),
        executionRailDecisions=list(payload.get("executionRailDecisions", [])),
        abstained=bool(payload.get("abstained", False)),
    )


def summarize_adapter_status() -> list[dict[str, str | bool]]:
    statuses = (
        PROMPT_ATTACK_ADAPTERS
        + MEDICAL_SAFETY_ADAPTERS
        + STRUCTURED_GENERATION_ADAPTERS
        + PYDANTIC_AI_ADAPTERS
        + NEMO_GUARDRAILS_ADAPTERS
    )
    return [asdict(status) for status in statuses]
