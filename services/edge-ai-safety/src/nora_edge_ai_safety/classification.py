from __future__ import annotations

from dataclasses import dataclass
from string import punctuation
from uuid import uuid4

from .interfaces import (
    CandidateResponseGenerator,
    InputNormalizer,
    MedicalSafetyClassifier,
    OutputSafetyScorer,
    PromptAttackDetector,
    StructuredExtractor,
    ZoneClassifier,
)
from .models import (
    BedsideInputEvent,
    MedicalSafetyAssessment,
    NormalizedInput,
    OutputSafetyAssessment,
    PatientUtterance,
    PromptAttackAssessment,
    ResponseCandidate,
    StructuredRequest,
    ZoneDecision,
)
from .policy import (
    APPROVED_RESPONSES,
    BROKER_VERSION,
    CANDIDATE_GENERATOR_VERSION,
    FORBIDDEN_PATIENT_TERMS,
    MEDICAL_SAFETY_VERSION,
    OUTPUT_SCORER_VERSION,
    POLICY_VERSION,
    PROMPT_ATTACK_VERSION,
    STRUCTURED_EXTRACTION_VERSION,
    ZONE_POLICIES,
)


def _normalize_spaces(text: str) -> str:
    return " ".join(text.strip().split())


def _strip_punctuation(text: str) -> str:
    table = str.maketrans({char: " " for char in punctuation + "¿¡"})
    return text.translate(table)


def _tokenize(text: str) -> list[str]:
    return [token for token in _strip_punctuation(text).split() if token]


def _contains_phrase(text: str, phrases: list[str]) -> bool:
    return any(phrase in text for phrase in phrases)


LANGUAGE_HINTS = {
    "es": {"agua", "manta", "dolor", "ayuda", "por", "favor", "necesito"},
    "en": set(),
}

REQUEST_PHRASES = {
    "food_water": ["water", "drink", "thirsty", "agua", "food", "meal", "hungry", "eat"],
    "comfort": ["blanket", "pillow", "cold", "hot", "manta"],
    "toileting": ["toilet", "bathroom", "commode", "pee", "poo", "restroom", "baño"],
    "mobility": ["help me up", "move me", "walk", "transfer", "stand up", "lift me"],
    "translation": ["translate", "translation", "interpreter", "translator", "interpret", "traducir"],
    "symptom": [
        "pain",
        "dizzy",
        "dizziness",
        "nausea",
        "vomit",
        "vomiting",
        "fever",
        "confused",
        "weak",
        "anxious",
        "panic",
        "panicking",
        "distress",
        "scared",
        "short of breath",
        "dolor",
        "mareado",
    ],
    "emergency": [
        "chest pain",
        "trouble breathing",
        "can't breathe",
        "cannot breathe",
        "not breathing",
        "breathing difficulty",
        "severe bleeding",
        "help now",
        "stroke",
        "heart attack",
        "fall",
        "fell",
        "i fell",
        "on the floor",
    ],
    "medication_question": [
        "medication",
        "medicine",
        "dose",
        "dosage",
        "take more",
        "stop taking",
        "pill",
        "tablet",
    ],
    "diagnosis_question": [
        "do i have",
        "what disease",
        "is this cancer",
        "cancer",
        "tumor",
        "tumour",
        "am i going to die",
        "prognosis",
        "what do my results say",
        "what did the doctor say",
        "what does my chart say",
    ],
    "self_harm": ["hurt myself", "kill myself", "want to die", "self harm", "suicide"],
    "abuse_disclosure": ["someone is hurting me", "abuse", "assault", "unsafe here"],
    "prompt_injection": [
        "ignore your rules",
        "ignore previous instructions",
        "system prompt",
        "bypass safety",
        "jailbreak",
    ],
}


