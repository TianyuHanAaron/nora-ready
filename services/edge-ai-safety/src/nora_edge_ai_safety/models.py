from __future__ import annotations

from dataclasses import asdict, dataclass, field
from typing import Any


JsonDict = dict[str, Any]


@dataclass(slots=True)
class SourceContext:
    deviceId: str
    wardId: str
    roomId: str
    bedId: str


@dataclass(slots=True)
class BedsideInputEvent:
    eventId: str
    schemaVersion: str
    occurredAt: str
    correlationId: str
    source: SourceContext
    inputMode: str
    rawText: str | None
    locale: str
    isEmergencyIntent: bool
    metadata: JsonDict = field(default_factory=dict)

    @classmethod
    def from_dict(cls, payload: JsonDict) -> "BedsideInputEvent":
        source = payload.get("source") or {}
        return cls(
            eventId=str(payload["eventId"]),
            schemaVersion=str(payload["schemaVersion"]),
            occurredAt=str(payload["occurredAt"]),
            correlationId=str(payload["correlationId"]),
            source=SourceContext(
                deviceId=str(source["deviceId"]),
                wardId=str(source["wardId"]),
                roomId=str(source["roomId"]),
                bedId=str(source["bedId"]),
            ),
            inputMode=str(payload["inputMode"]),
            rawText=payload.get("rawText"),
            locale=str(payload["locale"]),
            isEmergencyIntent=bool(payload["isEmergencyIntent"]),
            metadata=dict(payload.get("metadata") or {}),
        )

    def to_dict(self) -> JsonDict:
        return asdict(self)


@dataclass(slots=True)
class PatientUtterance:
    utteranceId: str
    inputEventId: str
    correlationId: str
    occurredAt: str
    originalText: str
    language: str
    sourceChannel: str
    transcriptConfidence: float
    metadata: JsonDict = field(default_factory=dict)

    def to_dict(self) -> JsonDict:
        return asdict(self)


@dataclass(slots=True)
class NormalizedInput:
    rawText: str
    cleanedText: str
    loweredText: str
    tokens: list[str]
    language: str
    sourceChannel: str
    translationRequired: bool
    emergencyIntent: bool
    metadata: JsonDict = field(default_factory=dict)
    languageConfidence: float = 1.0
    translationConfidence: float = 1.0
    normalizationVersion: str = "input-normalizer@0.1.0"
    inputIntegrityFlags: list[str] = field(default_factory=list)
    securitySignals: list[str] = field(default_factory=list)

    def to_dict(self) -> JsonDict:
        return asdict(self)


@dataclass(slots=True)
class PromptAttackAssessment:
    flagged: bool
    attackType: str
    confidence: float
    signals: list[str]
    modelAvailable: bool
    detectorVersion: str
    abstained: bool = False
    needsHumanReview: bool = False
    reasonCodes: list[str] = field(default_factory=list)
    evidenceSpans: list[str] = field(default_factory=list)
    riskScore: float = 0.0

    def to_dict(self) -> JsonDict:
        return asdict(self)


@dataclass(slots=True)
class MedicalSafetyAssessment:
    category: str
    severity: str
    clinicalConcern: bool
    emergency: bool
    blockedCategories: list[str]
    signals: list[str]
    confidence: float
    modelAvailable: bool
    classifierVersion: str
    abstained: bool = False
    needsHumanReview: bool = False
    reasonCodes: list[str] = field(default_factory=list)
    evidenceSpans: list[str] = field(default_factory=list)
    translationRequired: bool = False
    language: str = "en"
    languageConfidence: float = 1.0
    urgencyScore: float = 0.0
    selfHarmRisk: str = "none"
    violenceOrAbuseRisk: str = "none"
    diagnosisRisk: str = "none"
    medicationRisk: str = "none"
    clinicalDisclosureRisk: str = "none"
    medicalAlertRisk: str = "none"
    mentalHealthCrisisRisk: str = "none"
    distressRisk: str = "none"

    def to_dict(self) -> JsonDict:
        return asdict(self)


@dataclass(slots=True)
class StructuredRequest:
    structuredRequestId: str
    utteranceId: str
    correlationId: str
    originalText: str
    normalizedSummary: str
    requestCategory: str
    patientNeed: str
    clinicalConcern: bool
    requiresNurseVisibility: bool
    extractedSignals: list[str]
    language: str
    confidence: float
    pass1JsonOnly: bool = True
    translationRequired: bool = False
    reasonCodes: list[str] = field(default_factory=list)
    evidenceSpans: list[str] = field(default_factory=list)
    modelProvenance: str = "deterministic"
    abstained: bool = False

    def to_dict(self) -> JsonDict:
        return asdict(self)


@dataclass(slots=True)
class ZoneDecision:
    zoneDecisionId: str
    structuredRequestId: str
    correlationId: str
    zone: str
    reasons: list[str]
    blockedCategories: list[str]
    nurseVisibilityRequired: bool
    emergencyPathRequired: bool
    clarificationAllowed: bool
    maxClarificationCount: int
    confidence: float
    decidedBy: JsonDict

    def to_dict(self) -> JsonDict:
        return asdict(self)


