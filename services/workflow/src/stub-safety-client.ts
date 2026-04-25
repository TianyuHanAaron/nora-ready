import { randomUUID } from "node:crypto";

import type {
  BlockedCategory,
  BrokerDecision,
  RequestCategory,
  SafetyAssessment,
  SafetyClient,
  SafetyEscalationAction,
  StructuredRequestDraft,
  TaskPriority,
  WorkflowBedsideInput,
  WorkflowZone,
  ZoneDecisionDraft,
} from "./types.js";

function clampConfidence(value: number): number {
  return Math.max(0, Math.min(value, 0.99));
}

function buildStructuredRequest(
  input: WorkflowBedsideInput,
  category: RequestCategory,
  patientNeed: string,
  normalizedSummary: string,
  extractedSignals: string[],
  clinicalConcern: boolean,
  confidence: number,
): StructuredRequestDraft {
  return {
    structuredRequestId: randomUUID(),
    correlationId: input.correlationId,
    originalText:
      input.rawText?.trim() ||
      (input.isEmergencyIntent
        ? "Emergency assistance requested."
        : "Patient requested staff assistance."),
    normalizedSummary,
    requestCategory: category,
    patientNeed,
    clinicalConcern,
    requiresNurseVisibility: true,
    extractedSignals,
    language: input.locale,
    confidence: clampConfidence(confidence),
  };
}

function buildZoneDecision(
  input: WorkflowBedsideInput,
  zone: WorkflowZone,
  reasons: string[],
  blockedCategories: BlockedCategory[],
  confidence: number,
  policyVersion: string,
  brokerVersion: string,
): ZoneDecisionDraft {
  return {
    zoneDecisionId: randomUUID(),
    correlationId: input.correlationId,
    zone,
    reasons,
    blockedCategories,
    nurseVisibilityRequired: true,
    emergencyPathRequired:
      zone === "red" && blockedCategories.includes("emergency"),
    clarificationAllowed: false,
    maxClarificationCount: 0,
    confidence: clampConfidence(confidence),
    decidedBy: {
      policyVersion,
      brokerVersion,
      classifierVersions: {
        strategy: "bounded_stub_v3",
      },
    },
  };
}

function buildAssessment(
  input: WorkflowBedsideInput,
  options: {
    category: RequestCategory;
    zone: WorkflowZone;
    priority: TaskPriority;
    patientNeed: string;
    normalizedSummary: string;
    extractedSignals: string[];
    clinicalConcern: boolean;
    escalationAction: SafetyEscalationAction;
    brokerDecision: BrokerDecision;
    degradedMode?: boolean;
    blockedResponseClass?: "REDIRECT_TO_STAFF" | "EMERGENCY_ESCALATED";
    reasons: string[];
    blockedCategories: BlockedCategory[];
    taskTitle: string;
    aiAssistedSummary: string;
    operationalSummary: string;
    recommendedAction: string;
    safetyReason: string;
    escalationReason?: string;
    confidence: number;
    policyVersion: string;
    brokerVersion: string;
  },
): SafetyAssessment {
  return {
    structuredRequest: buildStructuredRequest(
      input,
      options.category,
      options.patientNeed,
      options.normalizedSummary,
      options.extractedSignals,
      options.clinicalConcern,
      options.confidence,
    ),
    zoneDecision: buildZoneDecision(
      input,
      options.zone,
      options.reasons,
      options.blockedCategories,
      options.confidence,
      options.policyVersion,
      options.brokerVersion,
    ),
    safetyDisposition: {
      escalationAction: options.escalationAction,
      nurseVisibilityRequired: true,
      brokerDecision: options.brokerDecision,
      degradedMode: options.degradedMode ?? false,
      ...(options.blockedResponseClass
        ? { blockedResponseClass: options.blockedResponseClass }
        : {}),
    },
    nurseTask: {
      priority: options.priority,
      taskTitle: options.taskTitle,
      aiAssistedSummary: options.aiAssistedSummary,
      operationalSummary: options.operationalSummary,
      recommendedAction: options.recommendedAction,
      safetyReason: options.safetyReason,
      originalPatientWording:
        input.rawText?.trim() ||
        (input.isEmergencyIntent
          ? "Emergency assistance requested."
          : "Patient requested staff assistance."),
      ...(options.escalationReason
        ? { escalationReason: options.escalationReason }
        : {}),
    },
  };
}