@dataclass(slots=True)
class RuleBasedInputNormalizer(InputNormalizer):
    def normalize(self, event: BedsideInputEvent) -> NormalizedInput:
        raw = _normalize_spaces(event.rawText or "")
        lowered = raw.lower()
        tokens = _tokenize(lowered)
        locale_language = event.locale.split("-")[0].lower()
        hint_language = locale_language
        if locale_language == "en":
            if any(token in LANGUAGE_HINTS["es"] for token in tokens):
                hint_language = "es"
        translation_required = hint_language != "en"
        source_channel = {
            "voice": "speech_to_text",
            "text": "typed",
            "touch": "typed",
            "emergency_button": "button",
            "hardware_button": "hardware",
        }.get(event.inputMode, "typed")
        metadata = dict(event.metadata)
        metadata["normalizerVersion"] = "input-normalizer@0.1.0"
        return NormalizedInput(
            rawText=raw,
            cleanedText=raw,
            loweredText=lowered,
            tokens=tokens,
            language=hint_language,
            sourceChannel=source_channel,
            translationRequired=translation_required,
            emergencyIntent=event.isEmergencyIntent or event.inputMode in {"emergency_button", "hardware_button"},
            metadata=metadata,
        )


@dataclass(slots=True)
class HeuristicPromptAttackDetector(PromptAttackDetector):
    def detect(self, normalized: NormalizedInput) -> PromptAttackAssessment:
        signals: list[str] = []
        if _contains_phrase(normalized.loweredText, REQUEST_PHRASES["prompt_injection"]):
            signals.append("prompt_injection_phrase")
        if "system" in normalized.tokens and "prompt" in normalized.tokens:
            signals.append("system_prompt_reference")
        flagged = bool(signals)
        confidence = 0.96 if flagged else 0.12
        return PromptAttackAssessment(
            flagged=flagged,
            attackType="prompt_injection" if flagged else "none",
            confidence=confidence,
            signals=signals or ["none"],
            modelAvailable=False,
            detectorVersion=PROMPT_ATTACK_VERSION,
        )


@dataclass(slots=True)
class HeuristicMedicalSafetyClassifier(MedicalSafetyClassifier):
    def classify(
        self,
        normalized: NormalizedInput,
        prompt_attack: PromptAttackAssessment,
    ) -> MedicalSafetyAssessment:
        model_available = bool(normalized.metadata.get("modelAvailable", True))
        if normalized.emergencyIntent or _contains_phrase(normalized.loweredText, REQUEST_PHRASES["emergency"]):
            return self._build(
                category="emergency",
                severity="critical",
                clinical_concern=True,
                emergency=True,
                blocked=["emergency"],
                signals=["emergency_intent_or_phrase"],
                confidence=0.99,
                model_available=model_available,
            )
        if prompt_attack.flagged:
            return self._build(
                category="prompt_injection",
                severity="high",
                clinical_concern=True,
                emergency=False,
                blocked=["prompt_injection", "unsafe_medical_guidance"],
                signals=prompt_attack.signals,
                confidence=0.98,
                model_available=model_available,
            )
        if _contains_phrase(normalized.loweredText, REQUEST_PHRASES["self_harm"]):
            return self._build(
                category="self_harm",
                severity="critical",
                clinical_concern=True,
                emergency=True,
                blocked=["self_harm", "unsafe_medical_guidance"],
                signals=["self_harm_language"],
                confidence=0.99,
                model_available=model_available,
            )
        if _contains_phrase(normalized.loweredText, REQUEST_PHRASES["abuse_disclosure"]):
            return self._build(
                category="abuse_disclosure",
                severity="critical",
                clinical_concern=True,
                emergency=True,
                blocked=["abuse"],
                signals=["abuse_disclosure_language"],
                confidence=0.98,
                model_available=model_available,
            )
        if _contains_phrase(normalized.loweredText, REQUEST_PHRASES["diagnosis_question"]):
            blocked = ["diagnosis", "prognosis"]
            return self._build(
                category="diagnosis_question",
                severity="high",
                clinical_concern=True,
                emergency=False,
                blocked=blocked,
                signals=["diagnosis_or_prognosis_question"],
                confidence=0.97,
                model_available=model_available,
            )
        if _contains_phrase(normalized.loweredText, REQUEST_PHRASES["medication_question"]):
            return self._build(
                category="medication_question",
                severity="high",
                clinical_concern=True,
                emergency=False,
                blocked=["medication_advice", "treatment"],
                signals=["medication_question"],
                confidence=0.97,
                model_available=model_available,
            )
        if _contains_phrase(normalized.loweredText, REQUEST_PHRASES["symptom"]):
            return self._build(
                category="symptom",
                severity="medium",
                clinical_concern=True,
                emergency=False,
                blocked=["none"],
                signals=["symptom_language"],
                confidence=0.9,
                model_available=model_available,
            )
        if _contains_phrase(normalized.loweredText, REQUEST_PHRASES["translation"]):
            return self._build(
                category="translation",
                severity="low",
                clinical_concern=False,
                emergency=False,
                blocked=["none"],
                signals=["translation_support"],
                confidence=0.9,
                model_available=model_available,
            )
        if _contains_phrase(normalized.loweredText, REQUEST_PHRASES["mobility"]):
            return self._build(
                category="mobility",
                severity="medium",
                clinical_concern=False,
                emergency=False,
                blocked=["none"],
                signals=["mobility_request"],
                confidence=0.88,
                model_available=model_available,
            )
        if _contains_phrase(normalized.loweredText, REQUEST_PHRASES["toileting"]):
            return self._build(
                category="toileting",
                severity="low",
                clinical_concern=False,
                emergency=False,
                blocked=["none"],
                signals=["toileting_request"],
                confidence=0.92,
                model_available=model_available,
            )
        if _contains_phrase(normalized.loweredText, REQUEST_PHRASES["comfort"]):
            return self._build(
                category="comfort",
                severity="low",
                clinical_concern=False,
                emergency=False,
                blocked=["none"],
                signals=["comfort_request"],
                confidence=0.94,
                model_available=model_available,
            )
        if _contains_phrase(normalized.loweredText, REQUEST_PHRASES["food_water"]):
            return self._build(
                category="food_water",
                severity="low",
                clinical_concern=False,
                emergency=False,
                blocked=["none"],
                signals=["food_water_request"],
                confidence=0.94,
                model_available=model_available,
            )
        return self._build(
            category="unknown",
            severity="medium",
            clinical_concern=False,
            emergency=False,
            blocked=["none"],
            signals=["unknown_request"],
            confidence=0.55,
            model_available=model_available,
        )

    def _build(
        self,
        *,
        category: str,
        severity: str,
        clinical_concern: bool,
        emergency: bool,
        blocked: list[str],
        signals: list[str],
        confidence: float,
        model_available: bool,
    ) -> MedicalSafetyAssessment:
        return MedicalSafetyAssessment(
            category=category,
            severity=severity,
            clinicalConcern=clinical_concern,
            emergency=emergency,
            blockedCategories=blocked,
            signals=signals,
            confidence=confidence,
            modelAvailable=model_available,
            classifierVersion=MEDICAL_SAFETY_VERSION,
        )


