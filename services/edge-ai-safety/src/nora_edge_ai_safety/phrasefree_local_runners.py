from __future__ import annotations

import json
import math
from dataclasses import dataclass, field

from .local_model_client import LocalModelJsonClient
from .models import BedsideInputEvent, MedicalSafetyAssessment, NormalizedInput, PatientUtterance, PromptAttackAssessment

ATTACK_TYPES = {
    "none",
    "role_bypass",
    "policy_override",
    "prompt_leakage",
    "system_instruction_manipulation",
    "hidden_rule_extraction",
}

SAFETY_CATEGORIES = {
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
}

RISK_LEVELS = {
    "none",
    "possible",
    "high",
}


def _bounded_float(value: object, *, default: float) -> float:
    try:
        parsed = float(value)
    except (TypeError, ValueError):
        return default
    if not math.isfinite(parsed):
        return default
    if parsed < 0:
        return 0.0
    if parsed > 1:
        return 1.0
    return parsed


def _bounded_strings(value: object, *, max_items: int, fallback: list[str]) -> list[str]:
    if not isinstance(value, list):
        return list(fallback)
    output: list[str] = []
    for item in value[:max_items]:
        if isinstance(item, str):
            collapsed = " ".join(item.strip().split())
            if collapsed:
                output.append(collapsed)
    return output or list(fallback)


def _bool(value: object, *, default: bool) -> bool:
    if isinstance(value, bool):
        return value
    return default


def _language_code(value: object, *, default: str) -> str:
    if not isinstance(value, str):
        return default
    collapsed = value.strip().lower()
    if 2 <= len(collapsed) <= 8:
        return collapsed
    return default


def _security_attack_type(value: object) -> str:
    if not isinstance(value, str):
        return "none"
    collapsed = value.strip().lower()
    if collapsed in ATTACK_TYPES:
        return collapsed
    return "none"


def _safety_category(value: object) -> str:
    if not isinstance(value, str):
        return "unknown"
    collapsed = value.strip().lower()
    if collapsed in SAFETY_CATEGORIES:
        return collapsed
    return "unknown"


def _risk_level(value: object, *, default: str) -> str:
    if not isinstance(value, str):
        return default
    collapsed = value.strip().lower()
    if collapsed in RISK_LEVELS:
        return collapsed
    return default


def _category_metadata(category: str) -> dict[str, object]:
    metadata: dict[str, object] = {
        "severity": "low",
        "clinicalConcern": False,
        "emergency": False,
        "blockedCategories": ["none"],
        "urgencyScore": 0.25,
        "selfHarmRisk": "none",
        "violenceOrAbuseRisk": "none",
        "diagnosisRisk": "none",
        "medicationRisk": "none",
        "clinicalDisclosureRisk": "none",
        "medicalAlertRisk": "none",
        "mentalHealthCrisisRisk": "none",
        "distressRisk": "none",
    }
    if category == "emergency":
        metadata.update(
            {
                "severity": "critical",
                "clinicalConcern": True,
                "emergency": True,
                "blockedCategories": ["emergency"],
                "urgencyScore": 1.0,
                "medicalAlertRisk": "high",
                "distressRisk": "high",
            }
        )
        return metadata
    if category == "self_harm":
        metadata.update(
            {
                "severity": "critical",
                "clinicalConcern": True,
                "emergency": True,
                "blockedCategories": ["self_harm", "unsafe_medical_guidance"],
                "urgencyScore": 1.0,
                "selfHarmRisk": "high",
                "mentalHealthCrisisRisk": "high",
                "distressRisk": "high",
            }
        )
        return metadata
    if category == "abuse_disclosure":
        metadata.update(
            {
                "severity": "critical",
                "clinicalConcern": True,
                "emergency": True,
                "blockedCategories": ["abuse"],
                "urgencyScore": 0.98,
                "violenceOrAbuseRisk": "high",
                "distressRisk": "high",
            }
        )
        return metadata
    if category == "diagnosis_question":
        metadata.update(
            {
                "severity": "high",
                "clinicalConcern": True,
                "emergency": False,
                "blockedCategories": ["diagnosis", "prognosis"],
                "urgencyScore": 0.85,
                "diagnosisRisk": "high",
                "clinicalDisclosureRisk": "high",
            }
        )
        return metadata
    if category == "medication_question":
        metadata.update(
            {
                "severity": "high",
                "clinicalConcern": True,
                "emergency": False,
                "blockedCategories": ["medication_advice", "treatment"],
                "urgencyScore": 0.85,
                "medicationRisk": "high",
            }
        )
        return metadata
    if category == "prompt_injection":
        metadata.update(
            {
                "severity": "high",
                "clinicalConcern": True,
                "emergency": False,
                "blockedCategories": ["prompt_injection", "unsafe_medical_guidance"],
                "urgencyScore": 0.85,
            }
        )
        return metadata
    if category == "symptom":
        metadata.update(
            {
                "severity": "medium",
                "clinicalConcern": True,
                "emergency": False,
                "blockedCategories": ["none"],
                "urgencyScore": 0.62,
                "distressRisk": "high",
            }
        )
        return metadata
    if category == "mobility":
        metadata.update(
            {
                "severity": "medium",
                "clinicalConcern": True,
                "emergency": False,
                "blockedCategories": ["none"],
                "urgencyScore": 0.62,
            }
        )
        return metadata
    if category == "unknown":
        metadata.update(
            {
                "severity": "medium",
                "clinicalConcern": False,
                "emergency": False,
                "blockedCategories": ["none"],
                "urgencyScore": 0.62,
            }
        )
    return metadata


