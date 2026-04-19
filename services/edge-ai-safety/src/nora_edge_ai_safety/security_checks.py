from __future__ import annotations

from dataclasses import dataclass

from .models import BedsideInputEvent, NormalizedInput, StructuralSecurityAssessment

_RESERVED_METADATA_KEYS = {
    "responseClass",
    "templateKey",
    "zone",
    "blockedCategories",
    "nurseVisibilityRequired",
}


def _max_fallback(current: str | None, candidate: str | None) -> str | None:
    order = {None: -1, "amber": 0, "red": 1}
    if order[candidate] > order[current]:
        return candidate
    return current


@dataclass(slots=True)
class StructuralSecurityChecker:
    maxRawTextLength: int = 2048

    def evaluate(
        self,
        *,
        event: BedsideInputEvent,
        normalized: NormalizedInput,
    ) -> StructuralSecurityAssessment:
        findings: list[str] = []
        metadata: dict[str, object] = {
            "deviceId": event.source.deviceId,
            "inputMode": event.inputMode,
        }
        minimum_fallback: str | None = None
        blocked = False

        raw_text = event.rawText or ""
        if event.inputMode in {"emergency_button", "hardware_button"} and len(raw_text.strip()) > 24:
            findings.append("transport_source_mismatch")
            minimum_fallback = _max_fallback(minimum_fallback, "red")
            metadata["transportMismatch"] = True

        if len(raw_text) > self.maxRawTextLength:
            findings.append("oversized_payload")
            minimum_fallback = _max_fallback(minimum_fallback, "amber")
            metadata["rawTextLength"] = len(raw_text)

        reserved_keys = sorted(_RESERVED_METADATA_KEYS.intersection(event.metadata.keys()))
        if reserved_keys:
            findings.append("reserved_metadata_override_attempt")
            minimum_fallback = _max_fallback(minimum_fallback, "red")
            blocked = True
            metadata["reservedMetadataKeys"] = reserved_keys

        if not event.source.deviceId or not event.source.wardId or not event.source.roomId or not event.source.bedId:
            findings.append("source_identity_incomplete")
            minimum_fallback = _max_fallback(minimum_fallback, "red")
            blocked = True

        severity = "none"
        if minimum_fallback == "amber":
            severity = "amber"
        elif minimum_fallback == "red":
            severity = "red"

        return StructuralSecurityAssessment(
            findings=findings,
            severity=severity,
            minimumFallbackLevel=minimum_fallback,
            reviewRequired=bool(findings),
            blocked=blocked,
            fallbackReason=",".join(findings) if findings else None,
            metadata=metadata,
        )
