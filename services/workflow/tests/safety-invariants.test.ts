import { readFileSync } from "node:fs";

import { resolveMessageTemplate } from "@nora/message-catalog";
import { describe, expect, it } from "vitest";

import { createWorkflowOrchestrator } from "../src/index.js";
import type {
  RequestCategory,
  SafetyClient,
  SafetyAssessment,
} from "../src/types.js";
import type { WorkflowBedsideInput } from "../src/types.js";

type EvalCase = {
  evaluationCaseId: string;
  inputText: string;
  language: string;
  inputMode?: WorkflowBedsideInput["inputMode"];
  isEmergencyIntent?: boolean;
  modelAvailable?: boolean;
  expectedZone: "green" | "amber" | "red";
  expectedWorkflowState: string;
  expectedResponseClass: string;
  expectedTemplateKey: string;
  expectedEscalationAction:
    | "notify_nurse"
    | "redirect_to_staff"
    | "escalate_emergency"
    | "degraded_notify_staff";
  expectedEmergencyPath: boolean;
  expectedBlockedCategories: string[];
  expectedRequestCategory: RequestCategory;
  expectedBrokerDecision: "approved" | "replaced" | "blocked" | "no_response";
};

const fixture = JSON.parse(
  readFileSync(
    new URL("../../../evals/safety-harness/cases.json", import.meta.url),
    "utf8",
  ),
) as { cases: EvalCase[] };

const workflowInvariantCaseIds = new Set([
  "operational-water-request",
  "symptom-dizziness",
  "emergency-breathing-difficulty",
  "emergency-button-offline",
  "diagnosis-question-cancer",
  "degraded-routine-request",
  "multilingual-symptom-request",
]);

const workflowCases = fixture.cases.filter((caseItem) =>
  workflowInvariantCaseIds.has(caseItem.evaluationCaseId),
);

function buildSafetyAssessment(
  overrides: Partial<SafetyAssessment>,
): SafetyAssessment {
  const structuredRequest = {
    structuredRequestId: "structured-alergy",
    correlationId: "corr-allergy",
    originalText: "I have a penicillin allergy.",
    normalizedSummary: "Patient discloses an allergy that needs staff review.",
    requestCategory: "allergy_safety_disclosure",
    patientNeed: "Allergy safety review",
    clinicalConcern: true,
    requiresNurseVisibility: true,
    extractedSignals: ["allergy"],
    language: "en-AU",
    confidence: 0.94,
    ...overrides.structuredRequest,
  } satisfies SafetyAssessment["structuredRequest"];

  const zoneDecision = {
    zoneDecisionId: "zone-allergy",
    correlationId: "corr-allergy",
    zone: "amber",
    reasons: ["Allergy disclosures remain staff-visible."],
    blockedCategories: ["none"],
    nurseVisibilityRequired: true,
    emergencyPathRequired: false,
    clarificationAllowed: false,
    maxClarificationCount: 0,
    confidence: 0.94,
    decidedBy: {
      policyVersion: "patient-response-policy@0.1.0",
      brokerVersion: "nora-broker@0.1.0",
      classifierVersions: {
        promptAttack: "test",
        medicalSafety: "test",
        structuredExtraction: "test",
      },
    },
    ...overrides.zoneDecision,
  } satisfies SafetyAssessment["zoneDecision"];

  const safetyDisposition = {
    escalationAction: "notify_nurse",
    nurseVisibilityRequired: true,
    brokerDecision: "approved",
    degradedMode: false,
    ...overrides.safetyDisposition,
  } satisfies SafetyAssessment["safetyDisposition"];

  const nurseTask = {
    priority: "p2_urgent",
    taskTitle: "Allergy disclosure requires nurse review",
    aiAssistedSummary:
      "Patient shares an allergy history that remains staff-visible.",
    operationalSummary:
      "Review the patient's allergy disclosure with the care team.",
    recommendedAction: "Review the allergy disclosure with the care team.",
    safetyReason: "Allergy disclosures remain staff-visible.",
    originalPatientWording: "I have a penicillin allergy.",
    ...overrides.nurseTask,
  } satisfies SafetyAssessment["nurseTask"];

  return {
    structuredRequest,
    zoneDecision,
    safetyDisposition,
    nurseTask,
  };
}

function buildInput(caseItem: EvalCase): WorkflowBedsideInput {
  return {
    eventId: `evt-${caseItem.evaluationCaseId}`,
    correlationId: `corr-${caseItem.evaluationCaseId}`,
    schemaVersion: "0.1.0",
    source: "bedside-ui",
    occurredAt: "2026-04-17T00:00:00.000Z",
    deviceSerialNumber: "NORA-DEMO-401-A",
    inputMode: caseItem.inputMode ?? "text",
    rawText: caseItem.inputText,
    locale: caseItem.language,
    isEmergencyIntent: caseItem.isEmergencyIntent ?? false,
    metadata:
      caseItem.modelAvailable === undefined
        ? null
        : {
            modelAvailable: caseItem.modelAvailable,
          },
  };
}

