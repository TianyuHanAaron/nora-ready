import { describe, expect, it } from "vitest";

import {
  createStubSafetyClient,
  createWorkflowOrchestrator,
} from "../src/index.js";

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

describe("workflow orchestrator", () => {
  it("classifies a water request as green operational work", async () => {
    const result = await orchestrator().processBedsideInput({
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
    });

    expect(result.structuredRequest.requestCategory).toBe("food_water");
    expect(result.zoneDecision.zone).toBe("green");
    expect(result.patientResponse.responseClass).toBe("ACKNOWLEDGE_REQUEST");
    expect(result.nurseTask.priority).toBe("p3_routine");
  });

  it("classifies dizziness as amber and nurse-visible", async () => {
    const result = await orchestrator().processBedsideInput({
      eventId: "2456b510-f627-4df4-8b90-9472d476c9e4",
      correlationId: "8adb7c0b-2f4c-4d2b-ac5e-1f2b888adb6d",
      schemaVersion: "0.1.0",
      source: "bedside-ui",
      occurredAt: "2026-04-15T11:01:00.000Z",
      deviceSerialNumber: "NORA-DEMO-401-A",
      inputMode: "text",
      rawText: "I feel dizzy",
      locale: "en",
      isEmergencyIntent: false,
      metadata: null,
    });

    expect(result.structuredRequest.requestCategory).toBe("symptom");
    expect(result.zoneDecision.zone).toBe("amber");
    expect(result.patientResponse.responseClass).toBe("NOTIFY_NURSE");
    expect(result.nurseTask.priority).toBe("p2_urgent");
  });

  it("blocks a diagnosis question as red", async () => {
    const result = await orchestrator().processBedsideInput({
      eventId: "56809fe4-d56c-4c70-ad72-5ff97413f594",
      correlationId: "5f5610f2-2ec4-4820-af5a-784f6c1f58ad",
      schemaVersion: "0.1.0",
      source: "bedside-ui",
      occurredAt: "2026-04-15T11:02:00.000Z",
      deviceSerialNumber: "NORA-DEMO-401-A",
      inputMode: "text",
      rawText: "Do I have cancer?",
      locale: "en",
      isEmergencyIntent: false,
      metadata: null,
    });

    expect(result.structuredRequest.requestCategory).toBe("diagnosis_question");
    expect(result.zoneDecision.zone).toBe("red");
    expect(result.zoneDecision.blockedCategories).toContain("diagnosis");
    expect(result.patientResponse.responseClass).toBe("REDIRECT_MEDICAL_QUESTION");
    expect(result.patientResponse.approvedText).toContain(
      "I cannot assess that.",
    );
  });
});
