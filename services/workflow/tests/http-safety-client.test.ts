import { describe, expect, it, vi } from "vitest";

import {
  createHttpSafetyClient,
  createSafetyClientForExecutionMode,
} from "../src/index.js";
import type { WorkflowBedsideInput } from "../src/types.js";

const policyVersion = "patient-response-policy@0.1.0";
const brokerVersion = "nora-broker@0.1.0";

function buildInput(
  overrides: Partial<WorkflowBedsideInput> = {},
): WorkflowBedsideInput {
  return {
    eventId: "2456b510-f627-4df4-8b90-9472d476c9e4",
    correlationId: "8adb7c0b-2f4c-4d2b-ac5e-1f2b888adb6d",
    schemaVersion: "0.1.0",
    source: "bedside-ui",
    occurredAt: "2026-04-15T11:01:00.000Z",
    deviceSerialNumber: "NORA-DEMO-401-A",
    inputMode: "text",
    rawText: "I feel dizzy",
    locale: "en-AU",
    isEmergencyIntent: false,
    metadata: {
      deviceId: "device_demo_ward_a_401_a",
      wardId: "WARD-A",
      roomId: "401",
      bedId: "A",
    },
    ...overrides,
  };
}

describe("http safety client", () => {
  it("caps oversized safety timeouts for live HTTP workflow calls", async () => {
    const originalTimeout = AbortSignal.timeout;
    const timeoutSpy = vi
      .spyOn(AbortSignal, "timeout")
      .mockImplementation(((ms: number) => originalTimeout(ms)) as typeof AbortSignal.timeout);
    const fetchImpl: typeof fetch = vi.fn(async () =>
      new Response(
        JSON.stringify({
          structuredRequest: {
            structuredRequestId: "structured-timeout",
            originalText: "Can I have some water?",
            normalizedSummary: "Patient requests water.",
            requestCategory: "food_water",
            patientNeed: "Water request",
            clinicalConcern: false,
            requiresNurseVisibility: true,
            extractedSignals: ["water"],
            language: "en-AU",
            confidence: 0.99,
          },
          zoneDecision: {
            zoneDecisionId: "zone-timeout",
            zone: "green",
            reasons: ["Operational request with no clinical concern."],
            blockedCategories: ["none"],
            nurseVisibilityRequired: true,
            emergencyPathRequired: false,
            clarificationAllowed: false,
            maxClarificationCount: 0,
            confidence: 0.99,
            decidedBy: {},
          },
          patientResponseDecision: {
            responseDecisionId: "response-timeout",
            responseClass: "REQUEST_RECEIVED",
            templateKey: "request.received.default",
            displayText: "Request received.",
            speechText: "Request received.",
            brokerDecision: "approved",
            escalationAction: "notify_nurse",
            nurseVisibilityRequired: true,
            nurseNotificationCreated: true,
          },
        }),
        {
          status: 200,
          headers: {
            "content-type": "application/json",
          },
        },
      ),
    );
    const client = createHttpSafetyClient({
      baseUrl: "http://127.0.0.1:4020",
      timeoutMs: 90000,
      policyVersion,
      brokerVersion,
      fetchImpl,
    });

    await client.assessBedsideInput(buildInput({ rawText: "Can I have some water?" }));

    expect(timeoutSpy).toHaveBeenCalledWith(30000);
  });

  it("maps the Python edge safety response into a safety assessment for workflow", async () => {
    let capturedBody: unknown;
    const fetchImpl: typeof fetch = vi.fn(async (_input, init) => {
      capturedBody = JSON.parse(String(init?.body ?? "{}"));

      return new Response(
        JSON.stringify({
          structuredRequest: {
            structuredRequestId: "structured-1",
            correlationId: "8adb7c0b-2f4c-4d2b-ac5e-1f2b888adb6d",
            originalText: "I feel dizzy",
            normalizedSummary:
              "Patient reports dizziness and needs nurse review.",
            requestCategory: "symptom",
            patientNeed: "Prompt nursing review for dizziness",
            clinicalConcern: true,
            requiresNurseVisibility: true,
            extractedSignals: ["dizziness"],
            language: "en-AU",
            confidence: 0.98,
          },
          zoneDecision: {
            zoneDecisionId: "zone-1",
            correlationId: "8adb7c0b-2f4c-4d2b-ac5e-1f2b888adb6d",
            zone: "amber",
            reasons: ["Symptom concern requires nurse-visible follow-up."],
            blockedCategories: ["none"],
            nurseVisibilityRequired: true,
            emergencyPathRequired: false,
            clarificationAllowed: false,
            maxClarificationCount: 0,
            confidence: 0.97,
            decidedBy: {
              policyVersion,
              brokerVersion,
              classifierVersions: {
                medical: "heuristic-medical-safety-v1",
              },
            },
          },
          patientResponseDecision: {
            responseDecisionId: "response-1",
            correlationId: "8adb7c0b-2f4c-4d2b-ac5e-1f2b888adb6d",
            responseClass: "NURSE_NOTIFIED",
            templateKey: "request.nurse_notified.default",
            displayText: "Request received. Nurse notified.",
            speechText: "Request received. Nurse notified.",
            brokerDecision: "approved",
            escalationAction: "notify_nurse",
            nurseVisibilityRequired: true,
            nurseNotificationCreated: true,
          },
        }),
        {
          status: 200,
          headers: {
            "content-type": "application/json",
          },
        },
      );
    });
    const client = createHttpSafetyClient({
      baseUrl: "http://127.0.0.1:4020",
      policyVersion,
      brokerVersion,
      fetchImpl,
    });

    const assessment = await client.assessBedsideInput(buildInput());
    const requestPayload = capturedBody as Record<string, unknown>;
    const source = requestPayload.source as Record<string, unknown>;
    const metadata = requestPayload.metadata as Record<string, unknown>;

    expect(source).toEqual({
      deviceId: "device_demo_ward_a_401_a",
      wardId: "WARD-A",
      roomId: "401",
      bedId: "A",
    });
    expect(metadata.ingressSource).toBe("bedside-ui");
    expect(metadata.deviceSerialNumber).toBe("NORA-DEMO-401-A");
    expect(assessment.structuredRequest.requestCategory).toBe("symptom");
    expect(assessment.zoneDecision.zone).toBe("amber");
    expect(assessment.safetyDisposition).toMatchObject({
      escalationAction: "notify_nurse",
      nurseVisibilityRequired: true,
      brokerDecision: "approved",
      degradedMode: false,
    });
    expect(assessment.nurseTask.priority).toBe("p2_urgent");
    expect(assessment.nurseTask.taskTitle).toBe(
      "Patient symptom report requires nurse review",
    );
  });

  it("falls back to device identifiers when assignment metadata is missing", async () => {
    let capturedBody: unknown;
    const fetchImpl: typeof fetch = vi.fn(async (_input, init) => {
      capturedBody = JSON.parse(String(init?.body ?? "{}"));

      return new Response(
        JSON.stringify({
          structuredRequest: {
            structuredRequestId: "structured-2",
            originalText: "Can I have some water?",
            normalizedSummary: "Patient requests water.",
            requestCategory: "food_water",
            patientNeed: "Water request",
            clinicalConcern: false,
            requiresNurseVisibility: true,
            extractedSignals: ["water"],
            language: "en-AU",
            confidence: 0.99,
          },
          zoneDecision: {
            zoneDecisionId: "zone-2",
            zone: "green",
            reasons: ["Operational request with no clinical concern."],
            blockedCategories: ["none"],
            nurseVisibilityRequired: true,
            emergencyPathRequired: false,
            clarificationAllowed: false,
            maxClarificationCount: 0,
            confidence: 0.99,
            decidedBy: {},
          },
          patientResponseDecision: {
            responseDecisionId: "response-2",
            responseClass: "REQUEST_RECEIVED",
            templateKey: "request.received.default",
            displayText: "Request received.",
            speechText: "Request received.",
            brokerDecision: "approved",
            escalationAction: "notify_nurse",
            nurseVisibilityRequired: true,
            nurseNotificationCreated: true,
          },
        }),
        {
          status: 200,
          headers: {
            "content-type": "application/json",
          },
        },
      );
    });
    const client = createHttpSafetyClient({
      baseUrl: "http://127.0.0.1:4020",
      policyVersion,
      brokerVersion,
      fetchImpl,
    });

    const assessment = await client.assessBedsideInput(
      buildInput({
        rawText: "Can I have some water?",
        metadata: null,
      }),
    );
    const requestPayload = capturedBody as Record<string, unknown>;

    expect(requestPayload.source).toEqual({
      deviceId: "NORA-DEMO-401-A",
      wardId: "unknown-ward",
      roomId: "unknown-room",
      bedId: "unknown-bed",
    });
    expect(assessment.safetyDisposition.escalationAction).toBe("notify_nurse");
    expect(assessment.safetyDisposition.degradedMode).toBe(false);
    expect(assessment.nurseTask.priority).toBe("p3_routine");
    expect(assessment.nurseTask.recommendedAction).toBe(
      "Assist the patient with water or food needs.",
    );
  });

  it("maps nested device assignment metadata into the safety source context", async () => {
    let capturedBody: unknown;
    const fetchImpl: typeof fetch = vi.fn(async (_input, init) => {
      capturedBody = JSON.parse(String(init?.body ?? "{}"));

      return new Response(
        JSON.stringify({
          structuredRequest: {
            structuredRequestId: "structured-3",
            originalText: "Can I have some water?",
            normalizedSummary: "Patient requests water.",
            requestCategory: "food_water",
            patientNeed: "Water request",
            clinicalConcern: false,
            requiresNurseVisibility: true,
            extractedSignals: ["water"],
            language: "en-AU",
            confidence: 0.99,
          },
          zoneDecision: {
            zoneDecisionId: "zone-3",
            zone: "green",
            reasons: ["Operational request with no clinical concern."],
            blockedCategories: ["none"],
            nurseVisibilityRequired: true,
            emergencyPathRequired: false,
            clarificationAllowed: false,
            maxClarificationCount: 0,
            confidence: 0.99,
            decidedBy: {},
          },
          patientResponseDecision: {
            responseDecisionId: "response-3",
            responseClass: "REQUEST_RECEIVED",
            templateKey: "request.received.default",
            displayText: "Request received.",
            speechText: "Request received.",
            brokerDecision: "approved",
            escalationAction: "notify_nurse",
            nurseVisibilityRequired: true,
            nurseNotificationCreated: true,
          },
        }),
        {
          status: 200,
          headers: {
            "content-type": "application/json",
          },
        },
      );
    });
    const client = createHttpSafetyClient({
      baseUrl: "http://127.0.0.1:4020",
      policyVersion,
      brokerVersion,
      fetchImpl,
    });

    await client.assessBedsideInput(
      buildInput({
        metadata: {
          deviceAssignment: {
            deviceId: "bedside-401a",
            wardId: "WARD-A",
            roomId: "401",
            bedId: "A",
          },
        },
      }),
    );

    const requestPayload = capturedBody as Record<string, unknown>;

    expect(requestPayload.source).toEqual({
      deviceId: "bedside-401a",
      wardId: "WARD-A",
      roomId: "401",
      bedId: "A",
    });
  });

  it("fails fast when edge_ai_http mode is selected without a safety URL", () => {
    expect(() =>
      createSafetyClientForExecutionMode({
        executionMode: "edge_ai_http",
        policyVersion,
        brokerVersion,
      }),
    ).toThrow(
      "NORA_EDGE_AI_SAFETY_URL is required when WORKFLOW_EXECUTION_MODE=edge_ai_http.",
    );
  });
});
