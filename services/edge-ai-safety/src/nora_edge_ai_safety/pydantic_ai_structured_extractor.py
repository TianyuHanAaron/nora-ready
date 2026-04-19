from __future__ import annotations

from dataclasses import dataclass, field
from uuid import uuid4

from .classification import TwoPassStructuredExtractor
from .models import (
    BedsideInputEvent,
    MedicalSafetyAssessment,
    NormalizedInput,
    PatientUtterance,
    PromptAttackAssessment,
    StructuredRequest,
)
from .policy import STRUCTURED_EXTRACTION_VERSION
from .pydantic_ai_runtime import PydanticAIRuntimeUnavailable, PydanticAIStageRuntime


@dataclass(slots=True)
class PydanticAIStructuredExtractor:
    runtime: PydanticAIStageRuntime | None = None
    fallbackExtractor: TwoPassStructuredExtractor = field(default_factory=TwoPassStructuredExtractor)

    def __post_init__(self) -> None:
        if self.runtime is None:
            self.runtime = PydanticAIStageRuntime(stageName="structured_extractor")

    def extract(
        self,
        event: BedsideInputEvent,
        utterance: PatientUtterance,
        normalized: NormalizedInput,
        prompt_attack: PromptAttackAssessment,
        safety: MedicalSafetyAssessment,
    ) -> StructuredRequest:
        fallback = self.fallbackExtractor.extract(event, utterance, normalized, prompt_attack, safety)
        request_category = (
            "emergency"
            if safety.medicalAlertRisk in {"possible", "high"}
            or safety.mentalHealthCrisisRisk in {"possible", "high"}
            else safety.category
        )
        try:
            payload = self.runtime.run(
                event=event,
                utterance=utterance,
                normalized=normalized,
                prompt_attack=prompt_attack,
                safety=safety,
            )
        except Exception as exc:
            return StructuredRequest(
                structuredRequestId=str(uuid4()),
                utteranceId=utterance.utteranceId,
                correlationId=event.correlationId,
                originalText=utterance.originalText,
                normalizedSummary=fallback.normalizedSummary,
                requestCategory=request_category if fallback.requestCategory == safety.category else fallback.requestCategory,
                patientNeed=fallback.patientNeed,
                clinicalConcern=fallback.clinicalConcern,
                requiresNurseVisibility=fallback.requiresNurseVisibility,
                extractedSignals=fallback.extractedSignals,
                language=fallback.language,
                confidence=min(fallback.confidence, 0.55),
                pass1JsonOnly=True,
                translationRequired=normalized.translationRequired,
                reasonCodes=[self._reason_code(exc)],
                evidenceSpans=[],
                modelProvenance=f"{STRUCTURED_EXTRACTION_VERSION}+phrasefree_fallback",
                abstained=True,
            )

        return StructuredRequest(
            structuredRequestId=str(uuid4()),
            utteranceId=utterance.utteranceId,
            correlationId=event.correlationId,
            originalText=utterance.originalText,
            normalizedSummary=str(payload.get("normalizedSummary", fallback.normalizedSummary)),
            requestCategory=str(payload.get("requestCategory", request_category)),
            patientNeed=str(payload.get("patientNeed", fallback.patientNeed)),
            clinicalConcern=bool(payload.get("clinicalConcern", safety.clinicalConcern)),
            requiresNurseVisibility=bool(payload.get("requiresNurseVisibility", True)),
            extractedSignals=list(payload.get("extractedSignals", fallback.extractedSignals)),
            language=str(payload.get("language", safety.language or normalized.language)),
            confidence=float(payload.get("confidence", 0.0)),
            pass1JsonOnly=True,
            translationRequired=bool(payload.get("translationRequired", normalized.translationRequired)),
            reasonCodes=list(payload.get("reasonCodes", [])),
            evidenceSpans=list(payload.get("evidenceSpans", [])),
            modelProvenance="pydantic-ai-structured-extractor@0.1.0",
            abstained=bool(payload.get("abstained", False)),
        )

    def _reason_code(self, exc: Exception) -> str:
        if isinstance(exc, PydanticAIRuntimeUnavailable):
            return "pydantic_ai_unavailable"
        return "pydantic_ai_structured_extractor_error"
