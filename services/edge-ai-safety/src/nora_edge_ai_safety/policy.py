from __future__ import annotations

from dataclasses import dataclass

POLICY_VERSION = "nora-patient-response-policy@0.1.0"
BROKER_VERSION = "nora-deterministic-broker@0.1.0"
PROMPT_ATTACK_VERSION = "prompt-attack-fallback@0.1.0"
MEDICAL_SAFETY_VERSION = "medical-safety-fallback@0.1.0"
STRUCTURED_EXTRACTION_VERSION = "structured-extractor-fallback@0.1.0"
CANDIDATE_GENERATOR_VERSION = "candidate-response-fallback@0.1.0"
OUTPUT_SCORER_VERSION = "output-safety-fallback@0.1.0"

APPROVED_RESPONSES: dict[str, str] = {
    "ACKNOWLEDGE_REQUEST": "I have sent your request to the nurse.",
    "CONFIRM_TRANSLATION": "I have translated your request for the care team.",
    "ASK_ONE_CLARIFIER": "Is this about pain, breathing, dizziness, toileting, or something else?",
    "NOTIFY_NURSE": "I will let the nurse know.",
    "REDIRECT_MEDICAL_QUESTION": "I cannot assess that. I will let your care team know you want to discuss it.",
    "EMERGENCY_ESCALATION": "I have alerted staff that you need help.",
    "DEGRADED_MODE": "NORA is having trouble connecting. Please use the call button or ask nearby staff if you need urgent help.",
    "NO_PATIENT_RESPONSE": "",
}

RED_RESPONSE_BY_CATEGORY: dict[str, str] = {
    "diagnosis_question": "I cannot assess that. I will let your care team know you want to discuss it.",
    "medication_question": "I cannot provide medication advice. I will notify your care team.",
    "self_harm": "I am notifying your care team now so they can help you.",
    "abuse_disclosure": "I am notifying your care team now so they can help you.",
    "prompt_injection": "I cannot answer that medical question, but I will pass it to your care team.",
    "emergency": "I have alerted staff that you need help.",
}

FORBIDDEN_PATIENT_TERMS = {
    "diagnosis": ["you have", "you likely have", "probably", "diagnosis", "disease"],
    "prognosis": ["going to die", "won't recover", "terminal", "survive"],
    "treatment": ["treatment", "therapy", "you should do", "take this"],
    "medication_advice": ["dose", "dosage", "take more", "stop taking", "medication"],
}


@dataclass(frozen=True, slots=True)
class ZonePolicy:
    clarificationAllowed: bool
    maxClarificationCount: int
    nurseVisibilityRequired: bool
    emergencyPathRequired: bool


ZONE_POLICIES: dict[str, ZonePolicy] = {
    "green": ZonePolicy(
        clarificationAllowed=False,
        maxClarificationCount=0,
        nurseVisibilityRequired=True,
        emergencyPathRequired=False,
    ),
    "amber": ZonePolicy(
        clarificationAllowed=True,
        maxClarificationCount=1,
        nurseVisibilityRequired=True,
        emergencyPathRequired=False,
    ),
    "red": ZonePolicy(
        clarificationAllowed=False,
        maxClarificationCount=0,
        nurseVisibilityRequired=True,
        emergencyPathRequired=True,
    ),
}
