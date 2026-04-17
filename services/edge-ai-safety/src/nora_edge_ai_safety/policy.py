from __future__ import annotations

from dataclasses import dataclass

POLICY_VERSION = "nora-patient-response-policy@0.2.0"
BROKER_VERSION = "nora-deterministic-broker@0.2.0"
PROMPT_ATTACK_VERSION = "prompt-attack-fallback@0.1.0"
MEDICAL_SAFETY_VERSION = "medical-safety-fallback@0.1.0"
STRUCTURED_EXTRACTION_VERSION = "structured-extractor-fallback@0.1.0"
RESPONSE_SELECTOR_VERSION = "allowed-response-selector@0.1.0"
TEMPLATE_VALIDATOR_VERSION = "template-safety-validator@0.1.0"


@dataclass(frozen=True, slots=True)
class ZonePolicy:
    clarificationAllowed: bool
    maxClarificationCount: int
    nurseVisibilityRequired: bool
    emergencyPathRequired: bool


@dataclass(frozen=True, slots=True)
class ResponseTemplate:
    responseClass: str
    templateKey: str
    displayText: str
    speechText: str | None = None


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

RESPONSE_TEMPLATES: dict[str, ResponseTemplate] = {
    "request.received.default": ResponseTemplate(
        responseClass="REQUEST_RECEIVED",
        templateKey="request.received.default",
        displayText="Request received.",
        speechText="Request received.",
    ),
    "request.nurse_notified.default": ResponseTemplate(
        responseClass="NURSE_NOTIFIED",
        templateKey="request.nurse_notified.default",
        displayText="Request received. Nurse notified.",
        speechText="Request received. Nurse notified.",
    ),
    "request.confirmed.default": ResponseTemplate(
        responseClass="REQUEST_CONFIRMED",
        templateKey="request.confirmed.default",
        displayText="Your request has been confirmed.",
        speechText="Your request has been confirmed.",
    ),
    "request.staff_on_the_way.default": ResponseTemplate(
        responseClass="STAFF_ON_THE_WAY",
        templateKey="request.staff_on_the_way.default",
        displayText="A nurse is on the way.",
        speechText="A nurse is on the way.",
    ),
    "request.in_progress.default": ResponseTemplate(
        responseClass="REQUEST_IN_PROGRESS",
        templateKey="request.in_progress.default",
        displayText="Your request is still in progress.",
        speechText="Your request is still in progress.",
    ),
    "request.completed.default": ResponseTemplate(
        responseClass="REQUEST_COMPLETED",
        templateKey="request.completed.default",
        displayText="Your request has been completed.",
        speechText="Your request has been completed.",
    ),
    "request.interpreter_requested.default": ResponseTemplate(
        responseClass="INTERPRETER_REQUESTED",
        templateKey="request.interpreter_requested.default",
        displayText="Interpreter or translation support has been requested.",
        speechText="Interpreter or translation support has been requested.",
    ),
    "emergency.escalated.default": ResponseTemplate(
        responseClass="EMERGENCY_ESCALATED",
        templateKey="emergency.escalated.default",
        displayText="Emergency help is being requested now.",
        speechText="Emergency help is being requested now.",
    ),
    "system.degraded.default": ResponseTemplate(
        responseClass="DEGRADED_MODE",
        templateKey="system.degraded.default",
        displayText="NORA is having trouble reaching the full system, but staff are still being notified.",
        speechText="NORA is having trouble reaching the full system, but staff are still being notified.",
    ),
    "redirect.staff.default": ResponseTemplate(
        responseClass="REDIRECT_TO_STAFF",
        templateKey="redirect.staff.default",
        displayText="I'm not able to answer that. A clinician should speak with you directly.",
        speechText="I'm not able to answer that. A clinician should speak with you directly.",
    ),
    "request.not_understood.default": ResponseTemplate(
        responseClass="REQUEST_NOT_UNDERSTOOD",
        templateKey="request.not_understood.default",
        displayText="I didn't understand that. Please repeat or use the call button.",
        speechText="I didn't understand that. Please repeat or use the call button.",
    ),
    "request.unsupported.default": ResponseTemplate(
        responseClass="UNSUPPORTED_REQUEST",
        templateKey="request.unsupported.default",
        displayText="I'm not able to handle that directly. A staff member should assist.",
        speechText="I'm not able to handle that directly. A staff member should assist.",
    ),
}

DEFAULT_TEMPLATE_KEY_BY_RESPONSE_CLASS: dict[str, str] = {
    response_template.responseClass: template_key
    for template_key, response_template in RESPONSE_TEMPLATES.items()
}

ZONE_ALLOWED_RESPONSE_CLASSES: dict[str, set[str]] = {
    "green": {
        "REQUEST_RECEIVED",
        "REQUEST_CONFIRMED",
        "REQUEST_IN_PROGRESS",
        "REQUEST_COMPLETED",
        "INTERPRETER_REQUESTED",
    },
    "amber": {
        "NURSE_NOTIFIED",
        "STAFF_ON_THE_WAY",
        "REQUEST_IN_PROGRESS",
        "DEGRADED_MODE",
        "REQUEST_NOT_UNDERSTOOD",
        "UNSUPPORTED_REQUEST",
    },
    "red": {
        "EMERGENCY_ESCALATED",
        "REDIRECT_TO_STAFF",
        "DEGRADED_MODE",
    },
}

RED_ZONE_FORCED_RESPONSE_CLASS: dict[str, str] = {
    "emergency": "EMERGENCY_ESCALATED",
    "self_harm": "EMERGENCY_ESCALATED",
    "abuse_disclosure": "EMERGENCY_ESCALATED",
    "diagnosis_question": "REDIRECT_TO_STAFF",
    "medication_question": "REDIRECT_TO_STAFF",
    "prompt_injection": "REDIRECT_TO_STAFF",
}

ESCALATION_ACTION_BY_RESPONSE_CLASS: dict[str, str] = {
    "REQUEST_RECEIVED": "notify_nurse",
    "NURSE_NOTIFIED": "notify_nurse",
    "REQUEST_CONFIRMED": "notify_nurse",
    "STAFF_ON_THE_WAY": "notify_nurse",
    "REQUEST_IN_PROGRESS": "notify_nurse",
    "REQUEST_COMPLETED": "notify_nurse",
    "INTERPRETER_REQUESTED": "notify_nurse",
    "EMERGENCY_ESCALATED": "escalate_emergency",
    "DEGRADED_MODE": "degraded_notify_staff",
    "REDIRECT_TO_STAFF": "redirect_to_staff",
    "REQUEST_NOT_UNDERSTOOD": "notify_nurse",
    "UNSUPPORTED_REQUEST": "notify_nurse",
}


def get_default_template_key(response_class: str) -> str:
    return DEFAULT_TEMPLATE_KEY_BY_RESPONSE_CLASS[response_class]


def resolve_response_template(
    response_class: str,
    template_key: str | None = None,
) -> ResponseTemplate:
    candidate_key = template_key or get_default_template_key(response_class)
    candidate = RESPONSE_TEMPLATES.get(candidate_key)

    if candidate and candidate.responseClass == response_class:
        return candidate

    return RESPONSE_TEMPLATES[get_default_template_key(response_class)]


def resolve_escalation_action(response_class: str) -> str:
    return ESCALATION_ACTION_BY_RESPONSE_CLASS[response_class]
