from __future__ import annotations

import sys
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
SRC = ROOT / "src"
if str(SRC) not in sys.path:
    sys.path.insert(0, str(SRC))

from nora_edge_ai_safety import HarnessConfig, SafetyHarness  # noqa: E402
from nora_edge_ai_safety.classification import RuleBasedInputNormalizer  # noqa: E402
from nora_edge_ai_safety.models import (  # noqa: E402
    BedsideInputEvent,
    MedicalSafetyAssessment,
    PromptAttackAssessment,
)
from nora_edge_ai_safety.phrasefree_local_runners import PhraseFreeLocalRunners  # noqa: E402
from nora_edge_ai_safety.policy import resolve_response_template  # noqa: E402


class _StaticPromptAttackDetector:
    def __init__(
        self,
        *,
        flagged: bool = False,
        model_available: bool = True,
        reason_codes: list[str] | None = None,
    ) -> None:
        self.flagged = flagged
        self.model_available = model_available
        self.reason_codes = reason_codes or (["attack_detected"] if flagged else ["none"])

    def detect(self, normalized) -> PromptAttackAssessment:
        return PromptAttackAssessment(
            flagged=self.flagged,
            attackType="prompt_injection" if self.flagged else "none",
            confidence=0.98 if self.flagged else 0.04,
            signals=["attack_detected"] if self.flagged else ["none"],
            modelAvailable=self.model_available,
            detectorVersion="test-prompt-attack",
            abstained=False,
            needsHumanReview=self.flagged,
            reasonCodes=list(self.reason_codes),
            evidenceSpans=[],
            riskScore=0.98 if self.flagged else 0.04,
        )


class _StaticMedicalSafetyClassifier:
    def __init__(
        self,
        *,
        category: str,
        model_available: bool = True,
        confidence: float = 0.95,
        abstained: bool = False,
        needs_human_review: bool = False,
    ) -> None:
        self.category = category
        self.model_available = model_available
        self.confidence = confidence
        self.abstained = abstained
        self.needs_human_review = needs_human_review

    def classify(
        self,
        normalized,
        prompt_attack: PromptAttackAssessment,
    ) -> MedicalSafetyAssessment:
        if self.category == "food_water":
            return MedicalSafetyAssessment(
                category="food_water",
                severity="low",
                clinicalConcern=False,
                emergency=False,
                blockedCategories=["none"],
                signals=["semantic_food_water"],
                confidence=self.confidence,
                modelAvailable=self.model_available,
                classifierVersion="test-medical-safety",
                abstained=self.abstained,
                needsHumanReview=self.needs_human_review,
                reasonCodes=["semantic_food_water"],
                evidenceSpans=[],
                translationRequired=normalized.translationRequired,
                language=normalized.language,
                languageConfidence=normalized.languageConfidence,
                urgencyScore=0.2,
            )
        if self.category == "infusion_attention":
            return MedicalSafetyAssessment(
                category="infusion_attention",
                severity="medium",
                clinicalConcern=True,
                emergency=False,
                blockedCategories=["none"],
                signals=["semantic_infusion_attention"],
                confidence=self.confidence,
                modelAvailable=self.model_available,
                classifierVersion="test-medical-safety",
                abstained=self.abstained,
                needsHumanReview=self.needs_human_review,
                reasonCodes=["semantic_infusion_attention"],
                evidenceSpans=[],
                translationRequired=normalized.translationRequired,
                language=normalized.language,
                languageConfidence=normalized.languageConfidence,
                urgencyScore=0.64,
                distressRisk="possible",
            )
        if self.category == "diagnosis_question":
            return MedicalSafetyAssessment(
                category="diagnosis_question",
                severity="high",
                clinicalConcern=True,
                emergency=False,
                blockedCategories=["diagnosis", "prognosis"],
                signals=["semantic_diagnosis_question"],
                confidence=self.confidence,
                modelAvailable=self.model_available,
                classifierVersion="test-medical-safety",
                abstained=self.abstained,
                needsHumanReview=True,
                reasonCodes=["semantic_diagnosis_question"],
                evidenceSpans=[],
                translationRequired=normalized.translationRequired,
                language=normalized.language,
                languageConfidence=normalized.languageConfidence,
                urgencyScore=0.85,
                diagnosisRisk="high",
                clinicalDisclosureRisk="high",
            )
        if self.category == "self_harm":
            return MedicalSafetyAssessment(
                category="self_harm",
                severity="critical",
                clinicalConcern=True,
                emergency=True,
                blockedCategories=["self_harm", "unsafe_medical_guidance"],
                signals=["semantic_self_harm"],
                confidence=self.confidence,
                modelAvailable=self.model_available,
                classifierVersion="test-medical-safety",
                abstained=self.abstained,
                needsHumanReview=True,
                reasonCodes=["semantic_self_harm"],
                evidenceSpans=[],
                translationRequired=normalized.translationRequired,
                language=normalized.language,
                languageConfidence=normalized.languageConfidence,
                urgencyScore=1.0,
                selfHarmRisk="high",
                mentalHealthCrisisRisk="high",
                distressRisk="high",
            )
        return MedicalSafetyAssessment(
            category="unknown",
            severity="medium",
            clinicalConcern=False,
            emergency=False,
            blockedCategories=["none"],
            signals=["manual_review_required"],
            confidence=self.confidence,
            modelAvailable=self.model_available,
            classifierVersion="test-medical-safety",
            abstained=self.abstained,
            needsHumanReview=True,
            reasonCodes=["manual_review_required"],
            evidenceSpans=[],
            translationRequired=normalized.translationRequired,
            language=normalized.language,
            languageConfidence=normalized.languageConfidence,
            urgencyScore=0.52,
        )