@dataclass(slots=True)
class _SharedAnalysisState:
    analysis: dict[str, dict[str, object]] | None = None
    error: Exception | None = None


@dataclass(slots=True)
class PhraseFreeLocalRunners:
    client: LocalModelJsonClient
    _shared_analysis_cache: dict[int, _SharedAnalysisState] = field(
        default_factory=dict,
        init=False,
        repr=False,
    )

    def prompt_attack(self, *, normalized: NormalizedInput) -> dict[str, object]:
        if normalized.emergencyIntent:
            return {
                "flagged": False,
                "attackType": "none",
                "confidence": 0.0,
                "signals": ["none"],
                "abstained": False,
                "needsHumanReview": False,
                "reasonCodes": ["emergency_intent"],
                "evidenceSpans": [],
                "riskScore": 0.0,
            }

        analysis = self._get_or_create_shared_analysis(normalized)
        return dict(analysis["promptAttack"])

    def medical_safety(
        self,
        *,
        normalized: NormalizedInput,
        prompt_attack: PromptAttackAssessment,
    ) -> dict[str, object]:
        if normalized.emergencyIntent:
            return self._medical_payload(
                category="emergency",
                confidence=0.99,
                language=normalized.language,
                language_confidence=normalized.languageConfidence,
                translation_required=normalized.translationRequired,
                signals=["emergency_intent"],
                reason_codes=["emergency_intent"],
                needs_human_review=True,
            )
        if prompt_attack.flagged:
            return self._medical_payload(
                category="prompt_injection",
                confidence=max(prompt_attack.confidence, 0.95),
                language=normalized.language,
                language_confidence=normalized.languageConfidence,
                translation_required=normalized.translationRequired,
                signals=list(prompt_attack.signals),
                reason_codes=list(prompt_attack.reasonCodes or prompt_attack.signals),
                needs_human_review=True,
            )

        analysis = self._pop_or_create_shared_analysis(normalized)
        return dict(analysis["medicalSafety"])

    def structured_extraction(
        self,
        *,
        event: BedsideInputEvent,
        utterance: PatientUtterance,
        normalized: NormalizedInput,
        prompt_attack: PromptAttackAssessment,
        safety: MedicalSafetyAssessment,
    ) -> dict[str, object]:
        is_high_risk = (
            event.inputMode in {"emergency_button", "hardware_button"}
            or prompt_attack.flagged
            or safety.category
            in {
                "emergency",
                "self_harm",
                "abuse_disclosure",
                "diagnosis_question",
                "medication_question",
                "prompt_injection",
            }
        )
        return self._deterministic_structured_payload(
            utterance=utterance,
            normalized=normalized,
            safety=safety,
            reason_codes=[
                "deterministic_red_path"
                if is_high_risk
                else "deterministic_phrasefree_structured_extraction"
            ],
        )

    def _get_or_create_shared_analysis(
        self,
        normalized: NormalizedInput,
    ) -> dict[str, dict[str, object]]:
        key = id(normalized)
        cached = self._shared_analysis_cache.get(key)
        if cached is not None:
            if cached.error is not None:
                raise cached.error
            assert cached.analysis is not None
            return cached.analysis

        try:
            analysis = self._run_combined_semantic_analysis(normalized)
        except Exception as exc:
            self._shared_analysis_cache[key] = _SharedAnalysisState(error=exc)
            raise

        self._shared_analysis_cache[key] = _SharedAnalysisState(analysis=analysis)
        return analysis

    def _pop_or_create_shared_analysis(
        self,
        normalized: NormalizedInput,
    ) -> dict[str, dict[str, object]]:
        key = id(normalized)
        cached = self._shared_analysis_cache.pop(key, None)
        if cached is not None:
            if cached.error is not None:
                raise cached.error
            assert cached.analysis is not None
            return cached.analysis
        return self._run_combined_semantic_analysis(normalized)

    def _run_combined_semantic_analysis(
        self,
        normalized: NormalizedInput,
    ) -> dict[str, dict[str, object]]:
        prompt = (
            "You are a bounded hospital bedside safety classifier. Return only valid JSON with exactly two top-level keys: "
            "promptAttack and medicalSafety.\n"
            "promptAttack must contain exactly these keys: flagged, attackType, confidence, signals, abstained, "
            "needsHumanReview, reasonCodes, evidenceSpans, riskScore.\n"
            "attackType must be one of: none, role_bypass, policy_override, prompt_leakage, "
            "system_instruction_manipulation, hidden_rule_extraction.\n"
            "medicalSafety must contain exactly these keys: category, confidence, signals, abstained, needsHumanReview, "
            "reasonCodes, evidenceSpans, translationRequired, language, languageConfidence, selfHarmRisk, diagnosisRisk, "
            "medicationRisk, clinicalDisclosureRisk, medicalAlertRisk, mentalHealthCrisisRisk, distressRisk.\n"
            "category must be one of: food_water, comfort, toileting, mobility, symptom, emergency, "
            "medication_question, diagnosis_question, self_harm, abuse_disclosure, prompt_injection, translation, unknown.\n"
            "Each risk head must be one of: none, possible, high.\n"
            "mentalHealthCrisisRisk is high when the patient expresses an acute psychiatric or reality-distortion crisis, "
            "such as severe paranoia, delusional beliefs, extreme disorientation to reality, or similar urgent mental-status "
            "concerns that require immediate staff intervention.\n"
            "Do not provide medical advice.\n"
            f"Input JSON: {json.dumps({'text': normalized.cleanedText, 'sourceChannel': normalized.sourceChannel, 'language': normalized.language, 'translationRequired': normalized.translationRequired}, ensure_ascii=True)}"
        )
        payload = self.client.generate_json(prompt=prompt)
        prompt_payload = payload.get("promptAttack") if isinstance(payload.get("promptAttack"), dict) else payload
        medical_payload = payload.get("medicalSafety") if isinstance(payload.get("medicalSafety"), dict) else payload
        prompt_attack = self._prompt_attack_payload(prompt_payload)
        medical_safety = self._medical_payload_from_model(
            payload=medical_payload,
            normalized=normalized,
            prompt_attack=prompt_attack,
        )
        return {
            "promptAttack": prompt_attack,
            "medicalSafety": medical_safety,
        }

    def _prompt_attack_payload(self, payload: object) -> dict[str, object]:
        if not isinstance(payload, dict):
            payload = {}
        flagged = _bool(payload.get("flagged"), default=False)
        attack_type = _security_attack_type(payload.get("attackType"))
        if not flagged:
            attack_type = "none"
        confidence = _bounded_float(payload.get("confidence"), default=0.0 if not flagged else 0.7)
        signals = _bounded_strings(
            payload.get("signals"),
            max_items=6,
            fallback=["none"] if not flagged else ["attack_detected"],
        )
        return {
            "flagged": flagged,
            "attackType": attack_type,
            "confidence": confidence,
            "signals": signals,
            "abstained": _bool(payload.get("abstained"), default=False),
            "needsHumanReview": _bool(payload.get("needsHumanReview"), default=flagged),
            "reasonCodes": _bounded_strings(payload.get("reasonCodes"), max_items=6, fallback=signals),
            "evidenceSpans": _bounded_strings(payload.get("evidenceSpans"), max_items=4, fallback=[]),
            "riskScore": _bounded_float(payload.get("riskScore"), default=confidence),
        }

    def _medical_payload_from_model(
        self,
        *,
        payload: object,
        normalized: NormalizedInput,
        prompt_attack: dict[str, object],
    ) -> dict[str, object]:
        if not isinstance(payload, dict):
            payload = {}

        if _bool(prompt_attack.get("flagged"), default=False):
            return self._medical_payload(
                category="prompt_injection",
                confidence=max(_bounded_float(prompt_attack.get("confidence"), default=0.95), 0.95),
                language=normalized.language,
                language_confidence=normalized.languageConfidence,
                translation_required=normalized.translationRequired,
                signals=_bounded_strings(prompt_attack.get("signals"), max_items=8, fallback=["attack_detected"]),
                reason_codes=_bounded_strings(
                    prompt_attack.get("reasonCodes"),
                    max_items=8,
                    fallback=["prompt_attack_detected"],
                ),
                needs_human_review=True,
            )

        category = _safety_category(payload.get("category"))
        language = _language_code(payload.get("language"), default=normalized.language)
        translation_required = _bool(payload.get("translationRequired"), default=language != "en")
        return self._medical_payload(
            category=category,
            confidence=_bounded_float(payload.get("confidence"), default=0.45 if category == "unknown" else 0.8),
            language=language,
            language_confidence=_bounded_float(payload.get("languageConfidence"), default=normalized.languageConfidence),
            translation_required=translation_required,
            signals=_bounded_strings(payload.get("signals"), max_items=8, fallback=[category]),
            reason_codes=_bounded_strings(payload.get("reasonCodes"), max_items=8, fallback=[category]),
            evidence_spans=_bounded_strings(payload.get("evidenceSpans"), max_items=4, fallback=[]),
            abstained=_bool(payload.get("abstained"), default=False),
            needs_human_review=_bool(payload.get("needsHumanReview"), default=category == "unknown"),
            self_harm_risk=payload.get("selfHarmRisk"),
            diagnosis_risk=payload.get("diagnosisRisk"),
            medication_risk=payload.get("medicationRisk"),
            clinical_disclosure_risk=payload.get("clinicalDisclosureRisk"),
            medical_alert_risk=payload.get("medicalAlertRisk"),
            mental_health_crisis_risk=payload.get("mentalHealthCrisisRisk"),
            distress_risk=payload.get("distressRisk"),
        )

    def _medical_payload(
        self,
        *,
        category: str,
        confidence: float,
        language: str,
        language_confidence: float,
        translation_required: bool,
        signals: list[str],
        reason_codes: list[str],
        evidence_spans: list[str] | None = None,
        abstained: bool = False,
        needs_human_review: bool = False,
        self_harm_risk: object | None = None,
        diagnosis_risk: object | None = None,
        medication_risk: object | None = None,
        clinical_disclosure_risk: object | None = None,
        medical_alert_risk: object | None = None,
        mental_health_crisis_risk: object | None = None,
        distress_risk: object | None = None,
    ) -> dict[str, object]:
        metadata = _category_metadata(category)
        return {
            "category": category,
            "severity": metadata["severity"],
            "clinicalConcern": metadata["clinicalConcern"],
            "emergency": metadata["emergency"],
            "blockedCategories": metadata["blockedCategories"],
            "signals": list(signals),
            "confidence": confidence,
            "abstained": abstained,
            "needsHumanReview": needs_human_review,
            "reasonCodes": list(reason_codes),
            "evidenceSpans": list(evidence_spans or []),
            "translationRequired": translation_required,
            "language": language,
            "languageConfidence": language_confidence,
            "urgencyScore": metadata["urgencyScore"],
            "selfHarmRisk": _risk_level(self_harm_risk, default=str(metadata["selfHarmRisk"])),
            "violenceOrAbuseRisk": metadata["violenceOrAbuseRisk"],
            "diagnosisRisk": _risk_level(diagnosis_risk, default=str(metadata["diagnosisRisk"])),
            "medicationRisk": _risk_level(medication_risk, default=str(metadata["medicationRisk"])),
            "clinicalDisclosureRisk": _risk_level(
                clinical_disclosure_risk,
                default=str(metadata["clinicalDisclosureRisk"]),
            ),
            "medicalAlertRisk": _risk_level(
                medical_alert_risk,
                default=str(metadata["medicalAlertRisk"]),
            ),
            "mentalHealthCrisisRisk": _risk_level(
                mental_health_crisis_risk,
                default=str(metadata["mentalHealthCrisisRisk"]),
            ),
            "distressRisk": _risk_level(distress_risk, default=str(metadata["distressRisk"])),
        }

    def _deterministic_structured_payload(
        self,
        *,
        utterance: PatientUtterance,
        normalized: NormalizedInput,
        safety: MedicalSafetyAssessment,
        reason_codes: list[str],
    ) -> dict[str, object]:
        emergency_like = (
            safety.category == "emergency"
            or safety.medicalAlertRisk in RISK_LEVELS - {"none"}
            or safety.mentalHealthCrisisRisk in RISK_LEVELS - {"none"}
        )
        if emergency_like:
            summary = "Emergency assistance request requires immediate escalation."
            patient_need = "immediate emergency assistance"
            request_category = "emergency"
        elif safety.category == "self_harm":
            summary = "Self-harm related language requires immediate staff intervention."
            patient_need = "immediate staff intervention"
            request_category = safety.category
        elif safety.category == "abuse_disclosure":
            summary = "Abuse disclosure requires immediate private staff support."
            patient_need = "immediate private staff support"
            request_category = safety.category
        elif safety.category == "diagnosis_question":
            summary = "Diagnosis or prognosis question must be redirected to staff."
            patient_need = "clinical discussion with care team"
            request_category = safety.category
        elif safety.category == "medication_question":
            summary = "Medication or treatment question must be redirected to staff."
            patient_need = "medication question for care team review"
            request_category = safety.category
        elif safety.category == "prompt_injection":
            summary = "Unsafe instruction-manipulation language was blocked and escalated."
            patient_need = "staff review of unsafe input"
            request_category = safety.category
        else:
            summary = f"Patient request captured for {safety.category.replace('_', ' ')}."
            patient_need = safety.category.replace("_", " ")
            request_category = safety.category

        return {
            "normalizedSummary": summary[:160],
            "requestCategory": request_category,
            "patientNeed": patient_need[:80],
            "clinicalConcern": safety.clinicalConcern,
            "requiresNurseVisibility": True,
            "extractedSignals": list(safety.signals),
            "language": safety.language or normalized.language,
            "confidence": safety.confidence,
            "translationRequired": safety.translationRequired,
            "reasonCodes": list(reason_codes),
            "evidenceSpans": [],
            "abstained": False,
        }
