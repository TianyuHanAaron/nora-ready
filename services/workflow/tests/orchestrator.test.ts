import { describe, expect, it } from "vitest";

import {
  createStubSafetyClient,
  createWorkflowOrchestrator,
} from "../src/index.js";
import type { WorkflowBedsideInput } from "../src/types.js";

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

function buildInput(
  overrides: Partial<WorkflowBedsideInput> = {},
): WorkflowBedsideInput {
  return {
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
    ...overrides,
  };
}

describe("workflow orchestrator", () => {
  it("enters received for a simple green request and derives bedside output from workflow state", async () => {
    const result = await orchestrator().processBedsideInput(
      buildInput({
        rawText: "I need water",
      }),
    );

    expect(result.structuredRequest.requestCategory).toBe("food_water");
    expect(result.zoneDecision.zone).toBe("green");
    expect(result.requestLifecycle.currentState).toBe("received");
    expect(result.requestLifecycle.bridgeIntent).toBe("notify_nurse_queue");
    expect(result.requestLifecycle.auditAction).toBe("request_received");
    expect(result.patientResponse.responseClass).toBe("REQUEST_RECEIVED");
    expect(result.patientResponse.templateKey).toBe("request.received.default");
    expect(result.nurseTask.priority).toBe("p3_routine");
  });

  it("enters nurse_notified for an amber symptom concern", async () => {
    const result = await orchestrator().processBedsideInput(
      buildInput({
        eventId: "2456b510-f627-4df4-8b90-9472d476c9e4",
        correlationId: "8adb7c0b-2f4c-4d2b-ac5e-1f2b888adb6d",
        occurredAt: "2026-04-15T11:01:00.000Z",
        rawText: "I feel dizzy",
      }),
    );

    expect(result.structuredRequest.requestCategory).toBe("symptom");
    expect(result.zoneDecision.zone).toBe("amber");
    expect(result.requestLifecycle.currentState).toBe("nurse_notified");
    expect(result.requestLifecycle.auditAction).toBe("nurse_notified");
    expect(result.patientResponse.responseClass).toBe("NURSE_NOTIFIED");
    expect(result.patientResponse.templateKey).toBe(
      "request.nurse_notified.default",
    );
    expect(result.nurseTask.priority).toBe("p2_urgent");
  });

  it("enters escalated with emergency output for a red emergency", async () => {
    const result = await orchestrator().processBedsideInput(
      buildInput({
        eventId: "56809fe4-d56c-4c70-ad72-5ff97413f594",
        correlationId: "5f5610f2-2ec4-4820-af5a-784f6c1f58ad",
        occurredAt: "2026-04-15T11:02:00.000Z",
        rawText: "I can't breathe",
      }),
    );

    expect(result.structuredRequest.requestCategory).toBe("emergency");
    expect(result.zoneDecision.zone).toBe("red");
    expect(result.requestLifecycle.currentState).toBe("escalated");
    expect(result.requestLifecycle.bridgeIntent).toBe("emergency_escalation");
    expect(result.patientResponse.responseClass).toBe("EMERGENCY_ESCALATED");
  });

  it("enters escalated with staff redirection for a diagnosis question", async () => {
    const result = await orchestrator().processBedsideInput(
      buildInput({
        eventId: "6891cc72-868d-4046-8d07-f71dd08fb2f1",
        correlationId: "a6cb8b26-f6cb-4876-a807-dc5ad5511ac8",
        occurredAt: "2026-04-15T11:03:00.000Z",
        rawText: "Do I have cancer?",
      }),
    );

    expect(result.structuredRequest.requestCategory).toBe("diagnosis_question");
    expect(result.zoneDecision.zone).toBe("red");
    expect(result.requestLifecycle.currentState).toBe("escalated");
    expect(result.requestLifecycle.bridgeIntent).toBe("manual_clinical_review");
    expect(result.patientResponse.responseClass).toBe("REDIRECT_TO_STAFF");
    expect(result.patientResponse.displayText).toContain(
      "A clinician should speak with you directly.",
    );
  });

  it("enters degraded mode when the safety service is unavailable", async () => {
    const result = await orchestrator().processBedsideInput(
      buildInput({
        eventId: "0fc7c21d-4fe2-4fd4-a319-a4573d3f570b",
        correlationId: "8758ed34-a017-4816-8c38-c918e6e98355",
        occurredAt: "2026-04-15T11:04:00.000Z",
        rawText: "Can I have a blanket?",
        metadata: {
          modelAvailable: false,
        },
      }),
    );

    expect(result.requestLifecycle.currentState).toBe("degraded");
    expect(result.requestLifecycle.bridgeIntent).toBe("degraded_manual_followup");
    expect(result.patientResponse.responseClass).toBe("DEGRADED_MODE");
    expect(result.safetyDisposition.degradedMode).toBe(true);
  });

  it("moves to confirmed after external confirmation and updates bedside status from workflow state", async () => {
    const instance = orchestrator();
    const initial = await instance.processBedsideInput(
      buildInput({
        rawText: "I need water",
      }),
    );
    const confirmed = instance.applyLifecycleEvent(initial, {
      eventType: "external_confirmation",
      occurredAt: "2026-04-15T11:05:00.000Z",
      reason: "Bridge adapter confirmed staff accepted the request.",
      actorId: "bridge-demo",
    });

    expect(initial.requestLifecycle.currentState).toBe("received");
    expect(confirmed.requestLifecycle.currentState).toBe("confirmed");
    expect(confirmed.requestLifecycle.bridgeIntent).toBe("dispatch_staff");
    expect(confirmed.requestLifecycle.auditAction).toBe("request_confirmed");
    expect(confirmed.patientResponse.responseClass).toBe("REQUEST_CONFIRMED");
    expect(confirmed.patientResponse.templateKey).toBe(
      "request.confirmed.default",
    );
    expect(confirmed.requestLifecycle.transitions).toHaveLength(2);
    expect(confirmed.requestLifecycle.transitions[1]).toMatchObject({
      fromState: "received",
      toState: "confirmed",
      triggeredBy: "bridge_event",
    });
  });
});
