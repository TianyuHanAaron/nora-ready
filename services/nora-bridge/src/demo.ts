import { mkdtemp } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";

import {
  createSimulationState,
  type SimulationChannel,
  type SimulationState,
} from "@nora/integration-sim";

import {
  createBridgeService,
  createDashboardAdapter,
  createHl7FhirPlaceholderAdapter,
  createManualExportAdapter,
  createMockNurseCallAdapter,
  createWebhookAdapter,
} from "./index.js";
import type { BridgeDispatchRequest } from "./types.js";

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

function buildDemoRequest(
  zone: "green" | "amber" | "red",
  targetUrl: string,
): BridgeDispatchRequest {
  const bedsideRequestId =
    zone === "green"
      ? "bedside_green_demo_001"
      : zone === "amber"
        ? "bedside_amber_demo_001"
        : "bedside_red_demo_001";
  const shared = {
    createdAt: "2026-04-16T00:00:00.000Z",
    structuredRequestId: `sr_${zone}_001`,
    zoneDecisionId: `zone_${zone}_001`,
    wardId: "ward_a",
    roomId: zone === "green" ? "room_101" : zone === "amber" ? "room_102" : "room_103",
    bedId: zone === "green" ? "bed_b" : "bed_a",
    status: "new" as const,
  };

  if (zone === "green") {
    return {
      command: {
        bridgeCommandId: "bridge_green_demo_001",
        nurseTaskId: "task_green_demo_001",
        correlationId: "corr_green_demo_001",
        idempotencyKey: "idem_green_demo_001",
        adapterType: "dashboard",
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
          target: { url: targetUrl },
          route: "nurse_dashboard_queue",
        },
        createdAt: shared.createdAt,
        bedsideRequestId,
      },
      nurseTask: {
        nurseTaskId: "task_green_demo_001",
        correlationId: "corr_green_demo_001",
        priority: "p3_routine",
        zone: "green",
        taskTitle: "Blanket request",
        aiAssistedSummary: "Patient requests another blanket.",
        originalPatientWording: "Can I have another blanket?",
        operationalSummary: "Patient needs routine comfort support.",
        recommendedAction: "Review and provide comfort support when available.",
        safetyReason: "Green comfort request with no clinical red flags.",
        requestState: "received",
        ...shared,
      },
    };
  }

  if (zone === "amber") {
    return {
      command: {
        bridgeCommandId: "bridge_amber_demo_001",
        nurseTaskId: "task_amber_demo_001",
        correlationId: "corr_amber_demo_001",
        idempotencyKey: "idem_amber_demo_001",
        adapterType: "webhook",
        commandType: "queue_nurse_task",
        requestState: "nurse_notified",
        zone: "amber",
        approvedAnnouncement: {
          responseClass: "NURSE_NOTIFIED",
          templateKey: "request.nurse_notified.default",
          displayText: "Request received. Nurse notified.",
          speechText: "Request received. Nurse notified.",
        },
        payload: {
          target: { url: targetUrl },
          route: "approved_webhook_channel",
        },
        createdAt: shared.createdAt,
        bedsideRequestId,
      },
      nurseTask: {
        nurseTaskId: "task_amber_demo_001",
        correlationId: "corr_amber_demo_001",
        priority: "p2_urgent",
        zone: "amber",
        taskTitle: "Patient reports dizziness",
        aiAssistedSummary: "Patient reports dizziness and needs nurse review.",
        originalPatientWording: "I feel dizzy.",
        operationalSummary: "Prompt nursing review is required for dizziness.",
        recommendedAction: "Review patient promptly according to ward policy.",
        safetyReason: "Amber symptom request; NORA must not reassure or diagnose.",
        requestState: "nurse_notified",
        ...shared,
      },
    };
  }

  return {
    command: {
      bridgeCommandId: "bridge_red_demo_001",
      nurseTaskId: "task_red_demo_001",
      correlationId: "corr_red_demo_001",
      idempotencyKey: "idem_red_demo_001",
      adapterType: "mock_nurse_call",
      commandType: "trigger_emergency_escalation",
      requestState: "escalated",
      zone: "red",
      approvedAnnouncement: {
        responseClass: "EMERGENCY_ESCALATED",
        templateKey: "emergency.escalated.default",
        displayText: "Emergency help is being requested now.",
        speechText: "Emergency help is being requested now.",
      },
      payload: {
        target: { url: targetUrl },
        route: "mock_nurse_call_bus",
      },
      createdAt: shared.createdAt,
      bedsideRequestId,
    },
    nurseTask: {
      nurseTaskId: "task_red_demo_001",
      correlationId: "corr_red_demo_001",
      priority: "p1_critical",
      zone: "red",
      taskTitle: "Emergency escalation",
      aiAssistedSummary: "Patient reports inability to breathe and needs immediate emergency escalation.",
      originalPatientWording: "Help, I cannot breathe.",
      operationalSummary: "Emergency assistance must be escalated immediately.",
      recommendedAction: "Trigger approved emergency workflow immediately.",
      safetyReason: "Red emergency request requiring deterministic fallback.",
      requestState: "escalated",
      ...shared,
    },
  };
}

const simulatorState = createSimulationState();
simulatorState.failures.mock_nurse_call.remainingFailures = 3;
simulatorState.failures.mock_nurse_call.errorCode = "NURSE_CALL_OFFLINE";
simulatorState.failures.mock_nurse_call.errorMessage = "Mock nurse-call path unavailable";
const restoreFetch = installFetchSimulator(simulatorState);

const manualExportDirectory = await mkdtemp(join(tmpdir(), "nora-bridge-demo-"));
const service = createBridgeService({
  adapters: {
    dashboard: createDashboardAdapter(),
    webhook: createWebhookAdapter(),
    mock_nurse_call: createMockNurseCallAdapter(),
    hl7_fhir_placeholder: createHl7FhirPlaceholderAdapter(),
    manual_export: createManualExportAdapter({ directory: manualExportDirectory }),
  },
  retryPolicy: {
    maxAttempts: 2,
    backoffMs: [10],
  },
});

try {
  const green = await service.dispatch(
    buildDemoRequest("green", `${simulatorBaseUrl}/sim/dashboard`),
  );
  const amber = await service.dispatch(
    buildDemoRequest("amber", `${simulatorBaseUrl}/sim/webhook`),
  );
  const red = await service.dispatch(
    buildDemoRequest("red", `${simulatorBaseUrl}/sim/mock-nurse-call`),
  );

  const summary = {
    green: green.primaryResult,
    amber: amber.primaryResult,
    red: {
      primary: red.primaryResult,
      fallback: red.fallbackResult,
    },
    simulatorTimelineEntries: simulatorState.timeline.length,
    manualExportDirectory,
  };

  console.log(JSON.stringify(summary, null, 2));
} finally {
  restoreFetch();
}