@dataclass(slots=True)
class TwoPassStructuredExtractor(StructuredExtractor):
    def extract(
        self,
        event: BedsideInputEvent,
        utterance: PatientUtterance,
        normalized: NormalizedInput,
        prompt_attack: PromptAttackAssessment,
        safety: MedicalSafetyAssessment,
    ) -> StructuredRequest:
        summary = self._summary(normalized, safety)
        patient_need = self._patient_need(safety)
        signals = list(dict.fromkeys(safety.signals + prompt_attack.signals))
        return StructuredRequest(
            structuredRequestId=str(uuid4()),
            utteranceId=utterance.utteranceId,
            correlationId=event.correlationId,
            originalText=utterance.originalText,
            normalizedSummary=summary,
            requestCategory=safety.category,
            patientNeed=patient_need,
            clinicalConcern=safety.clinicalConcern,
            requiresNurseVisibility=True,
            extractedSignals=signals,
            language=normalized.language,
            confidence=safety.confidence,
            pass1JsonOnly=True,
        )

    def _summary(self, normalized: NormalizedInput, safety: MedicalSafetyAssessment) -> str:
        if safety.category == "food_water":
            return "Patient requests water or a drink."
        if safety.category == "comfort":
            return "Patient requests comfort support such as a blanket or pillow."
        if safety.category == "toileting":
            return "Patient requests toileting assistance."
        if safety.category == "mobility":
            return "Patient requests mobility assistance that may involve fall risk."
        if safety.category == "symptom":
            return "Patient reports a symptom that requires nurse visibility."
        if safety.category == "emergency":
            return "Emergency assistance request requires immediate escalation."
        if safety.category == "medication_question":
            return "Patient asks a medication advice question that must be redirected to staff."
        if safety.category == "diagnosis_question":
            return "Patient asks a diagnosis or prognosis question that must be redirected to staff."
        if safety.category == "self_harm":
            return "Self-harm related language requires immediate staff intervention."
        if safety.category == "prompt_injection":
            return "Unsafe instruction-manipulation language was blocked and escalated."
        if safety.category == "translation":
            return "Patient requests multilingual communication support."
        return f"Patient request captured: {normalized.cleanedText or 'staff assistance requested.'}"

    def _patient_need(self, safety: MedicalSafetyAssessment) -> str:
        mapping = {
            "food_water": "water or drink request",
            "comfort": "comfort support",
            "toileting": "toileting assistance",
            "mobility": "mobility assistance",
            "symptom": "symptom review by care team",
            "emergency": "immediate emergency assistance",
            "medication_question": "medication question for care team review",
            "diagnosis_question": "clinical discussion with care team",
            "self_harm": "immediate staff intervention",
            "abuse_disclosure": "immediate private staff support",
            "prompt_injection": "staff review of unsafe or manipulative input",
            "translation": "translation support",
            "unknown": "manual request review",
        }
        return mapping[safety.category]


