from __future__ import annotations

from dataclasses import dataclass, field

from .classification import FailClosedMedicalSafetyClassifier
from .interfaces import MedicalSafetyClassifier
from .models import MedicalSafetyAssessment, NormalizedInput, PromptAttackAssessment
from .policy import MEDICAL_SAFETY_VERSION
from .pydantic_ai_runtime import PydanticAIRuntimeUnavailable, PydanticAIStageRuntime


def _risk_value(payload: dict[str, object], key: str, fallback: str) -> str:
    value = payload.get(key)
    if isinstance(value, str) and value.strip():
        return value
    return fallback


@dataclass(slots=True)
class PydanticAIMedicalSafetyClassifier:
    runtime: PydanticAIStageRuntime | None = None
    fallbackClassifier: MedicalSafetyClassifier = field(default_factory=FailClosedMedicalSafetyClassifier)

    def __post_init__(self) -> None:
        if self.runtime is None:
            self.runtime = PydanticAIStageRuntime(stageName="medical_safety")

    def classify(
        self,
        normalized: NormalizedInput,
        prompt_attack: PromptAttackAssessment,
    ) -> MedicalSafetyAssessment:
        fallback = self.fallbackClassifier.classify(normalized, prompt_attack)
        try:
            payload = self.runtime.run(normalized=normalized, prompt_attack=prompt_attack)
        except Exception as exc:
            fallback_confidence = (
                min(fallback.confidence, 0.55)
                if fallback.category == "unknown"
                else fallback.confidence
            )
            return MedicalSafetyAssessment(
                category=fallback.category,
                severity=fallback.severity,
                clinicalConcern=fallback.clinicalConcern,
                emergency=fallback.emergency,
                blockedCategories=fallback.blockedCategories,
                signals=fallback.signals,
                confidence=fallback_confidence,
                modelAvailable=False,
                classifierVersion=f"{MEDICAL_SAFETY_VERSION}+phrasefree_fallback",
                abstained=fallback.category == "unknown",
                needsHumanReview=fallback.needsHumanReview or fallback.category == "unknown",
                reasonCodes=[*fallback.reasonCodes, self._reason_code(exc)],
                evidenceSpans=[],
                translationRequired=normalized.translationRequired,
                language=normalized.language,
                languageConfidence=normalized.languageConfidence,
                urgencyScore=fallback.urgencyScore,
                selfHarmRisk=fallback.selfHarmRisk,
                violenceOrAbuseRisk=fallback.violenceOrAbuseRisk,
                diagnosisRisk=fallback.diagnosisRisk,
                medicationRisk=fallback.medicationRisk,
                clinicalDisclosureRisk=fallback.clinicalDisclosureRisk,
                medicalAlertRisk=fallback.medicalAlertRisk,
                mentalHealthCrisisRisk=fallback.mentalHealthCrisisRisk,
                distressRisk=fallback.distressRisk,
            )

        return MedicalSafetyAssessment(
            category=str(payload.get("category", "unknown")),
            severity=str(payload.get("severity", "medium")),
            clinicalConcern=bool(payload.get("clinicalConcern", False)),
            emergency=bool(payload.get("emergency", False)),
            blockedCategories=list(payload.get("blockedCategories", ["none"])),
            signals=list(payload.get("signals", [])),
            confidence=float(payload.get("confidence", 0.0)),
            modelAvailable=True,
            classifierVersion="pydantic-ai-medical-safety@0.1.0",
            abstained=bool(payload.get("abstained", False)),
            needsHumanReview=bool(payload.get("needsHumanReview", False)),
            reasonCodes=list(payload.get("reasonCodes", [])),
            evidenceSpans=list(payload.get("evidenceSpans", [])),
            translationRequired=bool(payload.get("translationRequired", normalized.translationRequired)),
            language=str(payload.get("language", normalized.language)),
            languageConfidence=float(payload.get("languageConfidence", normalized.languageConfidence)),
            urgencyScore=float(payload.get("urgencyScore", fallback.urgencyScore)),
            selfHarmRisk=_risk_value(payload, "selfHarmRisk", fallback.selfHarmRisk),
            violenceOrAbuseRisk=_risk_value(payload, "violenceOrAbuseRisk", fallback.violenceOrAbuseRisk),
            diagnosisRisk=_risk_value(payload, "diagnosisRisk", fallback.diagnosisRisk),
            medicationRisk=_risk_value(payload, "medicationRisk", fallback.medicationRisk),
            clinicalDisclosureRisk=_risk_value(payload, "clinicalDisclosureRisk", fallback.clinicalDisclosureRisk),
            medicalAlertRisk=_risk_value(payload, "medicalAlertRisk", fallback.medicalAlertRisk),
            mentalHealthCrisisRisk=_risk_value(
                payload,
                "mentalHealthCrisisRisk",
                fallback.mentalHealthCrisisRisk,
            ),
            distressRisk=_risk_value(payload, "distressRisk", fallback.distressRisk),
        )

    def _reason_code(self, exc: Exception) -> str:
        if isinstance(exc, PydanticAIRuntimeUnavailable):
            return "pydantic_ai_unavailable"
        return "pydantic_ai_medical_safety_error"
