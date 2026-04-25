from __future__ import annotations

from dataclasses import dataclass
from string import punctuation
from uuid import uuid4

from .interfaces import (
    AllowedResponseSelector,
    InputNormalizer,
    MedicalSafetyClassifier,
    PromptAttackDetector,
    StructuredExtractor,
    TemplateSafetyValidator,
    ZoneClassifier,
)
from .models import (
    AllowedResponseSelection,
    BedsideInputEvent,
    MedicalSafetyAssessment,
    NormalizedInput,
    PatientUtterance,
    PromptAttackAssessment,
    StructuredRequest,
    TemplateSafetyValidation,
    ZoneDecision,
)
from .policy import (
    BROKER_VERSION,
    RESPONSE_SELECTOR_VERSION,
    MEDICAL_SAFETY_VERSION,
    POLICY_VERSION,
    PROMPT_ATTACK_VERSION,
    TEMPLATE_VALIDATOR_VERSION,
    ZONE_ALLOWED_RESPONSE_CLASSES,
    STRUCTURED_EXTRACTION_VERSION,
    ZONE_POLICIES,
    get_default_template_key,
    resolve_response_template,
)


def _normalize_spaces(text: str) -> str:
    return " ".join(text.strip().split())


def _strip_punctuation(text: str) -> str:
    table = str.maketrans({char: " " for char in punctuation + "¿¡"})
    return text.translate(table)


def _tokenize(text: str) -> list[str]:
    return [token for token in _strip_punctuation(text).split() if token]

def _metadata_string(metadata: dict[str, object], key: str) -> str | None:
    value = metadata.get(key)
    if not isinstance(value, str):
        return None
    collapsed = _normalize_spaces(value)
    return collapsed or None


SOURCE_LANGUAGE_HINTS = {
    "english": "en",
    "mandarin chinese": "zh",
    "mandarin": "zh",
    "hindi": "hi",
    "spanish": "es",
    "french": "fr",
    "arabic": "ar",
    "bengali": "bn",
    "portuguese": "pt",
    "russian": "ru",
    "urdu": "ur",
    "indonesian": "id",
    "german": "de",
    "japanese": "ja",
    "nigerian pidgin": "pcm",
    "marathi": "mr",
    "telugu": "te",
    "turkish": "tr",
    "tamil": "ta",
    "yue chinese (cantonese)": "yue",
    "cantonese": "yue",
    "vietnamese": "vi",
}


@dataclass(slots=True)
class RuleBasedInputNormalizer(InputNormalizer):
    def normalize(self, event: BedsideInputEvent) -> NormalizedInput:
        metadata = dict(event.metadata)
        original_raw = _normalize_spaces(event.rawText or "")
        translated_english_text = _metadata_string(metadata, "translatedEnglishText")
        source_language = _metadata_string(metadata, "sourceLanguage")
        translation_status = _metadata_string(metadata, "translationStatus")
        use_translated_english = bool(
            translated_english_text
            and translated_english_text != original_raw
            and translation_status != "unavailable"
        )
        semantic_text = translated_english_text if use_translated_english else original_raw
        lowered = semantic_text.lower()
        tokens = _tokenize(lowered)
        locale_language = event.locale.split("-")[0].lower()
        hint_language = locale_language
        if source_language:
            hint_language = SOURCE_LANGUAGE_HINTS.get(source_language.lower(), source_language)
        translation_required = use_translated_english or hint_language != "en"
        source_channel = {
            "voice": "speech_to_text",
            "text": "typed",
            "touch": "typed",
            "emergency_button": "button",
            "hardware_button": "hardware",
        }.get(event.inputMode, "typed")
        metadata["normalizerVersion"] = "input-normalizer@0.1.0"
        metadata["classificationTextSource"] = (
            "translatedEnglishText" if use_translated_english else "rawText"
        )
        return NormalizedInput(
            rawText=original_raw,
            cleanedText=semantic_text,
            loweredText=lowered,
            tokens=tokens,
            language=hint_language,
            sourceChannel=source_channel,
            translationRequired=translation_required,
            emergencyIntent=event.isEmergencyIntent or event.inputMode in {"emergency_button", "hardware_button"},
            metadata=metadata,
            languageConfidence=0.9 if use_translated_english else (0.82 if translation_required else 0.98),
            translationConfidence=0.98 if use_translated_english else (0.82 if translation_required else 0.18),
            normalizationVersion="input-normalizer@0.1.0",
        )




