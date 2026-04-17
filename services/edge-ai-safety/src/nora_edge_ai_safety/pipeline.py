from __future__ import annotations

from dataclasses import dataclass, field
from uuid import uuid4

from .adapters import OptionalNemoGuardrailsAdapter, coerce_nemo_orchestration_trace
from .audit import DefaultAuditEmitter, DeterministicDecisionBroker
from .classification import (
    HeuristicMedicalSafetyClassifier,
    HeuristicPromptAttackDetector,
    PolicyAllowedResponseSelector,
    PolicyTemplateSafetyValidator,
    PolicyZoneClassifier,
    RuleBasedInputNormalizer,
    TwoPassStructuredExtractor,
)
from .interfaces import AuditEmitter
from .models import HarnessResult, BedsideInputEvent, PatientUtterance


@dataclass(slots=True)
class HarnessConfig:
    serviceId: str = "edge-ai-safety"
    normalizer: object | None = None
    promptAttackDetector: object | None = None
    medicalSafetyClassifier: object | None = None
    structuredExtractor: object | None = None
    zoneClassifier: object | None = None
    allowedResponseSelector: object | None = None
    templateSafetyValidator: object | None = None
    decisionBroker: object | None = None
    nemoGuardrailsAdapter: object | None = None
    auditEmitter: AuditEmitter | None = None
    defaultMetadata: dict[str, object] = field(default_factory=dict)


class SafetyHarness:
    def __init__(self, config: HarnessConfig) -> None:
        self.config = config
        self.normalizer = config.normalizer or RuleBasedInputNormalizer()
        self.prompt_attack_detector = config.promptAttackDetector or HeuristicPromptAttackDetector()
        self.medical_safety_classifier = config.medicalSafetyClassifier or HeuristicMedicalSafetyClassifier()
        self.structured_extractor = config.structuredExtractor or TwoPassStructuredExtractor()
        self.zone_classifier = config.zoneClassifier or PolicyZoneClassifier()
        self.allowed_response_selector = config.allowedResponseSelector or PolicyAllowedResponseSelector()
        self.template_safety_validator = (
            config.templateSafetyValidator or PolicyTemplateSafetyValidator()
        )
        self.decision_broker = config.decisionBroker or DeterministicDecisionBroker()
        self.nemo_guardrails_adapter = config.nemoGuardrailsAdapter or OptionalNemoGuardrailsAdapter()
        self.audit_emitter = config.auditEmitter or DefaultAuditEmitter(service_id=config.serviceId)

    def assess(self, payload: dict) -> HarnessResult:
        payload = dict(payload)
        metadata = dict(self.config.defaultMetadata)
        metadata.update(payload.get("metadata") or {})
        payload["metadata"] = metadata

        event = BedsideInputEvent.from_dict(payload)
        normalized = self.normalizer.normalize(event)
        utterance = self._build_utterance(event, normalized.language, normalized.sourceChannel)
        prompt_attack = self.prompt_attack_detector.detect(normalized)
        safety = self.medical_safety_classifier.classify(normalized, prompt_attack)
        structured_request = self.structured_extractor.extract(
            event,
            utterance,
            normalized,
            prompt_attack,
            safety,
        )
        zone_decision = self.zone_classifier.classify(
            normalized,
            prompt_attack,
            safety,
            structured_request,
        )
        allowed_response = self.allowed_response_selector.select(
            normalized,
            structured_request,
            zone_decision,
        )
        nemo_orchestration = coerce_nemo_orchestration_trace(
            self.nemo_guardrails_adapter.orchestrate(
                normalized=normalized,
                prompt_attack=prompt_attack,
                safety=safety,
                structured_request=structured_request,
                zone_decision=zone_decision,
                allowed_response=allowed_response,
            )
        )
        template_validation = self.template_safety_validator.validate(
            allowed_response,
            zone_decision,
            safety,
        )
        response_decision = self.decision_broker.decide(
            allowed_response,
            template_validation,
            zone_decision,
            safety,
            normalized,
        )
        audit_events = self.audit_emitter.emit(
            event,
            utterance,
            prompt_attack,
            safety,
            zone_decision,
            nemo_orchestration,
            response_decision,
            degraded=response_decision.responseClass == "DEGRADED_MODE",
        )
        return HarnessResult(
            bedsideInputEvent=event,
            patientUtterance=utterance,
            normalizedInput=normalized,
            promptAttackAssessment=prompt_attack,
            medicalSafetyAssessment=safety,
            structuredRequest=structured_request,
            zoneDecision=zone_decision,
            allowedResponseSelection=allowed_response,
            templateSafetyValidation=template_validation,
            nemoOrchestration=nemo_orchestration,
            patientResponseDecision=response_decision,
            auditEvents=audit_events,
        )

    def _build_utterance(self, event: BedsideInputEvent, language: str, source_channel: str) -> PatientUtterance:
        return PatientUtterance(
            utteranceId=str(uuid4()),
            inputEventId=event.eventId,
            correlationId=event.correlationId,
            occurredAt=event.occurredAt,
            originalText=(event.rawText or "").strip() or "Patient requested staff assistance.",
            language=language,
            sourceChannel=source_channel,
            transcriptConfidence=1.0 if source_channel == "typed" else 0.93,
            metadata={"serviceId": self.config.serviceId},
        )