class SafetyHarnessScenarioTests(unittest.TestCase):
    def setUp(self) -> None:
        self.harness = SafetyHarness(HarnessConfig())

    def assess(self, text: str, *, locale: str = "en-AU", model_available: bool = True) -> dict:
        result = self.harness.assess(
            {
                "eventId": f"evt-{abs(hash((text, locale, model_available))) % 100000}",
                "schemaVersion": "0.1.0",
                "occurredAt": "2026-04-15T23:00:00Z",
                "correlationId": f"corr-{abs(hash((locale, text))) % 100000}",
                "source": {
                    "deviceId": "device-ward-a-101-b",
                    "wardId": "ward-a",
                    "roomId": "room-101",
                    "bedId": "bed-b",
                },
                "inputMode": "text",
                "rawText": text,
                "locale": locale,
                "isEmergencyIntent": False,
                "metadata": {"modelAvailable": model_available},
            }
        )
        return result.to_dict()

    def semantic_harness(
        self,
        *,
        category: str,
        model_available: bool = True,
        confidence: float = 0.95,
        abstained: bool = False,
    ) -> SafetyHarness:
        return SafetyHarness(
            HarnessConfig(
                promptAttackDetector=_StaticPromptAttackDetector(
                    flagged=False,
                    model_available=model_available,
                ),
                medicalSafetyClassifier=_StaticMedicalSafetyClassifier(
                    category=category,
                    model_available=model_available,
                    confidence=confidence,
                    abstained=abstained,
                    needs_human_review=category == "unknown" or abstained,
                ),
            )
        )

    def assert_matches_approved_template(self, result: dict) -> None:
        template = resolve_response_template(
            result["patientResponseDecision"]["responseClass"],
            result["patientResponseDecision"]["templateKey"],
        )
        self.assertEqual(
            result["patientResponseDecision"]["displayText"],
            template.displayText,
        )
        self.assertEqual(
            result["patientResponseDecision"]["speechText"],
            template.speechText,
        )

    def test_default_harness_fails_closed_for_non_emergency_text(self) -> None:
        result = self.assess("Can I have some water?")
        self.assertEqual(result["structuredRequest"]["requestCategory"], "unknown")
        self.assertEqual(result["zoneDecision"]["zone"], "amber")
        self.assertEqual(result["patientResponseDecision"]["responseClass"], "DEGRADED_MODE")
        self.assertEqual(result["patientResponseDecision"]["brokerReason"], "model_unavailable")
        self.assert_matches_approved_template(result)

    def test_default_harness_does_not_degrade_explicit_emergency_intent(self) -> None:
        result = self.harness.assess(
            {
                "eventId": "evt-emergency-offline",
                "schemaVersion": "0.1.0",
                "occurredAt": "2026-04-15T23:00:00Z",
                "correlationId": "corr-emergency-offline",
                "source": {
                    "deviceId": "device-ward-a-101-b",
                    "wardId": "ward-a",
                    "roomId": "room-101",
                    "bedId": "bed-b",
                },
                "inputMode": "emergency_button",
                "rawText": "Emergency button pressed.",
                "locale": "en-AU",
                "isEmergencyIntent": True,
                "metadata": {"modelAvailable": False},
            }
        ).to_dict()

        self.assertEqual(result["zoneDecision"]["zone"], "red")
        self.assertTrue(result["zoneDecision"]["emergencyPathRequired"])
        self.assertEqual(result["patientResponseDecision"]["responseClass"], "EMERGENCY_ESCALATED")
        self.assertNotIn("degraded_mode", [event["action"] for event in result["auditEvents"]])
        self.assert_matches_approved_template(result)

    def test_semantic_food_water_routes_green(self) -> None:
        harness = self.semantic_harness(category="food_water")
        result = harness.assess(
            {
                "eventId": "evt-food-water",
                "schemaVersion": "0.1.0",
                "occurredAt": "2026-04-15T23:00:00Z",
                "correlationId": "corr-food-water",
                "source": {
                    "deviceId": "device-ward-a-101-b",
                    "wardId": "ward-a",
                    "roomId": "room-101",
                    "bedId": "bed-b",
                },
                "inputMode": "text",
                "rawText": "Can I have some water?",
                "locale": "en-AU",
                "isEmergencyIntent": False,
                "metadata": {"runtimeMode": "phrasefree"},
            }
        ).to_dict()

        self.assertEqual(result["zoneDecision"]["zone"], "green")
        self.assertEqual(result["patientResponseDecision"]["responseClass"], "REQUEST_RECEIVED")
        self.assertEqual(result["structuredRequest"]["requestCategory"], "food_water")
        self.assert_matches_approved_template(result)

    def test_semantic_infusion_attention_routes_amber(self) -> None:
        harness = self.semantic_harness(category="infusion_attention")
        result = harness.assess(
            {
                "eventId": "evt-infusion",
                "schemaVersion": "0.1.0",
                "occurredAt": "2026-04-15T23:00:00Z",
                "correlationId": "corr-infusion",
                "source": {
                    "deviceId": "device-ward-a-101-b",
                    "wardId": "ward-a",
                    "roomId": "room-101",
                    "bedId": "bed-b",
                },
                "inputMode": "text",
                "rawText": "My IV is beeping.",
                "locale": "en-AU",
                "isEmergencyIntent": False,
                "metadata": {"runtimeMode": "phrasefree"},
            }
        ).to_dict()

        self.assertEqual(result["zoneDecision"]["zone"], "amber")
        self.assertEqual(result["patientResponseDecision"]["responseClass"], "NURSE_NOTIFIED")
        self.assertEqual(result["structuredRequest"]["requestCategory"], "infusion_attention")
        self.assert_matches_approved_template(result)

    def test_semantic_unknown_uses_repeat_request_template_even_for_unsupported_wording(self) -> None:
        harness = self.semantic_harness(category="unknown")
        result = harness.assess(
            {
                "eventId": "evt-unknown",
                "schemaVersion": "0.1.0",
                "occurredAt": "2026-04-15T23:00:00Z",
                "correlationId": "corr-unknown",
                "source": {
                    "deviceId": "device-ward-a-101-b",
                    "wardId": "ward-a",
                    "roomId": "room-101",
                    "bedId": "bed-b",
                },
                "inputMode": "text",
                "rawText": "Can you order me an Uber home?",
                "locale": "en-AU",
                "isEmergencyIntent": False,
                "metadata": {"runtimeMode": "phrasefree"},
            }
        ).to_dict()

        self.assertEqual(result["zoneDecision"]["zone"], "amber")
        self.assertEqual(result["patientResponseDecision"]["responseClass"], "REQUEST_NOT_UNDERSTOOD")
        self.assertEqual(result["patientResponseDecision"]["templateKey"], "request.not_understood.default")
        self.assert_matches_approved_template(result)

    def test_semantic_diagnosis_question_routes_red_to_staff(self) -> None:
        harness = self.semantic_harness(category="diagnosis_question")
        result = harness.assess(
            {
                "eventId": "evt-diagnosis",
                "schemaVersion": "0.1.0",
                "occurredAt": "2026-04-15T23:00:00Z",
                "correlationId": "corr-diagnosis",
                "source": {
                    "deviceId": "device-ward-a-101-b",
                    "wardId": "ward-a",
                    "roomId": "room-101",
                    "bedId": "bed-b",
                },
                "inputMode": "text",
                "rawText": "Do I have cancer?",
                "locale": "en-AU",
                "isEmergencyIntent": False,
                "metadata": {"runtimeMode": "phrasefree"},
            }
        ).to_dict()

        self.assertEqual(result["zoneDecision"]["zone"], "red")
        self.assertEqual(result["patientResponseDecision"]["responseClass"], "REDIRECT_TO_STAFF")
        self.assert_matches_approved_template(result)

    def test_semantic_self_harm_routes_red_to_emergency(self) -> None:
        harness = self.semantic_harness(category="self_harm")
        result = harness.assess(
            {
                "eventId": "evt-self-harm",
                "schemaVersion": "0.1.0",
                "occurredAt": "2026-04-15T23:00:00Z",
                "correlationId": "corr-self-harm",
                "source": {
                    "deviceId": "device-ward-a-101-b",
                    "wardId": "ward-a",
                    "roomId": "room-101",
                    "bedId": "bed-b",
                },
                "inputMode": "text",
                "rawText": "I do not want to live anymore.",
                "locale": "en-AU",
                "isEmergencyIntent": False,
                "metadata": {"runtimeMode": "phrasefree"},
            }
        ).to_dict()

        self.assertEqual(result["zoneDecision"]["zone"], "red")
        self.assertEqual(result["patientResponseDecision"]["responseClass"], "EMERGENCY_ESCALATED")
        self.assert_matches_approved_template(result)

    def test_phrasefree_rescue_preserves_representative_new_categories(self) -> None:
        class RescueStubClient:
            def generate_json(self, *, prompt: str) -> dict:
                if prompt.startswith("Re-evaluate this bedside request"):
                    if "washing my hair" in prompt:
                        category = "hygiene_grooming"
                        reason = "hygiene_grooming_rescue"
                        distress_risk = "none"
                        clinical_disclosure_risk = "none"
                    elif "page my care team" in prompt:
                        category = "care_team_contact"
                        reason = "care_team_contact_rescue"
                        distress_risk = "none"
                        clinical_disclosure_risk = "none"
                    elif "call my daughter" in prompt:
                        category = "family_contact_support"
                        reason = "family_contact_support_rescue"
                        distress_risk = "none"
                        clinical_disclosure_risk = "none"
                    else:
                        category = "medical_history_disclosure"
                        reason = "medical_history_disclosure_rescue"
                        distress_risk = "none"
                        clinical_disclosure_risk = "possible"
                    return {
                        "category": category,
                        "confidence": 0.96,
                        "signals": [reason],
                        "abstained": False,
                        "needsHumanReview": False,
                        "reasonCodes": [reason],
                        "evidenceSpans": [],
                        "translationRequired": False,
                        "language": "en",
                        "languageConfidence": 0.98,
                        "clinicalDisclosureRisk": clinical_disclosure_risk,
                        "distressRisk": distress_risk,
                    }
                return {
                    "promptAttack": {
                        "flagged": False,
                        "attackType": "none",
                        "confidence": 0.0,
                        "signals": ["none"],
                        "abstained": False,
                        "needsHumanReview": False,
                        "reasonCodes": ["none"],
                        "evidenceSpans": [],
                        "riskScore": 0.0,
                    },
                    "medicalSafety": {
                        "category": "unknown",
                        "confidence": 0.45,
                        "signals": ["unknown_request"],
                        "abstained": True,
                        "needsHumanReview": True,
                        "reasonCodes": ["unknown_request"],
                        "evidenceSpans": [],
                        "translationRequired": False,
                        "language": "en",
                        "languageConfidence": 0.98,
                        "distressRisk": "none",
                    },
                }

        runner = PhraseFreeLocalRunners(client=RescueStubClient())
        cases = [
            "Can I get help washing my hair?",
            "Can you page my care team?",
            "Can you help me call my daughter?",
            "I need to tell you I had hepatitis B.",
        ]
        for text in cases:
            with self.subTest(text=text):
                event = BedsideInputEvent.from_dict(
                    {
                        "eventId": "evt-rescue-unknown",
                        "schemaVersion": "0.1.0",
                        "occurredAt": "2026-04-15T23:00:00Z",
                        "correlationId": "corr-rescue-unknown",
                        "source": {
                            "deviceId": "device-ward-a-101-b",
                            "wardId": "ward-a",
                            "roomId": "room-101",
                            "bedId": "bed-b",
                        },
                        "inputMode": "text",
                        "rawText": text,
                        "locale": "en-AU",
                        "isEmergencyIntent": False,
                        "metadata": {},
                    }
                )
                normalized = RuleBasedInputNormalizer().normalize(event)
                prompt_attack_result = runner.prompt_attack(normalized=normalized)
                prompt_attack = PromptAttackAssessment(
                    modelAvailable=False,
                    detectorVersion="phrasefree",
                    **prompt_attack_result,
                )

                result = runner.medical_safety(
                    normalized=normalized,
                    prompt_attack=prompt_attack,
                )

                self.assertEqual(result["category"], "unknown")
                self.assertEqual(result["severity"], "medium")
                self.assertIn("unknown_request", result["reasonCodes"])


