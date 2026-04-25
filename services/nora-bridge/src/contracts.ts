import { z } from "zod";
import { TASK_PRIORITIES } from "@nora/workflow";

import type { AuditEvent, BridgeCommand, BridgeDeliveryResult, NurseTask } from "./types.js";

export const bridgeCommandSchema = z
  .object({
    bridgeCommandId: z.string().min(1),
    nurseTaskId: z.string().min(1),
    correlationId: z.string().min(1),
    idempotencyKey: z.string().min(1),
    adapterType: z.enum([
      "dashboard",
      "webhook",
      "mock_nurse_call",
    "hl7_fhir_placeholder",
      "manual_export",
    ]),
    commandType: z.enum([
      "queue_nurse_task",
      "update_nurse_task_status",
      "trigger_emergency_escalation",
      "complete_nurse_task",
      "record_device_degraded_mode",
    ]),
    bedsideRequestId: z.string().min(1),
    requestState: z.enum([
      "received",
      "nurse_notified",
      "confirmed",
      "in_progress",
      "staff_on_the_way",
      "completed",
      "escalated",
      "degraded",
    ]),
    zone: z.enum(["green", "amber", "red"]),
    approvedAnnouncement: z
      .object({
        responseClass: z.string().min(1),
        templateKey: z.string().min(1),
        displayText: z.string().min(1),
        speechText: z.string().min(1).optional(),
      })
      .strict()
      .optional(),
    payload: z.record(z.string(), z.unknown()),
    createdAt: z.string().datetime({ offset: true }),
  })
  .strict();

export const nurseTaskSchema = z
  .object({
    nurseTaskId: z.string().min(1),
    structuredRequestId: z.string().min(1),
    zoneDecisionId: z.string().min(1),
    correlationId: z.string().min(1),
    wardId: z.string().min(1),
    roomId: z.string().min(1),
    bedId: z.string().min(1),
    priority: z.enum(TASK_PRIORITIES),
    zone: z.enum(["green", "amber", "red"]),
    status: z.enum([
      "new",
      "acknowledged",
      "in_progress",
      "escalated",
      "completed",
      "cancelled",
    ]),
    requestState: z.enum([
      "received",
      "nurse_notified",
      "confirmed",
      "in_progress",
      "staff_on_the_way",
      "completed",
      "escalated",
      "degraded",
    ]),
    taskTitle: z.string().min(1),
    aiAssistedSummary: z.string().min(1),
    originalPatientWording: z.string().min(1),
    operationalSummary: z.string().min(1).optional(),
    recommendedAction: z.string().min(1),
    safetyReason: z.string().min(1),
    createdAt: z.string().datetime({ offset: true }),
  })
  .strict();

export const bridgeDeliveryResultSchema = z
  .object({
    bridgeDeliveryResultId: z.string().min(1),
    bridgeCommandId: z.string().min(1),
    correlationId: z.string().min(1),
    adapterType: z.enum([
      "dashboard",
      "webhook",
      "mock_nurse_call",
      "hl7_fhir_placeholder",
      "manual_export",
    ]),
    status: z.enum(["queued", "delivered", "retrying", "failed", "dead_letter", "skipped"]),
    attemptCount: z.number().int().min(0),
    lastAttemptAt: z.string().datetime({ offset: true }),
    nextRetryAt: z.string().datetime({ offset: true }).optional(),
    errorCode: z.string().min(1).optional(),
    errorMessage: z.string().min(1).optional(),
  })
  .strict();

export const auditEventSchema = z
  .object({
    auditEventId: z.string().min(1),
    correlationId: z.string().min(1),
    occurredAt: z.string().datetime({ offset: true }),
    actor: z
      .object({
        type: z.enum(["patient", "device", "service", "staff", "admin", "system"]),
        id: z.string().min(1),
      })
      .strict(),
    action: z.enum([
      "input_captured",
      "safety_classified",
      "zone_decided",
      "patient_response_decided",
      "nurse_task_created",
      "bridge_delivery_attempted",
      "bridge_delivery_result",
      "staff_action",
      "device_health_changed",
      "policy_blocked",
      "error",
      "degraded_mode",
      "offline_replay",
    ]),
    subject: z
      .object({
        type: z.string().min(1),
        id: z.string().min(1),
      })
      .strict(),
    outcome: z.enum(["success", "failure", "blocked", "replaced", "retrying", "degraded"]),
    summary: z.string().min(1),
    safetyImpact: z.enum(["none", "green", "amber", "red", "security"]),
    policyVersion: z.string().min(1).optional(),
    metadata: z.record(z.string(), z.unknown()).optional(),
  })
  .strict();

export function validateBridgeCommand(value: unknown): BridgeCommand {
  return bridgeCommandSchema.parse(value) as BridgeCommand;
}

export function validateNurseTask(value: unknown): NurseTask {
  return nurseTaskSchema.parse(value) as NurseTask;
}

export function validateBridgeDeliveryResult(value: unknown): BridgeDeliveryResult {
  return bridgeDeliveryResultSchema.parse(value) as BridgeDeliveryResult;
}

export function validateAuditEvent(value: unknown): AuditEvent {
  return auditEventSchema.parse(value) as AuditEvent;
}