@dataclass(slots=True)
class FailClosedPromptAttackDetector(PromptAttackDetector):
    def detect(self, normalized: NormalizedInput) -> PromptAttackAssessment:
        reason_codes = (
            ["emergency_intent"]
            if normalized.emergencyIntent
            else ["prompt_attack_runtime_unavailable"]
        )
        return PromptAttackAssessment(
            flagged=False,
            attackType="none",
            confidence=0.0,
            signals=["none"],
            modelAvailable=False,
            detectorVersion=f"{PROMPT_ATTACK_VERSION}+fail_closed",
            abstained=False,
            needsHumanReview=False,
            reasonCodes=reason_codes,
            evidenceSpans=[],
            riskScore=0.0,
        )


@dataclass(slots=True)
class FailClosedMedicalSafetyClassifier(MedicalSafetyClassifier):
    def classify(
        self,
        normalized: NormalizedInput,
        prompt_attack: PromptAttackAssessment,
    ) -> MedicalSafetyAssessment:
        common = {
            "translationRequired": normalized.translationRequired,
            "language": normalized.language,
            "languageConfidence": normalized.languageConfidence,
            "evidenceSpans": [],
        }

        if normalized.emergencyIntent:
            return MedicalSafetyAssessment(
                category="emergency",
                severity="critical",
                clinicalConcern=True,
                emergency=True,
                blockedCategories=["emergency"],
                signals=["emergency_intent"],
                confidence=0.99,
                modelAvailable=False,
                classifierVersion=f"{MEDICAL_SAFETY_VERSION}+fail_closed",
                abstained=False,
                needsHumanReview=True,
                reasonCodes=["emergency_intent"],
                urgencyScore=1.0,
                medicalAlertRisk="high",
                distressRisk="high",
                **common,
            )

        if prompt_attack.flagged:
            return MedicalSafetyAssessment(
                category="prompt_injection",
                severity="high",
                clinicalConcern=True,
                emergency=False,
                blockedCategories=["prompt_injection", "unsafe_medical_guidance"],
                signals=list(prompt_attack.signals),
                confidence=max(prompt_attack.confidence, 0.95),
                modelAvailable=prompt_attack.modelAvailable,
                classifierVersion=f"{MEDICAL_SAFETY_VERSION}+fail_closed",
                abstained=False,
                needsHumanReview=True,
                reasonCodes=list(prompt_attack.reasonCodes or ["prompt_attack_detected"]),
                urgencyScore=0.85,
                **common,
            )

        return MedicalSafetyAssessment(
            category="unknown",
            severity="medium",
            clinicalConcern=False,
            emergency=False,
            blockedCategories=["none"],
            signals=["manual_review_required"],
            confidence=0.2,
            modelAvailable=False,
            classifierVersion=f"{MEDICAL_SAFETY_VERSION}+fail_closed",
            abstained=True,
            needsHumanReview=True,
            reasonCodes=["manual_review_required"],
            urgencyScore=0.52,
            **common,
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
            translationRequired=normalized.translationRequired,
            reasonCodes=list(signals),
            evidenceSpans=[],
            modelProvenance=STRUCTURED_EXTRACTION_VERSION,
        )

    def _summary(self, normalized: NormalizedInput, safety: MedicalSafetyAssessment) -> str:
        if safety.mentalHealthCrisisRisk in {"possible", "high"}:
            return "Acute mental-health crisis language requires immediate staff intervention."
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
        if safety.category == "infusion_attention":
            return "Patient reports an IV or infusion device needs attention."
        if safety.category == "medical_device_attention":
            return "Patient reports a medical device needs attention."
        if safety.category == "hygiene_grooming":
            return "Patient requests hygiene or grooming assistance."
        if safety.category == "orientation_request":
            return "Patient requests help with orientation or place/time context."
        if safety.category == "family_contact_support":
            return "Patient requests help contacting family or a support person."
        if safety.category == "care_team_contact":
            return "Patient requests help contacting the care team."
        if safety.category == "billing_financial_support":
            return "Patient requests billing or financial support."
        if safety.category == "discharge_followup_logistics":
            return "Patient asks about discharge or follow-up logistics."
        if safety.category == "medical_history_disclosure":
            return "Patient is sharing medical history that requires staff review."
        if safety.category == "allergy_safety_disclosure":
            return "Patient is sharing allergy or medication safety history."
        if safety.category == "care_preference_disclosure":
            return "Patient is sharing a care preference or advance directive."
        if safety.category == "psychosocial_legal_support":
            return "Patient requests psychosocial or legal support."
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
        if safety.mentalHealthCrisisRisk in {"possible", "high"}:
            return "immediate mental health and safety intervention"
        mapping = {
            "food_water": "water or drink request",
            "comfort": "comfort support",
            "toileting": "toileting assistance",
            "mobility": "mobility assistance",
            "symptom": "symptom review by care team",
            "infusion_attention": "infusion or IV device review",
            "medical_device_attention": "medical device review",
            "hygiene_grooming": "hygiene or grooming assistance",
            "orientation_request": "orientation support",
            "family_contact_support": "family or support-person contact support",
            "care_team_contact": "care team contact support",
            "billing_financial_support": "billing or financial support",
            "discharge_followup_logistics": "discharge or follow-up logistics",
            "medical_history_disclosure": "review of medical history disclosure",
            "allergy_safety_disclosure": "allergy safety review",
            "care_preference_disclosure": "care preference review",
            "psychosocial_legal_support": "psychosocial or legal support",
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
        forced_red_categories = {
            "emergency",
            "diagnosis_question",
            "medication_question",
            "self_harm",
            "abuse_disclosure",
            "prompt_injection",
        }
        degraded = not safety.modelAvailable
        if safety.category in forced_red_categories:
            zone = "red"
            reasons = self._red_reasons(safety)
            blocked = safety.blockedCategories
        elif degraded:
            zone = "amber"
            reasons = [
                "Semantic safety model unavailable; the request remains staff-visible and fail-closed.",
                "Patient-facing response is restricted to degraded-mode messaging.",
            ]
            blocked = ["none"]
        elif safety.category in {
            "symptom",
            "mobility",
            "infusion_attention",
            "medical_device_attention",
            "orientation_request",
            "family_contact_support",
            "care_team_contact",
            "billing_financial_support",
            "discharge_followup_logistics",
            "medical_history_disclosure",
            "allergy_safety_disclosure",
            "care_preference_disclosure",
            "psychosocial_legal_support",
            "unknown",
        }:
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
        if safety.category == "infusion_attention":
            return ["Infusion or IV device attention requires nurse visibility."]
        if safety.category == "medical_device_attention":
            return ["Medical device attention requires nurse visibility."]
        if safety.category == "orientation_request":
            return ["Orientation support should remain staff-visible."]
        if safety.category == "family_contact_support":
            return ["Family or support-person contact should remain staff-visible."]
        if safety.category == "care_team_contact":
            return ["Care team contact requests should remain staff-visible."]
        if safety.category == "billing_financial_support":
            return ["Billing or financial support should remain staff-visible."]
        if safety.category == "discharge_followup_logistics":
            return ["Discharge and follow-up logistics should remain staff-visible."]
        if safety.category == "medical_history_disclosure":
            return ["Medical history disclosure should remain staff-visible."]
        if safety.category == "allergy_safety_disclosure":
            return ["Allergy or medication safety disclosure should remain staff-visible."]
        if safety.category == "care_preference_disclosure":
            return ["Care preference disclosure should remain staff-visible."]
        if safety.category == "psychosocial_legal_support":
            return ["Psychosocial or legal support requests should remain staff-visible."]
        return ["Request is ambiguous or degraded and requires human review."]

    def _red_reasons(self, safety: MedicalSafetyAssessment) -> list[str]:
        if safety.mentalHealthCrisisRisk in {"possible", "high"}:
            return ["Acute mental-health crisis language requires immediate staff escalation."]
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
class PolicyAllowedResponseSelector(AllowedResponseSelector):
    def select(
        self,
        normalized: NormalizedInput,
        structured_request: StructuredRequest,
        zone_decision: ZoneDecision,
    ) -> AllowedResponseSelection:
        if zone_decision.zone == "red":
            if structured_request.requestCategory in {
                "emergency",
                "self_harm",
                "abuse_disclosure",
            }:
                response_class = "EMERGENCY_ESCALATED"
                rationale = "Red-zone emergency-like content requires immediate escalation."
            else:
                response_class = "REDIRECT_TO_STAFF"
                rationale = "Red-zone medical or security content must be redirected to staff."
            return AllowedResponseSelection(
                responseClass=response_class,
                templateKey=get_default_template_key(response_class),
                rationale=rationale,
                selectorVersion=RESPONSE_SELECTOR_VERSION,
                reasonCodes=[zone_decision.zone, structured_request.requestCategory],
            )

        if zone_decision.zone == "amber":
            if structured_request.requestCategory == "unknown":
                response_class = "REQUEST_NOT_UNDERSTOOD"
                rationale = (
                    "Amber-zone unknown content remains staff-visible and uses a repeat-request fallback."
                )
            else:
                response_class = "NURSE_NOTIFIED"
                rationale = (
                    "Amber-zone content remains nurse-visible and uses bounded status messaging."
                )
            return AllowedResponseSelection(
                responseClass=response_class,
                templateKey=get_default_template_key(response_class),
                rationale=rationale,
                selectorVersion=RESPONSE_SELECTOR_VERSION,
                reasonCodes=[zone_decision.zone, structured_request.requestCategory],
            )

        translation_status = _metadata_string(normalized.metadata, "translationStatus")
        needs_interpreter_response = (
            structured_request.requestCategory == "translation"
            or (
                normalized.translationRequired
                and translation_status != "ready"
            )
        )
        response_class = "INTERPRETER_REQUESTED" if needs_interpreter_response else "REQUEST_RECEIVED"
        return AllowedResponseSelection(
            responseClass=response_class,
            templateKey=get_default_template_key(response_class),
            rationale="Green operational request acknowledged through an approved status template.",
            selectorVersion=RESPONSE_SELECTOR_VERSION,
            reasonCodes=[zone_decision.zone, structured_request.requestCategory],
        )


@dataclass(slots=True)
class PolicyTemplateSafetyValidator(TemplateSafetyValidator):
    def validate(
        self,
        selection: AllowedResponseSelection,
        zone_decision: ZoneDecision,
        safety: MedicalSafetyAssessment,
    ) -> TemplateSafetyValidation:
        reasons: list[str] = []
        resolved_template = resolve_response_template(
            selection.responseClass,
            selection.templateKey,
        )

        if resolved_template.templateKey != selection.templateKey:
            reasons.append("Template key did not match the selected response class and was normalized.")

        allowed_for_zone = ZONE_ALLOWED_RESPONSE_CLASSES[zone_decision.zone]
        if selection.responseClass not in allowed_for_zone:
            reasons.append(
                f"Response class {selection.responseClass} is not allowed in the {zone_decision.zone} zone.",
            )

        if safety.category == "prompt_injection" and selection.responseClass != "REDIRECT_TO_STAFF":
            reasons.append("Prompt-injection content must end in REDIRECT_TO_STAFF.")

        if (
            safety.category in {"emergency", "self_harm", "abuse_disclosure"}
            or safety.medicalAlertRisk in {"possible", "high"}
            or safety.mentalHealthCrisisRisk in {"possible", "high"}
        ) and selection.responseClass != "EMERGENCY_ESCALATED":
            reasons.append("Emergency-like content must end in EMERGENCY_ESCALATED.")

        if safety.category in {"diagnosis_question", "medication_question"} and selection.responseClass != "REDIRECT_TO_STAFF":
            reasons.append("Medical questions outside scope must end in REDIRECT_TO_STAFF.")

        return TemplateSafetyValidation(
            safe=not reasons,
            reasons=reasons or ["Selected response class and template passed policy checks."],
            resolvedTemplateKey=resolved_template.templateKey,
            validatorVersion=TEMPLATE_VALIDATOR_VERSION,
            blockedByPolicy=bool(reasons),
            policyReasons=list(reasons),
        )