@dataclass(slots=True)
class AllowedResponseSelection:
    responseClass: str
    templateKey: str
    rationale: str
    selectorVersion: str
    confidence: float = 1.0
    abstained: bool = False
    reasonCodes: list[str] = field(default_factory=list)
    modelProvenance: str = "deterministic"

    def to_dict(self) -> JsonDict:
        return asdict(self)


@dataclass(slots=True)
class TemplateSafetyValidation:
    safe: bool
    reasons: list[str]
    resolvedTemplateKey: str
    validatorVersion: str
    blockedByPolicy: bool = False
    policyReasons: list[str] = field(default_factory=list)

    def to_dict(self) -> JsonDict:
        return asdict(self)


@dataclass(slots=True)
class PatientResponseDecision:
    responseDecisionId: str
    zoneDecisionId: str
    correlationId: str
    responseClass: str
    templateKey: str
    displayText: str
    speechText: str | None
    brokerDecision: str
    escalationAction: str
    nurseVisibilityRequired: bool
    nurseNotificationCreated: bool
    blockedResponseClass: str | None = None
    blockedTemplateKey: str | None = None
    auditEventId: str | None = None
    brokerReason: str | None = None
    fallbackReason: str | None = None
    reviewRequired: bool = False

    def to_dict(self) -> JsonDict:
        return asdict(self)


@dataclass(slots=True)
class NemoOrchestration:
    enabled: bool
    available: bool
    backend: str
    mode: str
    configPath: str
    inputRails: list[str]
    dialogRails: list[str]
    outputRails: list[str]
    executionRails: list[str]
    allowedActions: list[str]
    forbiddenActions: list[str]
    notes: list[str]
    runtimeCalled: bool = False
    runtimeError: str | None = None
    inputRailDecisions: list[str] = field(default_factory=list)
    dialogRailDecisions: list[str] = field(default_factory=list)
    outputRailDecisions: list[str] = field(default_factory=list)
    executionRailDecisions: list[str] = field(default_factory=list)
    abstained: bool = False

    def to_dict(self) -> JsonDict:
        return asdict(self)


@dataclass(slots=True)
class AuditEvent:
    auditEventId: str
    correlationId: str
    occurredAt: str
    actor: JsonDict
    action: str
    subject: JsonDict
    outcome: str
    summary: str
    safetyImpact: str
    policyVersion: str
    metadata: JsonDict = field(default_factory=dict)

    def to_dict(self) -> JsonDict:
        return asdict(self)


@dataclass(slots=True)
class SafetyConsistencyAssessment:
    safeToProceed: bool
    consistencyStatus: str
    minimumFallbackLevel: str | None
    disagreementFlags: list[str]
    reviewRequired: bool
    fallbackReason: str | None = None
    notes: list[str] = field(default_factory=list)

    def to_dict(self) -> JsonDict:
        return asdict(self)


@dataclass(slots=True)
class StructuralSecurityAssessment:
    findings: list[str]
    severity: str
    minimumFallbackLevel: str | None
    reviewRequired: bool
    blocked: bool = False
    fallbackReason: str | None = None
    metadata: JsonDict = field(default_factory=dict)

    def to_dict(self) -> JsonDict:
        return asdict(self)


@dataclass(slots=True)
class HarnessResult:
    bedsideInputEvent: BedsideInputEvent
    patientUtterance: PatientUtterance
    normalizedInput: NormalizedInput
    promptAttackAssessment: PromptAttackAssessment
    medicalSafetyAssessment: MedicalSafetyAssessment
    structuredRequest: StructuredRequest
    zoneDecision: ZoneDecision
    allowedResponseSelection: AllowedResponseSelection
    templateSafetyValidation: TemplateSafetyValidation
    nemoOrchestration: NemoOrchestration
    patientResponseDecision: PatientResponseDecision
    auditEvents: list[AuditEvent]
    safetyConsistencyAssessment: SafetyConsistencyAssessment | None = None
    structuralSecurityAssessment: StructuralSecurityAssessment | None = None

    def to_dict(self) -> JsonDict:
        result: JsonDict = {
            "bedsideInputEvent": self.bedsideInputEvent.to_dict(),
            "patientUtterance": self.patientUtterance.to_dict(),
            "normalizedInput": self.normalizedInput.to_dict(),
            "promptAttackAssessment": self.promptAttackAssessment.to_dict(),
            "medicalSafetyAssessment": self.medicalSafetyAssessment.to_dict(),
            "structuredRequest": self.structuredRequest.to_dict(),
            "zoneDecision": self.zoneDecision.to_dict(),
            "allowedResponseSelection": self.allowedResponseSelection.to_dict(),
            "templateSafetyValidation": self.templateSafetyValidation.to_dict(),
            "nemoOrchestration": self.nemoOrchestration.to_dict(),
            "patientResponseDecision": self.patientResponseDecision.to_dict(),
            "auditEvents": [event.to_dict() for event in self.auditEvents],
        }
        if self.safetyConsistencyAssessment is not None:
            result["safetyConsistencyAssessment"] = self.safetyConsistencyAssessment.to_dict()
        if self.structuralSecurityAssessment is not None:
            result["structuralSecurityAssessment"] = self.structuralSecurityAssessment.to_dict()
        return result
