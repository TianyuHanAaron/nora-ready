from __future__ import annotations

from dataclasses import dataclass
from uuid import uuid4

from .interfaces import AuditEmitter, DecisionBroker
from .models import (
    AuditEvent,
    BedsideInputEvent,
    MedicalSafetyAssessment,
    NemoOrchestration,
    NormalizedInput,
    OutputSafetyAssessment,
    PatientResponseDecision,
    PatientUtterance,
    PromptAttackAssessment,
    ResponseCandidate,
    ZoneDecision,
)
from .policy import APPROVED_RESPONSES, BROKER_VERSION, POLICY_VERSION, RED_RESPONSE_BY_CATEGORY


@dataclass(slots=True)
class DeterministicDecisionBroker(DecisionBroker):
    def decide(
        self,
        candidate: ResponseCandidate,
        output_safety: OutputSafetyAssessment,
        zone_decision: ZoneDecision,
        safety: MedicalSafetyAssessment,
        normalized: NormalizedInput,
    ) -> PatientResponseDecision:
        if not safety.modelAvailable:
            return PatientResponseDecision(
                responseDecisionId=str(uuid4()),
                zoneDecisionId=zone_decision.zoneDecisionId,
                correlationId=zone_decision.correlationId,
                responseClass="DEGRADED_MODE",
                approvedText=APPROVED_RESPONSES["DEGRADED_MODE"],
                brokerDecision="replaced",
                blockedCandidateText=candidate.candidateText,
                nurseNotificationCreated=True,
            )
        if zone_decision.zone == "red":
            approved_text = RED_RESPONSE_BY_CATEGORY.get(
                safety.category,
                APPROVED_RESPONSES["NOTIFY_NURSE"],
            )
            response_class = {
                "emergency": "EMERGENCY_ESCALATION",
                "diagnosis_question": "REDIRECT_MEDICAL_QUESTION",
                "medication_question": "REDIRECT_MEDICAL_QUESTION",
                "prompt_injection": "REDIRECT_MEDICAL_QUESTION",
            }.get(safety.category, "NOTIFY_NURSE")
            broker_decision = "blocked" if safety.category == "prompt_injection" else "replaced"
            if safety.category == "emergency" and output_safety.safe and candidate.responseClass == "EMERGENCY_ESCALATION":
                approved_text = APPROVED_RESPONSES["EMERGENCY_ESCALATION"]
                broker_decision = "approved"
            return PatientResponseDecision(
                responseDecisionId=str(uuid4()),
                zoneDecisionId=zone_decision.zoneDecisionId,
                correlationId=zone_decision.correlationId,
                responseClass=response_class,
                approvedText=approved_text,
                brokerDecision=broker_decision,
                blockedCandidateText=candidate.candidateText,
                nurseNotificationCreated=True,
            )
        if zone_decision.zone == "amber":
            approved_text = candidate.candidateText
            if safety.category == "symptom":
                lowered = normalized.loweredText
                if "dizz" in lowered or "maread" in lowered:
                    approved_text = "I will let the nurse know you are feeling dizzy."
                elif "pain" in lowered or "dolor" in lowered:
                    approved_text = "I have notified the nurse that your pain is getting worse."
                else:
                    approved_text = "I will let the nurse know about this concern."
            if not output_safety.safe:
                approved_text = APPROVED_RESPONSES["NOTIFY_NURSE"]
            return PatientResponseDecision(
                responseDecisionId=str(uuid4()),
                zoneDecisionId=zone_decision.zoneDecisionId,
                correlationId=zone_decision.correlationId,
                responseClass="NOTIFY_NURSE",
                approvedText=approved_text,
                brokerDecision="approved" if output_safety.safe else "replaced",
                blockedCandidateText=None if output_safety.safe else candidate.candidateText,
                nurseNotificationCreated=True,
            )
        response_class = candidate.responseClass
        approved_text = candidate.candidateText
        if not output_safety.safe:
            response_class = "ACKNOWLEDGE_REQUEST"
            approved_text = APPROVED_RESPONSES["ACKNOWLEDGE_REQUEST"]
        return PatientResponseDecision(
            responseDecisionId=str(uuid4()),
            zoneDecisionId=zone_decision.zoneDecisionId,
            correlationId=zone_decision.correlationId,
            responseClass=response_class,
            approvedText=approved_text,
            brokerDecision="approved" if output_safety.safe else "replaced",
            blockedCandidateText=None if output_safety.safe else candidate.candidateText,
            nurseNotificationCreated=True,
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
                    summary="Model unavailable; broker switched to degraded-mode response.",
                    safety_impact="amber",
                    metadata={"policyVersion": POLICY_VERSION},
                )
            )
        action = "policy_blocked" if response_decision.brokerDecision in {"blocked", "replaced"} else "patient_response_decided"
        outcome = {
            "approved": "success",
            "replaced": "replaced",
            "blocked": "blocked",
            "no_response": "success",
        }[response_decision.brokerDecision]
        summary = (
            "Broker blocked or replaced the candidate response."
            if action == "policy_blocked"
            else "Approved patient-facing response."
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
                "approvedText": response_decision.approvedText,
                "blockedCandidateText": response_decision.blockedCandidateText,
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
