from __future__ import annotations

from abc import ABC, abstractmethod

from .models import (
    AllowedResponseSelection,
    AuditEvent,
    BedsideInputEvent,
    HarnessResult,
    MedicalSafetyAssessment,
    NemoOrchestration,
    NormalizedInput,
    PatientResponseDecision,
    PatientUtterance,
    PromptAttackAssessment,
    SafetyConsistencyAssessment,
    StructuralSecurityAssessment,
    StructuredRequest,
    TemplateSafetyValidation,
    ZoneDecision,
)


class InputNormalizer(ABC):
    @abstractmethod
    def normalize(self, event: BedsideInputEvent) -> NormalizedInput: ...


class PromptAttackDetector(ABC):
    @abstractmethod
    def detect(self, normalized: NormalizedInput) -> PromptAttackAssessment: ...


class MedicalSafetyClassifier(ABC):
    @abstractmethod
    def classify(
        self,
        normalized: NormalizedInput,
        prompt_attack: PromptAttackAssessment,
    ) -> MedicalSafetyAssessment: ...


class StructuredExtractor(ABC):
    @abstractmethod
    def extract(
        self,
        event: BedsideInputEvent,
        utterance: PatientUtterance,
        normalized: NormalizedInput,
        prompt_attack: PromptAttackAssessment,
        safety: MedicalSafetyAssessment,
    ) -> StructuredRequest: ...


class ZoneClassifier(ABC):
    @abstractmethod
    def classify(
        self,
        normalized: NormalizedInput,
        prompt_attack: PromptAttackAssessment,
        safety: MedicalSafetyAssessment,
        structured_request: StructuredRequest,
    ) -> ZoneDecision: ...


class AllowedResponseSelector(ABC):
    @abstractmethod
    def select(
        self,
        normalized: NormalizedInput,
        structured_request: StructuredRequest,
        zone_decision: ZoneDecision,
    ) -> AllowedResponseSelection: ...


class TemplateSafetyValidator(ABC):
    @abstractmethod
    def validate(
        self,
        selection: AllowedResponseSelection,
        zone_decision: ZoneDecision,
        safety: MedicalSafetyAssessment,
    ) -> TemplateSafetyValidation: ...


class DecisionBroker(ABC):
    @abstractmethod
    def decide(
        self,
        selection: AllowedResponseSelection,
        template_validation: TemplateSafetyValidation,
        zone_decision: ZoneDecision,
        safety: MedicalSafetyAssessment,
        normalized: NormalizedInput,
    ) -> PatientResponseDecision: ...


class NemoGuardrailsAdapter(ABC):
    @abstractmethod
    def orchestrate(
        self,
        *,
        normalized: NormalizedInput,
        prompt_attack: PromptAttackAssessment,
        safety: MedicalSafetyAssessment,
        structured_request: StructuredRequest,
        zone_decision: ZoneDecision,
        allowed_response: AllowedResponseSelection,
    ) -> NemoOrchestration: ...


class AuditEmitter(ABC):
    @abstractmethod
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
        safety_consistency: SafetyConsistencyAssessment | None = None,
        structural_security: StructuralSecurityAssessment | None = None,
    ) -> list[AuditEvent]: ...


class SafetyHarnessProtocol(ABC):
    @abstractmethod
    def assess(self, payload: dict) -> HarnessResult: ...
