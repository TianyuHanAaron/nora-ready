import { afterEach, describe, expect, it } from "vitest";

import { createSimulationState } from "@nora/integration-sim";
import type { SimulationChannel, SimulationState } from "@nora/integration-sim";

import {
  createBridgeService,
  createDashboardAdapter,
  createHl7FhirPlaceholderAdapter,
  createManualExportAdapter,
  createMockNurseCallAdapter,
  createWebhookAdapter,
} from "../src/index.js";
import type { BridgeDispatchRequest } from "../src/types.js";

const manualExportDirectory = new URL("../tmp-test-exports/", import.meta.url);
const simulatorBaseUrl = "http://bridge-sim.test";

function buildResponse(status: number, payload: Record<string, unknown>) {
  return {
    ok: status >= 200 && status < 300,
    status,
    async text() {
      return JSON.stringify(payload);
    },
  };
}

function channelForPath(pathname: string): SimulationChannel | undefined {
  switch (pathname) {
    case "/sim/webhook":
      return "webhook";
    case "/sim/dashboard":
      return "dashboard";
    case "/sim/mock-nurse-call":
      return "mock_nurse_call";
    default:
      return undefined;
  }
}

function recordTimeline(
  state: SimulationState,
  channel: SimulationChannel,
  payload: Record<string, unknown>,
) {
  const entry: SimulationState["timeline"][number] = {
    channel,
    receivedAt: new Date().toISOString(),
    payload,
  };

  if (typeof payload.correlationId === "string") {
    entry.correlationId = payload.correlationId;
  }

  if (typeof payload.bridgeCommandId === "string") {
    entry.bridgeCommandId = payload.bridgeCommandId;
  }

  state.timeline.push(entry);
}

function installFetchSimulator(state: SimulationState) {
  const originalFetch = globalThis.fetch;

  globalThis.fetch = async (input, init) => {
    const url = new URL(
      typeof input === "string" ? input : input instanceof URL ? input.href : input.url,
    );
    const channel = channelForPath(url.pathname);
    if (!channel) {
      return buildResponse(404, {
        error: "UNKNOWN_CHANNEL",
        message: `Unsupported simulator path: ${url.pathname}`,
      }) as Response;
    }

    const failure = state.failures[channel];
    if (failure.remainingFailures > 0) {
      failure.remainingFailures -= 1;
      return buildResponse(failure.httpStatus, {
        error: failure.errorCode,
        message: failure.errorMessage,
        channel,
      }) as Response;
    }

    const bodyText =
      typeof init?.body === "string"
        ? init.body
        : init?.body instanceof Uint8Array
          ? Buffer.from(init.body).toString("utf8")
          : "{}";
    const payload = JSON.parse(bodyText) as Record<string, unknown>;

    recordTimeline(state, channel, payload);
    return buildResponse(202, {
      accepted: true,
      channel,
      timelineSize: state.timeline.length,
    }) as Response;
  };

  return () => {
    globalThis.fetch = originalFetch;
  };
}

afterEach(async () => {
  const { rm } = await import("node:fs/promises");
  await rm(manualExportDirectory, { force: true, recursive: true });
});

function buildDispatchRequest(overrides?: Partial<BridgeDispatchRequest>): BridgeDispatchRequest {
  return {
    command: {
      bridgeCommandId: "bridge_green_001",
      bedsideRequestId: "bedside_green_001",
      nurseTaskId: "task_green_001",
      correlationId: "corr_green_001",
      idempotencyKey: "idem_green_001",
      adapterType: "webhook",
      commandType: "queue_nurse_task",
      requestState: "received",
      zone: "green",
      approvedAnnouncement: {
        responseClass: "REQUEST_RECEIVED",
        templateKey: "request.received.default",
        displayText: "Request received.",
        speechText: "Request received.",
      },
      payload: {
        target: {
          url: `${simulatorBaseUrl}/sim/webhook`,
        },
      },
      createdAt: "2026-04-16T00:00:00.000Z",
    },
    nurseTask: {
      nurseTaskId: "task_green_001",
      structuredRequestId: "sr_green_001",
      zoneDecisionId: "zone_green_001",
      correlationId: "corr_green_001",
      wardId: "ward_a",
      roomId: "room_101",
      bedId: "bed_b",
      priority: "p3_routine",
      zone: "green",
      status: "new",
      requestState: "received",
      taskTitle: "Blanket request",
      aiAssistedSummary: "Patient requests another blanket.",
      originalPatientWording: "Can I have another blanket?",
      operationalSummary: "Patient needs routine comfort support.",
      recommendedAction: "Review and provide comfort support when available.",
      safetyReason: "Green comfort request with no clinical red flags.",
      createdAt: "2026-04-16T00:00:00.000Z",
    },
    ...overrides,
  };
}

