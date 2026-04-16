from __future__ import annotations

from abc import ABC, abstractmethod

from .models import (
    AuditEvent,
    BedsideInputEvent,
    HarnessResult,
    MedicalSafetyAssessment,
    NemoOrchestration,
    NormalizedInput,
    OutputSafetyAssessment,
    PatientResponseDecision,
    PatientUtterance,
    PromptAttackAssessment,
    ResponseCandidate,
    StructuredRequest,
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


class CandidateResponseGenerator(ABC):
    @abstractmethod
    def generate(
        self,
        normalized: NormalizedInput,
        structured_request: StructuredRequest,
        zone_decision: ZoneDecision,
    ) -> ResponseCandidate: ...


class OutputSafetyScorer(ABC):
    @abstractmethod
    def score(
        self,
        candidate: ResponseCandidate,
        zone_decision: ZoneDecision,
        safety: MedicalSafetyAssessment,
    ) -> OutputSafetyAssessment: ...


class DecisionBroker(ABC):
    @abstractmethod
    def decide(
        self,
        candidate: ResponseCandidate,
        output_safety: OutputSafetyAssessment,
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
        candidate: ResponseCandidate,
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
    ) -> list[AuditEvent]: ...


class SafetyHarnessProtocol(ABC):
    @abstractmethod
    def assess(self, payload: dict) -> HarnessResult: ...