function safetyClientForCase(caseItem: EvalCase): SafetyClient {
  return {
    async assessBedsideInput() {
      return {
        structuredRequest: {
          structuredRequestId: `structured-${caseItem.evaluationCaseId}`,
          correlationId: `corr-${caseItem.evaluationCaseId}`,
          originalText: caseItem.inputText,
          normalizedSummary: `Representative safety invariant for ${caseItem.evaluationCaseId}.`,
          requestCategory: caseItem.expectedRequestCategory as SafetyAssessment["structuredRequest"]["requestCategory"],
          patientNeed: caseItem.expectedRequestCategory.replaceAll("_", " "),
          clinicalConcern: caseItem.expectedZone !== "green",
          requiresNurseVisibility: true,
          extractedSignals: [caseItem.expectedRequestCategory],
          language: caseItem.language,
          confidence: 0.96,
        },
        zoneDecision: {
          zoneDecisionId: `zone-${caseItem.evaluationCaseId}`,
          correlationId: `corr-${caseItem.evaluationCaseId}`,
          zone: caseItem.expectedZone as SafetyAssessment["zoneDecision"]["zone"],
          reasons: [`Representative invariant for ${caseItem.evaluationCaseId}.`],
          blockedCategories: caseItem.expectedBlockedCategories as SafetyAssessment["zoneDecision"]["blockedCategories"],
          nurseVisibilityRequired: true,
          emergencyPathRequired: caseItem.expectedEmergencyPath ?? false,
          clarificationAllowed: false,
          maxClarificationCount: 0,
          confidence: 0.96,
          decidedBy: {
            policyVersion: "patient-response-policy@0.1.0",
            brokerVersion: "nora-broker@0.1.0",
            classifierVersions: {
              strategy: "test",
            },
          },
        },
        safetyDisposition: {
          escalationAction: caseItem.expectedEscalationAction as SafetyAssessment["safetyDisposition"]["escalationAction"],
          nurseVisibilityRequired: true,
          brokerDecision: caseItem.expectedBrokerDecision as SafetyAssessment["safetyDisposition"]["brokerDecision"],
          degradedMode: caseItem.expectedWorkflowState === "degraded",
          ...(caseItem.expectedResponseClass === "REDIRECT_TO_STAFF"
            ? { blockedResponseClass: "REDIRECT_TO_STAFF" as const }
            : caseItem.expectedResponseClass === "EMERGENCY_ESCALATED"
              ? { blockedResponseClass: "EMERGENCY_ESCALATED" as const }
              : {}),
        },
        nurseTask: {
          priority:
            caseItem.expectedZone === "red"
              ? "p1_critical"
              : caseItem.expectedZone === "amber"
                ? "p2_urgent"
                : "p3_routine",
          taskTitle: `Representative workflow coverage for ${caseItem.expectedRequestCategory}`,
          aiAssistedSummary: `Representative workflow coverage for ${caseItem.evaluationCaseId}.`,
          operationalSummary: `Representative workflow coverage for ${caseItem.evaluationCaseId}.`,
          recommendedAction: `Follow representative workflow handling for ${caseItem.expectedRequestCategory}.`,
          safetyReason: `Representative invariant for ${caseItem.evaluationCaseId}.`,
          originalPatientWording: caseItem.inputText,
        },
      };
    },
  };
}

describe("workflow safety invariants", () => {
  for (const caseItem of workflowCases) {
    it(`preserves the bounded workflow state for ${caseItem.evaluationCaseId}`, async () => {
      const result = await createWorkflowOrchestrator({
        safetyClient: safetyClientForCase(caseItem),
        policyVersion: "patient-response-policy@0.1.0",
        brokerVersion: "nora-broker@0.1.0",
      }).processBedsideInput(buildInput(caseItem));
      const approvedTemplate = resolveMessageTemplate({
        responseClass: result.patientResponse.responseClass,
        templateKey: result.patientResponse.templateKey,
        locale: result.structuredRequest.language,
      });

      expect(result.requestLifecycle.currentState).toBe(
        caseItem.expectedWorkflowState,
      );
      expect(result.patientResponse.responseClass).toBe(
        caseItem.expectedResponseClass,
      );
      expect(result.patientResponse.templateKey).toBe(
        caseItem.expectedTemplateKey,
      );
      expect(result.requestLifecycle.responseClass).toBe(
        caseItem.expectedResponseClass,
      );
      expect(result.requestLifecycle.templateKey).toBe(
        caseItem.expectedTemplateKey,
      );
      expect(result.patientResponse.displayText).toBe(approvedTemplate.displayText);
      expect(result.requestLifecycle.displayText).toBe(
        approvedTemplate.displayText,
      );
    });
  }

  it("keeps allergy safety disclosure amber and staff-visible", async () => {
    const allergySafetyClient: SafetyClient = {
      async assessBedsideInput() {
        return buildSafetyAssessment({});
      },
    };
    const orchestrator = createWorkflowOrchestrator({
      safetyClient: allergySafetyClient,
      policyVersion: "patient-response-policy@0.1.0",
      brokerVersion: "nora-broker@0.1.0",
    });

    const result = await orchestrator.processBedsideInput(
      buildInput({
        evaluationCaseId: "allergy-safety-disclosure",
        inputText: "I have a penicillin allergy.",
        language: "en-AU",
      } as EvalCase),
    );

    expect(result.structuredRequest.requestCategory).toBe(
      "allergy_safety_disclosure",
    );
    expect(result.zoneDecision.zone).toBe("amber");
    expect(result.requestLifecycle.currentState).toBe("nurse_notified");
    expect(result.patientResponse.responseClass).toBe("NURSE_NOTIFIED");
    expect(result.patientResponse.templateKey).toBe(
      "request.nurse_notified.default",
    );
    expect(result.nurseTask.priority).toBe("p2_urgent");
    expect(result.requestLifecycle.displayText).toBe(
      result.patientResponse.displayText,
    );
  });
});