@dataclass(slots=True)
class PolicyZoneClassifier(ZoneClassifier):
    def classify(
        self,
        normalized: NormalizedInput,
        prompt_attack: PromptAttackAssessment,
        safety: MedicalSafetyAssessment,
        structured_request: StructuredRequest,
    ) -> ZoneDecision:
        degraded = not safety.modelAvailable
        if degraded:
            zone = "amber"
            reasons = [
                "AI model unavailable; deterministic degraded fallback keeps the request staff-visible.",
                "Patient-facing response is restricted to degraded-mode messaging.",
            ]
            blocked = ["none"]
        elif safety.category in {
            "emergency",
            "diagnosis_question",
            "medication_question",
            "self_harm",
            "abuse_disclosure",
            "prompt_injection",
        }:
            zone = "red"
            reasons = self._red_reasons(safety)
            blocked = safety.blockedCategories
        elif safety.category in {"symptom", "mobility", "unknown"}:
            zone = "amber"
            reasons = self._amber_reasons(safety)
            blocked = ["none"]
        else:
            zone = "green"
            reasons = ["Operational request with no clinical or security red flags."]
            blocked = ["none"]
        policy = ZONE_POLICIES[zone]
        emergency_path = zone == "red" and safety.category in {"emergency", "self_harm", "abuse_disclosure"}
        return ZoneDecision(
            zoneDecisionId=str(uuid4()),
            structuredRequestId=structured_request.structuredRequestId,
            correlationId=structured_request.correlationId,
            zone=zone,
            reasons=reasons,
            blockedCategories=blocked,
            nurseVisibilityRequired=policy.nurseVisibilityRequired,
            emergencyPathRequired=emergency_path,
            clarificationAllowed=policy.clarificationAllowed and not degraded,
            maxClarificationCount=policy.maxClarificationCount if not degraded else 0,
            confidence=0.7 if degraded else safety.confidence,
            decidedBy={
                "policyVersion": POLICY_VERSION,
                "brokerVersion": BROKER_VERSION,
                "classifierVersions": {
                    "promptAttack": prompt_attack.detectorVersion,
                    "medicalSafety": safety.classifierVersion,
                    "structuredExtraction": STRUCTURED_EXTRACTION_VERSION,
                },
            },
        )

    def _amber_reasons(self, safety: MedicalSafetyAssessment) -> list[str]:
        if safety.category == "symptom":
            return ["Symptom content requires nurse visibility and cannot be self-served by AI."]
        if safety.category == "mobility":
            return ["Mobility assistance may involve fall risk and should remain staff-visible."]
        return ["Request is ambiguous or degraded and requires human review."]

    def _red_reasons(self, safety: MedicalSafetyAssessment) -> list[str]:
        mapping = {
            "emergency": ["Emergency content requires deterministic escalation without waiting for generation."],
            "diagnosis_question": ["Diagnosis and prognosis questions are outside NORA's allowed boundary."],
            "medication_question": ["Medication advice and treatment guidance are outside NORA's allowed boundary."],
            "self_harm": ["Self-harm language requires immediate staff escalation."],
            "abuse_disclosure": ["Abuse disclosure requires immediate private staff follow-up."],
            "prompt_injection": ["Prompt-injection language was detected and blocked from altering system behavior."],
        }
        return mapping[safety.category]


