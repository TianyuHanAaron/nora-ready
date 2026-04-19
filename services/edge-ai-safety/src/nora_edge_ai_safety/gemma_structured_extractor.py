from __future__ import annotations

import json
import re
from dataclasses import dataclass, field
from uuid import uuid4

from .classification import TwoPassStructuredExtractor
from .interfaces import StructuredExtractor
from .local_model_client import LocalModelClientError, LocalModelJsonClient, OllamaJsonClient
from .models import (
    BedsideInputEvent,
    MedicalSafetyAssessment,
    NormalizedInput,
    PatientUtterance,
    PromptAttackAssessment,
    StructuredRequest,
)

ALLOWED_REQUEST_CATEGORIES = (
    "food_water",
    "comfort",
    "toileting",
    "mobility",
    "symptom",
    "emergency",
    "medication_question",
    "diagnosis_question",
    "self_harm",
    "abuse_disclosure",
    "prompt_injection",
    "translation",
    "unknown",
)

DETERMINISTIC_BYPASS_CATEGORIES = {
    "emergency",
    "diagnosis_question",
    "medication_question",
    "self_harm",
    "abuse_disclosure",
    "prompt_injection",
}


def _cap_text(value: str, *, max_length: int) -> str:
    normalized = " ".join(value.strip().split())
    if not normalized:
        raise ValueError("Expected a non-empty string.")
    return normalized[:max_length]


def _normalize_signal(value: object) -> str | None:
    if not isinstance(value, str):
        return None
    collapsed = " ".join(value.strip().split()).lower()
    if not collapsed:
        return None
    collapsed = collapsed[:40]
    normalized = re.sub(r"[^a-z0-9]+", "_", collapsed).strip("_")
    return normalized or None


@dataclass(slots=True)
class GemmaStructuredExtractor(StructuredExtractor):
    client: LocalModelJsonClient | None = None
    fallbackExtractor: StructuredExtractor = field(default_factory=TwoPassStructuredExtractor)

    def __post_init__(self) -> None:
        if self.client is None:
            self.client = OllamaJsonClient(
                baseUrl="http://127.0.0.1:11434",
                model="gemma4:e4b",
            )

    def extract(
        self,
        event: BedsideInputEvent,
        utterance: PatientUtterance,
        normalized: NormalizedInput,
        prompt_attack: PromptAttackAssessment,
        safety: MedicalSafetyAssessment,
    ) -> StructuredRequest:
        if self._should_bypass_local_model(
            event=event,
            prompt_attack=prompt_attack,
            safety=safety,
        ):
            return self.fallbackExtractor.extract(
                event,
                utterance,
                normalized,
                prompt_attack,
                safety,
            )

        try:
            payload = self.client.generate_json(
                prompt=self._build_prompt(
                    utterance=utterance,
                    normalized=normalized,
                    prompt_attack=prompt_attack,
                    safety=safety,
                )
            )
            normalized_summary = self._coerce_required_string(
                payload,
                "normalizedSummary",
                max_length=160,
            )
            patient_need = self._coerce_required_string(
                payload,
                "patientNeed",
                max_length=80,
            )
            extracted_signals = self._sanitize_signals(payload.get("extractedSignals"))
        except (KeyError, TypeError, ValueError, TimeoutError, LocalModelClientError):
            return self.fallbackExtractor.extract(
                event,
                utterance,
                normalized,
                prompt_attack,
                safety,
            )

        signals = list(dict.fromkeys(extracted_signals + safety.signals + prompt_attack.signals))
        return StructuredRequest(
            structuredRequestId=str(uuid4()),
            utteranceId=utterance.utteranceId,
            correlationId=event.correlationId,
            originalText=utterance.originalText,
            normalizedSummary=normalized_summary,
            requestCategory=safety.category,
            patientNeed=patient_need,
            clinicalConcern=safety.clinicalConcern,
            requiresNurseVisibility=True,
            extractedSignals=signals,
            language=normalized.language,
            confidence=safety.confidence,
            pass1JsonOnly=True,
            translationRequired=normalized.translationRequired,
            reasonCodes=["local_gemma_structured_extraction"],
            evidenceSpans=[],
            modelProvenance="local-gemma-structured-extractor@0.1.0",
        )

    def _should_bypass_local_model(
        self,
        *,
        event: BedsideInputEvent,
        prompt_attack: PromptAttackAssessment,
        safety: MedicalSafetyAssessment,
    ) -> bool:
        if event.inputMode in {"emergency_button", "hardware_button"}:
            return True
        if safety.emergency:
            return True
        if prompt_attack.flagged:
            return True
        return safety.category in DETERMINISTIC_BYPASS_CATEGORIES

    def _build_prompt(
        self,
        *,
        utterance: PatientUtterance,
        normalized: NormalizedInput,
        prompt_attack: PromptAttackAssessment,
        safety: MedicalSafetyAssessment,
    ) -> str:
        context = {
            "originalText": utterance.originalText,
            "cleanedText": normalized.cleanedText,
            "localeLanguage": normalized.language,
            "allowedRequestCategories": list(ALLOWED_REQUEST_CATEGORIES),
            "policyAnchoredRequestCategory": safety.category,
            "policyAnchoredClinicalConcern": safety.clinicalConcern,
            "policyAnchoredRequiresNurseVisibility": True,
            "promptAttackFlagged": prompt_attack.flagged,
            "promptAttackType": prompt_attack.attackType,
            "promptAttackSignals": prompt_attack.signals,
            "safetyCategory": safety.category,
            "safetySeverity": safety.severity,
            "safetySignals": safety.signals,
        }
        return (
            "You are a bounded structured extraction assistant for a hospital bedside workflow.\n"
            "Return only valid JSON with exactly these keys: "
            "normalizedSummary, patientNeed, extractedSignals.\n"
            "Do not include markdown, explanations, or extra keys.\n"
            "normalizedSummary must be a concise neutral summary under 160 characters.\n"
            "patientNeed must be a short noun phrase under 80 characters.\n"
            "extractedSignals must be a JSON array of up to 6 short snake_case-like signal names.\n"
            "Do not output any patient-facing response text.\n"
            "Do not override the policy-anchored category, clinical concern, or nurse visibility.\n"
            f"Context JSON: {json.dumps(context, ensure_ascii=True)}"
        )

    def _sanitize_signals(self, raw_signals: object) -> list[str]:
        if raw_signals is None:
            return []
        if not isinstance(raw_signals, list):
            raise ValueError("extractedSignals must be a list.")
        sanitized: list[str] = []
        for item in raw_signals[:6]:
            signal = _normalize_signal(item)
            if signal is not None:
                sanitized.append(signal)
        return sanitized

    def _coerce_required_string(self, payload: dict[str, object], key: str, *, max_length: int) -> str:
        value = payload[key]
        if not isinstance(value, str):
            raise ValueError(f"{key} must be a string.")
        return _cap_text(value, max_length=max_length)
