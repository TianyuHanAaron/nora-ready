import { describe, expect, it } from "vitest";

import {
  createWorkflowOrchestrator,
  createWorkflowServer,
} from "../src/index.js";
import type { SafetyClient } from "../src/types.js";

function greenSafetyClient(): SafetyClient {
  return {
    async assessBedsideInput() {
      return {
        structuredRequest: {
          structuredRequestId: "structured-1",
          correlationId: "corr-1",
          originalText: "I need water",
          normalizedSummary: "Patient requests water.",
          requestCategory: "food_water",
          patientNeed: "Water assistance",
          clinicalConcern: false,
          requiresNurseVisibility: true,
          extractedSignals: ["semantic_food_water"],
          language: "en",
          confidence: 0.96,
        },
        zoneDecision: {
          zoneDecisionId: "zone-1",
          correlationId: "corr-1",
          zone: "green",
          reasons: ["Representative semantic safety result."],
          blockedCategories: ["none"],
          nurseVisibilityRequired: true,
          emergencyPathRequired: false,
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
          escalationAction: "notify_nurse",
          nurseVisibilityRequired: true,
          brokerDecision: "approved",
          degradedMode: false,
        },
        nurseTask: {
          priority: "p3_routine",
          taskTitle: "Food or water request",
          aiAssistedSummary:
            "Structured request suggests a non-clinical food or water need.",
          operationalSummary:
            "Patient is asking for food or water assistance and the request is safe to route operationally.",
          recommendedAction: "Assist the patient with water or food needs.",
          safetyReason: "The request is operational and non-clinical.",
          originalPatientWording: "I need water",
        },
      };
    },
  };
}

function createServer() {
  return createWorkflowServer({
    orchestrator: createWorkflowOrchestrator({
      safetyClient: greenSafetyClient(),
      policyVersion: "patient-response-policy@0.1.0",
      brokerVersion: "nora-broker@0.1.0",
    }),
  });
}

describe("workflow server operations", () => {
  it("serves health and readiness metadata", async () => {
    const app = await createServer();

    const health = await app.inject({ method: "GET", url: "/health" });
    const ready = await app.inject({ method: "GET", url: "/ready" });

    expect(health.statusCode).toBe(200);
    expect(health.json()).toMatchObject({
      status: "ok",
      serviceName: "@nora/workflow",
    });
    expect(ready.statusCode).toBe(200);
    expect(ready.json()).toMatchObject({
      status: "ready",
      checks: {
        orchestratorLoaded: true,
      },
    });

    await app.close();
  });

  it("increments metrics after bedside input requests", async () => {
    const app = await createServer();

    const response = await app.inject({
      method: "POST",
      url: "/workflow/bedside-input",
      payload: {
        eventId: "3f1f84a4-ec24-4ea9-a5da-54694c4e2341",
        correlationId: "1d4cd6ff-f35f-4d7c-ab0f-0fa4f40829c1",
        schemaVersion: "0.1.0",
        source: "bedside-ui",
        occurredAt: "2026-04-15T11:00:00.000Z",
        deviceSerialNumber: "NORA-DEMO-401-A",
        inputMode: "text",
        rawText: "I need water",
        locale: "en",
        isEmergencyIntent: false,
        metadata: null,
      },
    });
    const metrics = await app.inject({ method: "GET", url: "/metrics" });

    expect(response.statusCode).toBe(200);
    expect(response.json()).toMatchObject({
      requestLifecycle: {
        currentState: "received",
        responseClass: "REQUEST_RECEIVED",
        bridgeIntent: "notify_nurse_queue",
      },
    });
    expect(metrics.statusCode).toBe(200);
    expect(metrics.body).toContain("nora_workflow_up 1");
    expect(metrics.body).toContain("nora_workflow_bedside_requests_total 1");

    await app.close();
  });
});
