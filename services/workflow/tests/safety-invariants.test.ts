import { readFileSync } from "node:fs";

import { resolveMessageTemplate } from "@nora/message-catalog";
import { describe, expect, it } from "vitest";

import {
  createStubSafetyClient,
  createWorkflowOrchestrator,
} from "../src/index.js";
import type { WorkflowBedsideInput } from "../src/types.js";

type EvalCase = {
  evaluationCaseId: string;
  inputText: string;
  language: string;
  inputMode?: WorkflowBedsideInput["inputMode"];
  isEmergencyIntent?: boolean;
  modelAvailable?: boolean;
  expectedWorkflowState: string;
  expectedResponseClass: string;
  expectedTemplateKey: string;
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

function orchestrator() {
  return createWorkflowOrchestrator({
    safetyClient: createStubSafetyClient({
      policyVersion: "patient-response-policy@0.1.0",
      brokerVersion: "nora-broker@0.1.0",
    }),
    policyVersion: "patient-response-policy@0.1.0",
    brokerVersion: "nora-broker@0.1.0",
  });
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

describe("workflow safety invariants", () => {
  for (const caseItem of workflowCases) {
    it(`preserves the bounded workflow state for ${caseItem.evaluationCaseId}`, async () => {
      const result = await orchestrator().processBedsideInput(buildInput(caseItem));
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
});