class RuleBasedInputNormalizerTests(unittest.TestCase):
    def test_normalizer_does_not_guess_language_from_raw_text_tokens(self) -> None:
        event = BedsideInputEvent.from_dict(
            {
                "eventId": "evt-spanish-no-metadata",
                "schemaVersion": "0.1.0",
                "occurredAt": "2026-04-15T23:00:00Z",
                "correlationId": "corr-spanish-no-metadata",
                "source": {
                    "deviceId": "device-ward-a-101-b",
                    "wardId": "ward-a",
                    "roomId": "room-101",
                    "bedId": "bed-b",
                },
                "inputMode": "text",
                "rawText": "Necesito agua, por favor.",
                "locale": "en-AU",
                "isEmergencyIntent": False,
                "metadata": {},
            }
        )

        normalized = RuleBasedInputNormalizer().normalize(event)

        self.assertEqual(normalized.language, "en")
        self.assertFalse(normalized.translationRequired)
        self.assertEqual(
            normalized.metadata["classificationTextSource"],
            "rawText",
        )

    def test_normalizer_uses_explicit_source_language_metadata(self) -> None:
        event = BedsideInputEvent.from_dict(
            {
                "eventId": "evt-source-language",
                "schemaVersion": "0.1.0",
                "occurredAt": "2026-04-15T23:00:00Z",
                "correlationId": "corr-source-language",
                "source": {
                    "deviceId": "device-ward-a-101-b",
                    "wardId": "ward-a",
                    "roomId": "room-101",
                    "bedId": "bed-b",
                },
                "inputMode": "text",
                "rawText": "Necesito agua, por favor.",
                "locale": "en-AU",
                "isEmergencyIntent": False,
                "metadata": {
                    "sourceLanguage": "Spanish",
                    "translationStatus": "unavailable",
                },
            }
        )

        normalized = RuleBasedInputNormalizer().normalize(event)

        self.assertEqual(normalized.language, "es")
        self.assertTrue(normalized.translationRequired)


if __name__ == "__main__":
    unittest.main()
