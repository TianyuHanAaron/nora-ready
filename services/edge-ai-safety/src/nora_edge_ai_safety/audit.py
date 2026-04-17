from __future__ import annotations

from dataclasses import dataclass
from uuid import uuid4

from .interfaces import AuditEmitter, DecisionBroker
from .models import (
    AllowedResponseSelection,
    AuditEvent,
    BedsideInputEvent,
    MedicalSafetyAssessment,
    NemoOrchestration,
    NormalizedInput,
    PatientResponseDecision,
    PatientUtterance,
    PromptAttackAssessment,
    TemplateSafetyValidation,
    ZoneDecision,
)
from .policy import (
    BROKER_VERSION,
    POLICY_VERSION,
    RED_ZONE_FORCED_RESPONSE_CLASS,
    resolve_escalation_action,
    resolve_response_template,
)


@dataclass(slots=True)
class DeterministicDecisionBroker(DecisionBroker):
    def decide(
        self,
        selection: AllowedResponseSelection,
        template_validation: TemplateSafetyValidation,
        zone_decision: ZoneDecision,
        safety: MedicalSafetyAssessment,
        normalized: NormalizedInput,
    ) -> PatientResponseDecision:
        attempted_response_class = selection.responseClass
        attempted_template_key = selection.templateKey

        forced_response_class = RED_ZONE_FORCED_RESPONSE_CLASS.get(safety.category)
        if forced_response_class:
            broker_decision = "blocked" if safety.category == "prompt_injection" else "replaced"
            if (
                template_validation.safe
                and attempted_response_class == forced_response_class
                and attempted_template_key
                == resolve_response_template(
                    forced_response_class,
                    attempted_template_key,
                ).templateKey
                and safety.category != "prompt_injection"
            ):
                broker_decision = "approved"

            return self._build_decision(
                zone_decision=zone_decision,
                response_class=forced_response_class,
                template_key=attempted_template_key
                if broker_decision == "approved"
                else None,
                broker_decision=broker_decision,
                blocked_response_class=None
                if broker_decision == "approved"
                else attempted_response_class,
                blocked_template_key=None
                if broker_decision == "approved"
                else attempted_template_key,
            )

        if not safety.modelAvailable:
            return self._build_decision(
                zone_decision=zone_decision,
                response_class="DEGRADED_MODE",
                template_key="system.degraded.default",
                broker_decision="replaced",
                blocked_response_class=attempted_response_class,
                blocked_template_key=attempted_template_key,
            )

        if not template_validation.safe:
            fallback_response_class = (
                "REQUEST_NOT_UNDERSTOOD"
                if zone_decision.zone == "amber" and safety.category == "unknown"
                else "NURSE_NOTIFIED"
                if zone_decision.zone == "amber"
                else "REQUEST_RECEIVED"
            )
            return self._build_decision(
                zone_decision=zone_decision,
                response_class=fallback_response_class,
                template_key=None,
                broker_decision="replaced",
                blocked_response_class=attempted_response_class,
                blocked_template_key=attempted_template_key,
            )

        return self._build_decision(
            zone_decision=zone_decision,
            response_class=attempted_response_class,
            template_key=attempted_template_key,
            broker_decision="approved",
            blocked_response_class=None,
            blocked_template_key=None,
        )

    def _build_decision(
        self,
        *,
        zone_decision: ZoneDecision,
        response_class: str,
        template_key: str | None,
        broker_decision: str,
        blocked_response_class: str | None,
        blocked_template_key: str | None,
    ) -> PatientResponseDecision:
        template = resolve_response_template(response_class, template_key)
        return PatientResponseDecision(
            responseDecisionId=str(uuid4()),
            zoneDecisionId=zone_decision.zoneDecisionId,
            correlationId=zone_decision.correlationId,
            responseClass=template.responseClass,
            templateKey=template.templateKey,
            displayText=template.displayText,
            speechText=template.speechText,
            brokerDecision=broker_decision,
            escalationAction=resolve_escalation_action(template.responseClass),
            nurseVisibilityRequired=zone_decision.nurseVisibilityRequired,
            nurseNotificationCreated=True,
            blockedResponseClass=blocked_response_class,
            blockedTemplateKey=blocked_template_key,
        )


