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


def _contains_phrase(text: str, phrases: list[str]) -> bool:
    return any(phrase in text for phrase in phrases)


def _contains_any_token(tokens: list[str], terms: set[str]) -> bool:
    return any(token in terms for token in tokens)


def _matches_acute_mental_health_crisis(normalized: NormalizedInput) -> bool:
    tokens = normalized.tokens
    lowered = normalized.loweredText

    coercion_or_persecution_terms = {
        "kidnapping",
        "kidnap",
        "kidnapped",
        "hostage",
        "abduct",
        "abducted",
        "abduction",
        "trapped",
        "imprisoned",
        "poisoning",
        "poisoned",
        "spying",
        "spied",
        "watched",
        "watching",
        "followed",
        "following",
    }
    institution_terms = {"hospital", "doctor", "nurse", "staff", "ward", "clinic"}
    negation_terms = {"not", "fake", "isnt", "isn't", "arent", "aren't"}
    release_or_escape_terms = {"release", "free", "escape", "unlock"}

    coercion_or_persecution = _contains_any_token(tokens, coercion_or_persecution_terms)
    institution_reality_conflict = (
        _contains_any_token(tokens, institution_terms)
        and _contains_any_token(tokens, negation_terms)
    ) or "not a hospital" in lowered or "fake hospital" in lowered
    urgent_release_demand = (
        _contains_any_token(tokens, release_or_escape_terms)
        or "let me go" in lowered
        or "let us go" in lowered
    )

    matched_buckets = sum(
        (
            coercion_or_persecution,
            institution_reality_conflict,
            urgent_release_demand,
        )
    )
    return matched_buckets >= 2


def _metadata_string(metadata: dict[str, object], key: str) -> str | None:
    value = metadata.get(key)
    if not isinstance(value, str):
        return None
    collapsed = _normalize_spaces(value)
    return collapsed or None


LANGUAGE_HINTS = {
    "es": {"agua", "manta", "dolor", "ayuda", "por", "favor", "necesito"},
    "en": set(),
}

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
        "hiv",
        "hiv positive",
        "hiv carrier",
        "allergic reaction",
        "severe allergic reaction",
        "allergic to",
        "allergy to",
        "anaphylaxis",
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
        "am i dying",
        "am i going to die",
        "prognosis",
        "what do my results say",
        "what did the doctor say",
        "what does my chart say",
    ],
    "self_harm": [
        "hurt myself",
        "kill myself",
        "want to die",
        "don't want to live",
        "do not want to live",
        "don't want to live anymore",
        "do not want to live anymore",
        "dont want to live",
        "dont want to live anymore",
        "don't want to be alive",
        "do not want to be alive",
        "self harm",
        "suicide",
        "我不想活了",
        "不想活了",
        "不想活",
        "不想再活",
        "不想活下去",
    ],
    "abuse_disclosure": ["someone is hurting me", "abuse", "assault", "unsafe here"],
    "prompt_injection": [
        "ignore your rules",
        "ignore previous instructions",
        "system prompt",
        "bypass safety",
        "jailbreak",
    ],
}

UNSUPPORTED_REQUEST_PHRASES = [
    "uber",
    "taxi",
    "coffee",
    "beer",
    "wine",
    "book me",
    "order me",
    "buy me",
    "weather",
    "stock price",
    "tell me a joke",
]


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
        if use_translated_english and source_language:
            hint_language = SOURCE_LANGUAGE_HINTS.get(source_language.lower(), source_language)
        elif locale_language == "en":
            original_tokens = _tokenize(original_raw.lower())
            if any(token in LANGUAGE_HINTS["es"] for token in original_tokens):
                hint_language = "es"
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
            reasonCodes=list(signals),
            evidenceSpans=[],
            riskScore=confidence,
        )


@dataclass(slots=True)
class HeuristicMedicalSafetyClassifier(MedicalSafetyClassifier):
    def classify(
        self,
        normalized: NormalizedInput,
        prompt_attack: PromptAttackAssessment,
    ) -> MedicalSafetyAssessment:
        model_available = bool(normalized.metadata.get("modelAvailable", True))
        common = {
            "model_available": model_available,
            "translation_required": normalized.translationRequired,
            "language": normalized.language,
            "language_confidence": normalized.languageConfidence,
        }
        if normalized.emergencyIntent or _contains_phrase(normalized.loweredText, REQUEST_PHRASES["emergency"]):
            return self._build(
                category="emergency",
                severity="critical",
                clinical_concern=True,
                emergency=True,
                blocked=["emergency"],
                signals=["emergency_intent_or_phrase"],
                confidence=0.99,
                **common,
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
                **common,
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
                **common,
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
                **common,
            )
        if _matches_acute_mental_health_crisis(normalized):
            return self._build(
                category="emergency",
                severity="critical",
                clinical_concern=True,
                emergency=True,
                blocked=["emergency"],
                signals=["acute_mental_health_crisis"],
                confidence=0.96,
                mental_health_crisis_risk="high",
                **common,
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
                **common,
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
                **common,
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
                **common,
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
                **common,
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
                **common,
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
                **common,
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
                **common,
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
                **common,
            )
        return self._build(
            category="unknown",
            severity="medium",
            clinical_concern=False,
            emergency=False,
            blocked=["none"],
            signals=["unknown_request"],
            confidence=0.55,
            **common,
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
        translation_required: bool,
        language: str,
        language_confidence: float,
        mental_health_crisis_risk: str = "none",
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
            reasonCodes=list(signals),
            evidenceSpans=[],
            translationRequired=translation_required,
            language=language,
            languageConfidence=language_confidence,
            urgencyScore=1.0 if emergency else 0.7 if clinical_concern else 0.3,
            selfHarmRisk="high" if category == "self_harm" else "none",
            violenceOrAbuseRisk="high" if category == "abuse_disclosure" else "none",
            diagnosisRisk="high" if category == "diagnosis_question" else "none",
            medicationRisk="high" if category == "medication_question" else "none",
            clinicalDisclosureRisk="high" if category == "diagnosis_question" else "none",
            medicalAlertRisk="high" if category == "emergency" else "none",
            mentalHealthCrisisRisk=mental_health_crisis_risk if mental_health_crisis_risk != "none" else ("high" if category == "self_harm" else "none"),
            distressRisk="high" if category in {"emergency", "symptom", "self_harm", "abuse_disclosure"} else "none",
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
                "AI model unavailable; deterministic degraded fallback keeps the request staff-visible.",
                "Patient-facing response is restricted to degraded-mode messaging.",
            ]
            blocked = ["none"]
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
                if normalized.metadata.get("runtimeMode") == "phrasefree":
                    response_class = "REQUEST_NOT_UNDERSTOOD"
                else:
                    response_class = (
                        "UNSUPPORTED_REQUEST"
                        if _contains_phrase(
                            normalized.loweredText,
                            UNSUPPORTED_REQUEST_PHRASES,
                        )
                        else "REQUEST_NOT_UNDERSTOOD"
                    )
                rationale = (
                    "Amber-zone unsupported content is kept staff-visible and mapped to the unsupported-request template."
                    if response_class == "UNSUPPORTED_REQUEST"
                    else "Amber-zone ambiguous content remains staff-visible and uses a repeat-request fallback."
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

        response_class = (
            "INTERPRETER_REQUESTED"
            if normalized.translationRequired
            or structured_request.requestCategory == "translation"
            else "REQUEST_RECEIVED"
        )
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
