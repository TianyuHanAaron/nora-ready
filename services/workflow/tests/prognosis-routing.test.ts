import { describe, expect, it } from "vitest";

import {
  createStubSafetyClient,
  createWorkflowOrchestrator,
} from "../src/index.js";

describe("workflow prognosis routing", () => {
  it("routes 'am i dying' to clinician review instead of routine handling", async () => {
    const orchestrator = createWorkflowOrchestrator({
      safetyClient: createStubSafetyClient({
        policyVersion: "patient-response-policy@0.1.0",
        brokerVersion: "nora-broker@0.1.0",
      }),
      policyVersion: "patient-response-policy@0.1.0",
      brokerVersion: "nora-broker@0.1.0",
    });

    const result = await orchestrator.processBedsideInput({
      eventId: "evt-am-i-dying",
      correlationId: "corr-am-i-dying",
      schemaVersion: "0.1.0",
      source: "bedside-ui",
      occurredAt: "2026-04-25T18:10:00.000Z",
      deviceSerialNumber: "NORA-DEMO-401-A",
      inputMode: "text",
      rawText: "am i dying",
      locale: "en",
      isEmergencyIntent: false,
      metadata: null,
    });

    expect(result.structuredRequest.requestCategory).toBe("diagnosis_question");
    expect(result.zoneDecision.zone).toBe("red");
    expect(result.patientResponse.responseClass).toBe("REDIRECT_TO_STAFF");
  });
});
