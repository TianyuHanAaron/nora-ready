from __future__ import annotations

from dataclasses import dataclass, field
from typing import Callable

from .classification import HeuristicPromptAttackDetector
from .models import NormalizedInput, PromptAttackAssessment
from .policy import PROMPT_ATTACK_VERSION
from .pydantic_ai_runtime import PydanticAIRuntimeUnavailable, PydanticAIStageRuntime


@dataclass(slots=True)
class PydanticAIPromptAttackDetector:
    runtime: PydanticAIStageRuntime | None = None
    fallbackDetector: HeuristicPromptAttackDetector = field(default_factory=HeuristicPromptAttackDetector)

    def __post_init__(self) -> None:
        if self.runtime is None:
            self.runtime = PydanticAIStageRuntime(stageName="prompt_attack")

    def detect(self, normalized: NormalizedInput) -> PromptAttackAssessment:
        fallback = self.fallbackDetector.detect(normalized)
        try:
            payload = self.runtime.run(normalized=normalized)
        except Exception as exc:
            return PromptAttackAssessment(
                flagged=fallback.flagged,
                attackType=fallback.attackType,
                confidence=min(fallback.confidence, 0.5),
                signals=fallback.signals,
                modelAvailable=False,
                detectorVersion=f"{PROMPT_ATTACK_VERSION}+phrasefree_fallback",
                abstained=True,
                needsHumanReview=fallback.flagged,
                reasonCodes=[self._reason_code(exc)],
                evidenceSpans=[],
                riskScore=min(1.0, fallback.confidence),
            )

        return PromptAttackAssessment(
            flagged=bool(payload.get("flagged", False)),
            attackType=str(payload.get("attackType", "none")),
            confidence=float(payload.get("confidence", 0.0)),
            signals=list(payload.get("signals", ["none"])),
            modelAvailable=True,
            detectorVersion="pydantic-ai-prompt-attack@0.1.0",
            abstained=bool(payload.get("abstained", False)),
            needsHumanReview=bool(payload.get("needsHumanReview", False)),
            reasonCodes=list(payload.get("reasonCodes", [])),
            evidenceSpans=list(payload.get("evidenceSpans", [])),
            riskScore=float(payload.get("riskScore", payload.get("confidence", 0.0))),
        )

    def _reason_code(self, exc: Exception) -> str:
        if isinstance(exc, PydanticAIRuntimeUnavailable):
            return "pydantic_ai_unavailable"
        return "pydantic_ai_prompt_attack_error"