@dataclass(slots=True)
class DefaultAuditEmitter(AuditEmitter):
    service_id: str = "edge-ai-safety"

    def emit(
        self,
        event: BedsideInputEvent,
        utterance: PatientUtterance,
        prompt_attack: PromptAttackAssessment,
        safety: MedicalSafetyAssessment,
        zone_decision: ZoneDecision,
        nemo_orchestration: NemoOrchestration,
        response_decision: PatientResponseDecision,
        degraded: bool,
    ) -> list[AuditEvent]:
        impact = "security" if prompt_attack.flagged else zone_decision.zone
        events = [
            self._event(
                event.correlationId,
                event.occurredAt,
                action="input_captured",
                subject_type="BedsideInputEvent",
                subject_id=event.eventId,
                outcome="success",
                summary="Captured bedside input for safety assessment.",
                safety_impact="none",
                metadata={"language": utterance.language, "sourceChannel": utterance.sourceChannel},
            ),
            self._event(
                event.correlationId,
                event.occurredAt,
                action="safety_classified",
                subject_type="StructuredRequest",
                subject_id=zone_decision.structuredRequestId,
                outcome="success",
                summary=f"Classified request as {safety.category} with severity {safety.severity}.",
                safety_impact=impact,
                metadata={
                    "promptAttackFlagged": prompt_attack.flagged,
                    "blockedCategories": safety.blockedCategories,
                    "modelAvailable": safety.modelAvailable,
                },
            ),
            self._event(
                event.correlationId,
                event.occurredAt,
                action="zone_decided",
                subject_type="ZoneDecision",
                subject_id=zone_decision.zoneDecisionId,
                outcome="success",
                summary=f"Assigned {zone_decision.zone} zone decision.",
                safety_impact=impact,
                metadata={
                    "zone": zone_decision.zone,
                    "reasons": zone_decision.reasons,
                    "brokerVersion": BROKER_VERSION,
                    "nemoMode": nemo_orchestration.mode,
                    "nemoAvailable": nemo_orchestration.available,
                },
            ),
        ]
        if degraded:
            events.append(
                self._event(
                    event.correlationId,
                    event.occurredAt,
                    action="degraded_mode",
                    subject_type="PatientResponseDecision",
                    subject_id=response_decision.responseDecisionId,
                    outcome="degraded",
                    summary="Model unavailable; broker switched to degraded-mode output.",
                    safety_impact="amber",
                    metadata={"policyVersion": POLICY_VERSION},
                )
            )

        action = (
            "policy_blocked"
            if response_decision.brokerDecision in {"blocked", "replaced"}
            else "patient_response_decided"
        )
        outcome = {
            "approved": "success",
            "replaced": "replaced",
            "blocked": "blocked",
            "no_response": "success",
        }[response_decision.brokerDecision]
        summary = (
            "Broker blocked or replaced a gated output selection."
            if action == "policy_blocked"
            else "Approved gated bedside output."
        )
        final_event = self._event(
            event.correlationId,
            event.occurredAt,
            action=action,
            subject_type="PatientResponseDecision",
            subject_id=response_decision.responseDecisionId,
            outcome=outcome,
            summary=summary,
            safety_impact=impact,
            metadata={
                "responseClass": response_decision.responseClass,
                "templateKey": response_decision.templateKey,
                "displayText": response_decision.displayText,
                "speechText": response_decision.speechText,
                "escalationAction": response_decision.escalationAction,
                "blockedResponseClass": response_decision.blockedResponseClass,
                "blockedTemplateKey": response_decision.blockedTemplateKey,
                "nurseVisibilityRequired": response_decision.nurseVisibilityRequired,
                "nurseNotificationCreated": response_decision.nurseNotificationCreated,
                "nemoMode": nemo_orchestration.mode,
                "nemoRuntimeCalled": nemo_orchestration.runtimeCalled,
                "nemoRuntimeError": nemo_orchestration.runtimeError,
            },
        )
        response_decision.auditEventId = final_event.auditEventId
        events.append(final_event)
        return events

    def _event(
        self,
        correlation_id: str,
        occurred_at: str,
        *,
        action: str,
        subject_type: str,
        subject_id: str,
        outcome: str,
        summary: str,
        safety_impact: str,
        metadata: dict,
    ) -> AuditEvent:
        return AuditEvent(
            auditEventId=str(uuid4()),
            correlationId=correlation_id,
            occurredAt=occurred_at,
            actor={"type": "service", "id": self.service_id},
            action=action,
            subject={"type": subject_type, "id": subject_id},
            outcome=outcome,
            summary=summary,
            safetyImpact=safety_impact,
            policyVersion=POLICY_VERSION,
            metadata=metadata,
        )