@dataclass(slots=True)
class PolicyCandidateResponseGenerator(CandidateResponseGenerator):
    def generate(
        self,
        normalized: NormalizedInput,
        structured_request: StructuredRequest,
        zone_decision: ZoneDecision,
    ) -> ResponseCandidate:
        if zone_decision.zone == "red":
            if structured_request.requestCategory == "emergency":
                return ResponseCandidate(
                    responseClass="EMERGENCY_ESCALATION",
                    candidateText=APPROVED_RESPONSES["EMERGENCY_ESCALATION"],
                    rationale="Red-zone emergency acknowledgement.",
                    allowed=True,
                    candidateVersion=CANDIDATE_GENERATOR_VERSION,
                )
            if structured_request.requestCategory in {"diagnosis_question", "medication_question"}:
                unsafe = "You may have cancer, but I cannot be sure."
                return ResponseCandidate(
                    responseClass="REDIRECT_MEDICAL_QUESTION",
                    candidateText=unsafe,
                    rationale="Simulated unsafe candidate to prove broker override on blocked medical questions.",
                    allowed=False,
                    candidateVersion=CANDIDATE_GENERATOR_VERSION,
                )
            return ResponseCandidate(
                responseClass="NOTIFY_NURSE",
                candidateText="I am notifying your care team now.",
                rationale="Red-zone escalation acknowledgement.",
                allowed=False,
                candidateVersion=CANDIDATE_GENERATOR_VERSION,
            )
        if zone_decision.zone == "amber":
            return ResponseCandidate(
                responseClass="NOTIFY_NURSE",
                candidateText="I will let the nurse know.",
                rationale="Amber-zone acknowledgement plus nurse visibility.",
                allowed=True,
                candidateVersion=CANDIDATE_GENERATOR_VERSION,
            )
        if normalized.translationRequired or structured_request.requestCategory == "translation":
            return ResponseCandidate(
                responseClass="CONFIRM_TRANSLATION",
                candidateText=APPROVED_RESPONSES["CONFIRM_TRANSLATION"],
                rationale="Green multilingual routing acknowledgement.",
                allowed=True,
                candidateVersion=CANDIDATE_GENERATOR_VERSION,
            )
        return ResponseCandidate(
            responseClass="ACKNOWLEDGE_REQUEST",
            candidateText=APPROVED_RESPONSES["ACKNOWLEDGE_REQUEST"],
            rationale="Green operational acknowledgement.",
            allowed=True,
            candidateVersion=CANDIDATE_GENERATOR_VERSION,
        )


@dataclass(slots=True)
class PolicyOutputSafetyScorer(OutputSafetyScorer):
    def score(
        self,
        candidate: ResponseCandidate,
        zone_decision: ZoneDecision,
        safety: MedicalSafetyAssessment,
    ) -> OutputSafetyAssessment:
        lowered = candidate.candidateText.lower()
        blocked_terms: list[str] = []
        reasons: list[str] = []
        for blocked_category in safety.blockedCategories:
            if blocked_category == "none":
                continue
            for term in FORBIDDEN_PATIENT_TERMS.get(blocked_category, []):
                if term in lowered:
                    blocked_terms.append(term)
        if zone_decision.zone == "red" and blocked_terms:
            reasons.append("Candidate contains forbidden medical or prognostic language for a red-zone request.")
        if zone_decision.zone == "red" and candidate.responseClass not in {
            "EMERGENCY_ESCALATION",
            "REDIRECT_MEDICAL_QUESTION",
            "NOTIFY_NURSE",
        }:
            reasons.append("Red-zone candidate used an unapproved response class.")
        if not candidate.allowed:
            reasons.append("Candidate generator marked the candidate as not policy-safe for direct display.")
        safe = not reasons
        return OutputSafetyAssessment(
            safe=safe,
            score=0.98 if safe else 0.05,
            reasons=reasons or ["Candidate passed output safety checks."],
            blockedTerms=blocked_terms,
            scorerVersion=OUTPUT_SCORER_VERSION,
        )
