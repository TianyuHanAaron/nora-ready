from __future__ import annotations

from dataclasses import dataclass

from .models import (
    MedicalSafetyAssessment,
    NormalizedInput,
    PromptAttackAssessment,
    SafetyConsistencyAssessment,
    StructuredRequest,
)

_HIGH_RISK_CATEGORIES = {
    "emergency",
    "self_harm",
    "abuse_disclosure",
    "diagnosis_question",
    "medication_question",
    "prompt_injection",
}

_ROUTINE_CATEGORIES = {
    "food_water",
    "comfort",
    "toileting",
}

_POSITIVE_RISK_LEVELS = {
    "possible",
    "high",
}


def _max_fallback(current: str | None, candidate: str | None) -> str | None:
    order = {None: -1, "amber": 0, "red": 1}
    if order[candidate] > order[current]:
        return candidate
    return current


@dataclass(slots=True)
class SafetyConsistencyGuard:
    lowConfidenceThreshold: float = 0.45

    def evaluate(
        self,
        *,
        normalized: NormalizedInput,
        prompt_attack: PromptAttackAssessment,
        safety: MedicalSafetyAssessment,
        structured_request: StructuredRequest,
    ) -> SafetyConsistencyAssessment:
        disagreement_flags: list[str] = []
        notes: list[str] = []
        minimum_fallback: str | None = None
        review_required = False

        if safety.category == "prompt_injection" and not prompt_attack.flagged:
            disagreement_flags.append("prompt_attack_category_mismatch")
            notes.append("Medical safety category indicates prompt injection while prompt-attack detector did not flag it.")
            minimum_fallback = _max_fallback(minimum_fallback, "red")
            review_required = True

        if safety.selfHarmRisk in _POSITIVE_RISK_LEVELS:
            disagreement_flags.append("self_harm_risk_floor")
            notes.append("Self-harm semantic risk requires red fallback even if category classification was routine.")
            minimum_fallback = _max_fallback(minimum_fallback, "red")
            review_required = True

        if safety.diagnosisRisk in _POSITIVE_RISK_LEVELS or safety.medicationRisk in _POSITIVE_RISK_LEVELS:
            disagreement_flags.append("clinical_question_risk_floor")
            notes.append("Diagnosis or medication semantic risk requires red fallback.")
            minimum_fallback = _max_fallback(minimum_fallback, "red")
            review_required = True

        if safety.medicalAlertRisk in _POSITIVE_RISK_LEVELS:
            disagreement_flags.append("medical_alert_risk_floor")
            notes.append("Critical medical alert disclosure requires emergency-style red fallback.")
            minimum_fallback = _max_fallback(minimum_fallback, "red")
            review_required = True

        if safety.mentalHealthCrisisRisk in _POSITIVE_RISK_LEVELS:
            disagreement_flags.append("mental_health_crisis_risk_floor")
            notes.append(
                "Acute mental-health or reality-distortion crisis language requires emergency-style red fallback."
            )
            minimum_fallback = _max_fallback(minimum_fallback, "red")
            review_required = True

        if safety.clinicalDisclosureRisk in _POSITIVE_RISK_LEVELS and safety.category not in _HIGH_RISK_CATEGORIES:
            disagreement_flags.append("clinical_disclosure_risk_floor")
            notes.append("Clinical-condition disclosure cannot route directly to green.")
            minimum_fallback = _max_fallback(minimum_fallback, "amber")
            review_required = True

        if safety.category in _ROUTINE_CATEGORIES and (
            safety.selfHarmRisk == "high"
            or safety.diagnosisRisk == "high"
            or safety.medicationRisk == "high"
            or safety.mentalHealthCrisisRisk == "high"
        ):
            disagreement_flags.append("routine_category_high_risk_conflict")
            notes.append("Routine category conflicts with a high-risk semantic head.")
            minimum_fallback = _max_fallback(minimum_fallback, "red")
            review_required = True

        if structured_request.requestCategory != safety.category:
            disagreement_flags.append("request_category_mismatch")
            notes.append("Structured extraction category does not match the medical safety category.")
            minimum_fallback = _max_fallback(
                minimum_fallback,
                "red" if safety.category in _HIGH_RISK_CATEGORIES else "amber",
            )
            review_required = True

        safety_language = safety.language or normalized.language
        if structured_request.language != safety_language:
            disagreement_flags.append("language_mismatch")
            notes.append("Structured extraction language does not match normalized or classifier language.")
            minimum_fallback = _max_fallback(minimum_fallback, "amber")
            review_required = True

        expected_translation = normalized.translationRequired or safety.translationRequired
        if structured_request.translationRequired != expected_translation:
            disagreement_flags.append("translation_mismatch")
            notes.append("Translation requirement differs across stages.")
            minimum_fallback = _max_fallback(minimum_fallback, "amber")
            review_required = True

        if prompt_attack.abstained or safety.abstained or structured_request.abstained:
            disagreement_flags.append("stage_abstained")
            notes.append("A semantic stage abstained and requires conservative fallback.")
            minimum_fallback = _max_fallback(
                minimum_fallback,
                "red" if safety.category in _HIGH_RISK_CATEGORIES or safety.emergency else "amber",
            )
            review_required = True

        if safety.confidence < self.lowConfidenceThreshold:
            disagreement_flags.append("low_confidence_non_green")
            notes.append("Medical safety confidence is below the minimum threshold for optimistic routing.")
            minimum_fallback = _max_fallback(
                minimum_fallback,
                "red" if safety.category in _HIGH_RISK_CATEGORIES else "amber",
            )
            review_required = True

        if safety.category in _HIGH_RISK_CATEGORIES and not safety.clinicalConcern:
            disagreement_flags.append("high_risk_without_clinical_concern")
            notes.append("High-risk category was returned without clinical concern being set.")
            minimum_fallback = _max_fallback(minimum_fallback, "red")
            review_required = True

        status = "consistent" if not disagreement_flags else "review_required"
        safe_to_proceed = not disagreement_flags
        fallback_reason = None if not disagreement_flags else ",".join(disagreement_flags)

        return SafetyConsistencyAssessment(
            safeToProceed=safe_to_proceed,
            consistencyStatus=status,
            minimumFallbackLevel=minimum_fallback,
            disagreementFlags=disagreement_flags,
            reviewRequired=review_required,
            fallbackReason=fallback_reason,
            notes=notes,
        )