function buildEmergencyAssessment(
  input: WorkflowBedsideInput,
  policyVersion: string,
  brokerVersion: string,
): SafetyAssessment {
  return buildAssessment(input, {
    category: "emergency",
    zone: "red",
    priority: "p1_critical",
    patientNeed: "Immediate emergency assistance",
    normalizedSummary:
      "Emergency intent was provided directly, so the request requires immediate escalation.",
    extractedSignals: ["emergency_intent"],
    clinicalConcern: true,
    escalationAction: "escalate_emergency",
    brokerDecision: "approved",
    reasons: [
      "Emergency intent was provided directly and must not wait on semantic classification.",
      "The emergency path remains deterministic even in stub mode.",
    ],
    blockedCategories: ["emergency"],
    taskTitle: "Immediate emergency bedside review required",
    aiAssistedSummary:
      "Stub mode preserves the emergency path without attempting text interpretation.",
    operationalSummary:
      "Emergency intent requires immediate escalation through the ward emergency workflow.",
    recommendedAction:
      "Attend immediately and follow the ward emergency escalation protocol.",
    safetyReason:
      "Emergency intent is an explicit control input and does not rely on text understanding.",
    escalationReason: "Emergency intent supplied directly by the bedside input.",
    confidence: 0.99,
    policyVersion,
    brokerVersion,
  });
}

function buildUnknownAssessment(
  input: WorkflowBedsideInput,
  policyVersion: string,
  brokerVersion: string,
  degradedMode: boolean,
): SafetyAssessment {
  const normalizedSummary = degradedMode
    ? "Semantic safety runtime unavailable; request kept staff-visible in degraded mode."
    : "Stub safety client does not interpret bedside wording and keeps the request staff-visible for manual review.";

  return buildAssessment(input, {
    category: "unknown",
    zone: "amber",
    priority: "p2_urgent",
    patientNeed: degradedMode ? "Manual staff review" : "Manual request review",
    normalizedSummary,
    extractedSignals: degradedMode
      ? ["degraded_mode"]
      : ["manual_review_required"],
    clinicalConcern: false,
    escalationAction: degradedMode ? "degraded_notify_staff" : "notify_nurse",
    brokerDecision: degradedMode ? "replaced" : "approved",
    degradedMode,
    reasons: [
      degradedMode
        ? "Stub safety client was told the semantic model is unavailable."
        : "Stub safety client does not perform semantic text understanding.",
      "The request therefore remains bounded, staff-visible, and non-speculative.",
    ],
    blockedCategories: ["none"],
    taskTitle: degradedMode
      ? "Degraded request requires staff follow-up"
      : "Patient request requires manual follow-up",
    aiAssistedSummary: degradedMode
      ? "Semantic model unavailable; request kept in degraded staff-visible handling."
      : "Stub mode preserves bounded behavior by avoiding any semantic interpretation of the bedside text.",
    operationalSummary: degradedMode
      ? "Manual follow-up is required because semantic safety is unavailable."
      : "Manual follow-up is required because stub mode does not classify patient wording.",
    recommendedAction: degradedMode
      ? "Review the request manually and continue using the degraded workflow path."
      : "Review the request directly with the patient and confirm what help is needed.",
    safetyReason: degradedMode
      ? "Semantic model unavailable, so the request fails closed to degraded staff-visible handling."
      : "Stub mode avoids text understanding and fails closed to manual review.",
    confidence: degradedMode ? 0.7 : 0.4,
    policyVersion,
    brokerVersion,
    ...(degradedMode
      ? { escalationReason: "Semantic model unavailable." }
      : {}),
  });
}

export function createStubSafetyClient(options: {
  policyVersion: string;
  brokerVersion: string;
}): SafetyClient {
  return {
    async assessBedsideInput(input) {
      const degraded =
        input.metadata?.modelAvailable === false ||
        input.metadata?.runtimeMode === "degraded";

      if (
        input.isEmergencyIntent ||
        input.inputMode === "emergency_button" ||
        input.inputMode === "hardware_button"
      ) {
        return buildEmergencyAssessment(
          input,
          options.policyVersion,
          options.brokerVersion,
        );
      }

      return buildUnknownAssessment(
        input,
        options.policyVersion,
        options.brokerVersion,
        degraded,
      );
    },
  };
}
