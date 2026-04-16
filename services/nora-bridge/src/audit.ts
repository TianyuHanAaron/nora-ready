import type { AuditEvent, BridgeCommand, BridgeDeliveryResult, NurseTask } from "./types.js";

let auditCounter = 0;
let resultCounter = 0;

function nextAuditId() {
  auditCounter += 1;
  return `audit_bridge_${String(auditCounter).padStart(6, "0")}`;
}

function nextResultId() {
  resultCounter += 1;
  return `delivery_${String(resultCounter).padStart(6, "0")}`;
}

function safetyImpactForZone(zone: NurseTask["zone"]): AuditEvent["safetyImpact"] {
  return zone;
}

export function createAttemptAuditEvent(command: BridgeCommand, nurseTask: NurseTask, attempt: number): AuditEvent {
  return {
    auditEventId: nextAuditId(),
    correlationId: command.correlationId,
    occurredAt: new Date().toISOString(),
    actor: {
      type: "service",
      id: "nora-bridge",
    },
    action: "bridge_delivery_attempted",
    subject: {
      type: "BridgeCommand",
      id: command.bridgeCommandId,
    },
    outcome: "success",
    summary: `Attempt ${attempt} to deliver ${command.commandType} via ${command.adapterType}.`,
    safetyImpact: safetyImpactForZone(nurseTask.zone),
    metadata: {
      attempt,
      adapterType: command.adapterType,
      nurseTaskId: nurseTask.nurseTaskId,
      zone: nurseTask.zone,
    },
  };
}

export function createResultAuditEvent(
  command: BridgeCommand,
  nurseTask: NurseTask,
  result: BridgeDeliveryResult,
): AuditEvent {
  const outcome: AuditEvent["outcome"] =
    result.status === "delivered" || result.status === "skipped"
      ? "success"
      : result.status === "retrying"
        ? "retrying"
        : result.status === "dead_letter"
          ? "degraded"
          : "failure";

  return {
    auditEventId: nextAuditId(),
    correlationId: command.correlationId,
    occurredAt: new Date().toISOString(),
    actor: {
      type: "service",
      id: "nora-bridge",
    },
    action: "bridge_delivery_result",
    subject: {
      type: "BridgeDeliveryResult",
      id: result.bridgeDeliveryResultId,
    },
    outcome,
    summary: `Bridge delivery ${result.status} for ${command.adapterType}.`,
    safetyImpact: safetyImpactForZone(nurseTask.zone),
    metadata: {
      adapterType: result.adapterType,
      attemptCount: result.attemptCount,
      bridgeCommandId: command.bridgeCommandId,
      errorCode: result.errorCode,
      errorMessage: result.errorMessage,
    },
  };
}

export function buildDeliveryResult(input: Omit<BridgeDeliveryResult, "bridgeDeliveryResultId">): BridgeDeliveryResult {
  return {
    bridgeDeliveryResultId: nextResultId(),
    ...input,
  };
}
