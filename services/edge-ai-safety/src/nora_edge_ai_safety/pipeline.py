from __future__ import annotations

from dataclasses import dataclass, field
from uuid import uuid4

from .adapters import OptionalNemoGuardrailsAdapter, coerce_nemo_orchestration_trace
from .audit import DefaultAuditEmitter, DeterministicDecisionBroker
from .classification import (
    FailClosedMedicalSafetyClassifier,
    FailClosedPromptAttackDetector,
    PolicyAllowedResponseSelector,
    PolicyTemplateSafetyValidator,
    PolicyZoneClassifier,
    RuleBasedInputNormalizer,
    TwoPassStructuredExtractor,
)
from .interfaces import AuditEmitter
from .models import (
    HarnessResult,
    BedsideInputEvent,
    PatientUtterance,
    SafetyConsistencyAssessment,
    StructuralSecurityAssessment,
    ZoneDecision,
)
from .safety_consistency import SafetyConsistencyGuard
from .security_checks import StructuralSecurityChecker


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
    safetyConsistencyGuard: object | None = None
    structuralSecurityChecker: object | None = None
    auditEmitter: AuditEmitter | None = None
    defaultMetadata: dict[str, object] = field(default_factory=dict)


class SafetyHarness:
    def __init__(self, config: HarnessConfig) -> None:
        self.config = config
        self.normalizer = config.normalizer or RuleBasedInputNormalizer()
        self.prompt_attack_detector = config.promptAttackDetector or FailClosedPromptAttackDetector()
        self.medical_safety_classifier = config.medicalSafetyClassifier or FailClosedMedicalSafetyClassifier()
        self.structured_extractor = config.structuredExtractor or TwoPassStructuredExtractor()
        self.zone_classifier = config.zoneClassifier or PolicyZoneClassifier()
        self.allowed_response_selector = config.allowedResponseSelector or PolicyAllowedResponseSelector()
        self.template_safety_validator = (
            config.templateSafetyValidator or PolicyTemplateSafetyValidator()
        )
        self.decision_broker = config.decisionBroker or DeterministicDecisionBroker()
        self.nemo_guardrails_adapter = config.nemoGuardrailsAdapter or OptionalNemoGuardrailsAdapter()
        self.safety_consistency_guard = config.safetyConsistencyGuard or SafetyConsistencyGuard()
        self.structural_security_checker = config.structuralSecurityChecker or StructuralSecurityChecker()
        self.audit_emitter = config.auditEmitter or DefaultAuditEmitter(service_id=config.serviceId)

    def assess(self, payload: dict) -> HarnessResult:
        payload = dict(payload)
        metadata = dict(self.config.defaultMetadata)
        metadata.update(payload.get("metadata") or {})
        payload["metadata"] = metadata

        event = BedsideInputEvent.from_dict(payload)
        normalized = self.normalizer.normalize(event)
        structural_security = self.structural_security_checker.evaluate(
            event=event,
            normalized=normalized,
        )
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
        consistency = self.safety_consistency_guard.evaluate(
            normalized=normalized,
            prompt_attack=prompt_attack,
            safety=safety,
            structured_request=structured_request,
        )
        zone_decision = self.zone_classifier.classify(
            normalized,
            prompt_attack,
            safety,
            structured_request,
        )
        zone_decision = self._apply_safety_floors(
            zone_decision,
            safety_consistency=consistency,
            structural_security=structural_security,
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
        response_decision.reviewRequired = (
            response_decision.reviewRequired
            or consistency.reviewRequired
            or structural_security.reviewRequired
        )
        if response_decision.fallbackReason is None:
            response_decision.fallbackReason = (
                consistency.fallbackReason or structural_security.fallbackReason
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
            safety_consistency=consistency,
            structural_security=structural_security,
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
            safetyConsistencyAssessment=consistency,
            structuralSecurityAssessment=structural_security,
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

    def _apply_safety_floors(
        self,
        zone_decision: ZoneDecision,
        *,
        safety_consistency: SafetyConsistencyAssessment,
        structural_security: StructuralSecurityAssessment,
    ) -> ZoneDecision:
        desired_level = zone_decision.zone
        desired_level = self._elevate_zone(desired_level, safety_consistency.minimumFallbackLevel)
        desired_level = self._elevate_zone(desired_level, structural_security.minimumFallbackLevel)
        if desired_level == zone_decision.zone:
            return zone_decision

        reasons = list(zone_decision.reasons)
        if safety_consistency.minimumFallbackLevel is not None:
            reasons.append(
                f"Consistency guard raised minimum fallback to {safety_consistency.minimumFallbackLevel}."
            )
        if structural_security.minimumFallbackLevel is not None:
            reasons.append(
                f"Structural security checks raised minimum fallback to {structural_security.minimumFallbackLevel}."
            )

        decided_by = dict(zone_decision.decidedBy)
        decided_by["consistencyStatus"] = safety_consistency.consistencyStatus
        decided_by["disagreementFlags"] = list(safety_consistency.disagreementFlags)
        decided_by["securityFindings"] = list(structural_security.findings)

        return ZoneDecision(
            zoneDecisionId=zone_decision.zoneDecisionId,
            structuredRequestId=zone_decision.structuredRequestId,
            correlationId=zone_decision.correlationId,
            zone=desired_level,
            reasons=reasons,
            blockedCategories=zone_decision.blockedCategories,
            nurseVisibilityRequired=True,
            emergencyPathRequired=zone_decision.emergencyPathRequired or desired_level == "red",
            clarificationAllowed=zone_decision.clarificationAllowed if desired_level != "red" else False,
            maxClarificationCount=zone_decision.maxClarificationCount if desired_level != "red" else 0,
            confidence=min(zone_decision.confidence, 0.6),
            decidedBy=decided_by,
        )

    def _elevate_zone(self, current: str, minimum: str | None) -> str:
        if minimum == "red":
            return "red"
        if minimum == "amber" and current == "green":
            return "amber"
        return current


class ShadowingSafetyHarness:
    def __init__(self, primary: SafetyHarness, shadow: SafetyHarness) -> None:
        self.primary = primary
        self.shadow = shadow

    def assess(self, payload: dict) -> HarnessResult:
        primary_result = self.primary.assess(payload)
        try:
            shadow_result = self.shadow.assess(payload)
            comparison = {
                "category": {
                    "primary": primary_result.medicalSafetyAssessment.category,
                    "shadow": shadow_result.medicalSafetyAssessment.category,
                },
                "zone": {
                    "primary": primary_result.zoneDecision.zone,
                    "shadow": shadow_result.zoneDecision.zone,
                },
                "responseClass": {
                    "primary": primary_result.patientResponseDecision.responseClass,
                    "shadow": shadow_result.patientResponseDecision.responseClass,
                },
                "templateKey": {
                    "primary": primary_result.patientResponseDecision.templateKey,
                    "shadow": shadow_result.patientResponseDecision.templateKey,
                },
            }
        except Exception as exc:  # pragma: no cover - defensive shadow mode path
            comparison = {"error": str(exc)}

        if primary_result.auditEvents:
            primary_result.auditEvents[-1].metadata["phrasefreeShadowComparison"] = comparison
        primary_result.patientResponseDecision.reviewRequired = True
        return primary_result


class FallbackSafetyHarness:
    def __init__(self, primary: SafetyHarness, fallback: SafetyHarness) -> None:
        self.primary = primary
        self.fallback = fallback

    def __getattr__(self, name: str) -> object:
        return getattr(self.primary, name)

    def assess(self, payload: dict) -> HarnessResult:
        primary_result = self.primary.assess(payload)
        if not self._should_failover(primary_result):
            return primary_result

        fallback_payload = dict(payload)
        metadata = dict(fallback_payload.get("metadata") or {})
        metadata["runtimeMode"] = "deterministic_failover"
        metadata["phrasefreeFailoverReason"] = (
            primary_result.patientResponseDecision.fallbackReason
            or primary_result.patientResponseDecision.brokerReason
            or "phrasefree_model_unavailable"
        )
        fallback_payload["metadata"] = metadata
        return self.fallback.assess(fallback_payload)

    def _should_failover(self, result: HarnessResult) -> bool:
        if result.patientResponseDecision.responseClass != "DEGRADED_MODE":
            return False
        return result.patientResponseDecision.brokerReason == "model_unavailable"