describe("nora bridge service", () => {
  it("delivers webhook commands and records audit events", async () => {
    const simulatorState = createSimulationState();
    const restoreFetch = installFetchSimulator(simulatorState);

    try {
      const service = createBridgeService({
        adapters: {
          webhook: createWebhookAdapter(),
          dashboard: createDashboardAdapter(),
          mock_nurse_call: createMockNurseCallAdapter(),
          hl7_fhir_placeholder: createHl7FhirPlaceholderAdapter(),
          manual_export: createManualExportAdapter({ directory: manualExportDirectory }),
        },
      });

      const outcome = await service.dispatch(buildDispatchRequest());

      expect(outcome.primaryResult.status).toBe("delivered");
      expect(outcome.primaryResult.attemptCount).toBe(1);
      expect(outcome.auditEvents).toHaveLength(2);
      expect(simulatorState.timeline).toHaveLength(1);
      expect(simulatorState.timeline[0]?.channel).toBe("webhook");
    } finally {
      restoreFetch();
    }
  });

  it("retries transient failures before succeeding", async () => {
    const simulatorState = createSimulationState();
    simulatorState.failures.webhook.remainingFailures = 1;
    simulatorState.failures.webhook.errorCode = "WEBHOOK_TEMP_DOWN";
    simulatorState.failures.webhook.errorMessage = "Temporary webhook outage";
    const restoreFetch = installFetchSimulator(simulatorState);

    try {
      const service = createBridgeService({
        adapters: {
          webhook: createWebhookAdapter(),
          dashboard: createDashboardAdapter(),
          mock_nurse_call: createMockNurseCallAdapter(),
          hl7_fhir_placeholder: createHl7FhirPlaceholderAdapter(),
          manual_export: createManualExportAdapter({ directory: manualExportDirectory }),
        },
        retryPolicy: {
          maxAttempts: 3,
          backoffMs: [10, 20],
        },
      });

      const outcome = await service.dispatch(
        buildDispatchRequest({
          command: {
            ...buildDispatchRequest().command,
            bridgeCommandId: "bridge_retry_001",
            idempotencyKey: "idem_retry_001",
          },
        }),
      );

      expect(outcome.primaryResult.status).toBe("delivered");
      expect(outcome.primaryResult.attemptCount).toBe(2);
      expect(simulatorState.timeline).toHaveLength(1);
    } finally {
      restoreFetch();
    }
  });

  it("returns the same result for duplicate idempotency keys without redelivery", async () => {
    const simulatorState = createSimulationState();
    const restoreFetch = installFetchSimulator(simulatorState);

    try {
      const request = buildDispatchRequest();
      const service = createBridgeService({
        adapters: {
          webhook: createWebhookAdapter(),
          dashboard: createDashboardAdapter(),
          mock_nurse_call: createMockNurseCallAdapter(),
          hl7_fhir_placeholder: createHl7FhirPlaceholderAdapter(),
          manual_export: createManualExportAdapter({ directory: manualExportDirectory }),
        },
      });

      const first = await service.dispatch(request);
      const second = await service.dispatch(request);

      expect(first.primaryResult.bridgeDeliveryResultId).toBe(
        second.primaryResult.bridgeDeliveryResultId,
      );
      expect(simulatorState.timeline).toHaveLength(1);
    } finally {
      restoreFetch();
    }
  });

  it("falls back deterministically to manual export for red failures", async () => {
    const simulatorState = createSimulationState();
    simulatorState.failures.mock_nurse_call.remainingFailures = 3;
    simulatorState.failures.mock_nurse_call.errorCode = "NURSE_CALL_OFFLINE";
    simulatorState.failures.mock_nurse_call.errorMessage = "Mock nurse-call bus unavailable";
    const restoreFetch = installFetchSimulator(simulatorState);

    try {
      const service = createBridgeService({
        adapters: {
          webhook: createWebhookAdapter(),
          dashboard: createDashboardAdapter(),
          mock_nurse_call: createMockNurseCallAdapter(),
          hl7_fhir_placeholder: createHl7FhirPlaceholderAdapter(),
          manual_export: createManualExportAdapter({ directory: manualExportDirectory }),
        },
        retryPolicy: {
          maxAttempts: 2,
          backoffMs: [10],
        },
      });

      const outcome = await service.dispatch(
        buildDispatchRequest({
          command: {
            bridgeCommandId: "bridge_red_001",
            bedsideRequestId: "bedside_red_001",
            nurseTaskId: "task_red_001",
            correlationId: "corr_red_001",
            idempotencyKey: "idem_red_001",
            adapterType: "mock_nurse_call",
            commandType: "trigger_emergency_escalation",
            requestState: "escalated",
            zone: "red",
            approvedAnnouncement: {
              responseClass: "EMERGENCY_ESCALATED",
              templateKey: "emergency.escalated.default",
              displayText: "Emergency help is being requested now.",
            },
            payload: {
              target: {
                url: `${simulatorBaseUrl}/sim/mock-nurse-call`,
              },
            },
            createdAt: "2026-04-16T00:00:00.000Z",
          },
          nurseTask: {
            ...buildDispatchRequest().nurseTask,
            nurseTaskId: "task_red_001",
            correlationId: "corr_red_001",
            zone: "red",
            priority: "p1_critical",
            requestState: "escalated",
            taskTitle: "Emergency escalation",
            originalPatientWording: "Help, I cannot breathe",
            aiAssistedSummary:
              "Patient reports inability to breathe and needs immediate emergency escalation.",
            operationalSummary: "Emergency assistance must be escalated immediately.",
            recommendedAction: "Trigger approved emergency workflow immediately.",
            safetyReason: "Red emergency request requiring deterministic fallback.",
          },
        }),
      );

      expect(outcome.primaryResult.status).toBe("dead_letter");
      expect(outcome.fallbackResult?.status).toBe("delivered");
      expect(outcome.fallbackResult?.adapterType).toBe("manual_export");
    } finally {
      restoreFetch();
    }
  });
});
