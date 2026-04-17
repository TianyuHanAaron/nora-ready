import { describe, expect, it } from "vitest";

import { createBridgeServer } from "../src/index.js";
import type { BridgeDispatchOutcome, BridgeService } from "../src/types.js";

function buildOutcome(): BridgeDispatchOutcome {
  return {
    primaryResult: {
      bridgeDeliveryResultId: "delivery-1",
      bridgeCommandId: "bridge_green_001",
      correlationId: "corr_green_001",
      adapterType: "webhook",
      status: "delivered",
      attemptCount: 1,
      lastAttemptAt: "2026-04-16T00:00:00.000Z",
    },
    auditEvents: [],
    deliveryLog: [],
  };
}

function buildDispatchPayload() {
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
      },
      payload: {
        target: {
          url: "http://bridge-sim.test/sim/webhook",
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
  };
}

describe("bridge server operations", () => {
  it("serves readiness and metrics for the bridge service", async () => {
    const service: BridgeService = {
      dispatch: async () => buildOutcome(),
    };
    const app = await createBridgeServer({
      service,
      manualExportDirectory: "./tmp/nora-bridge-server-test",
    });

    const health = await app.inject({ method: "GET", url: "/health" });
    const ready = await app.inject({ method: "GET", url: "/ready" });

    expect(health.statusCode).toBe(200);
    expect(ready.statusCode).toBe(200);
    expect(ready.json()).toMatchObject({
      status: "ready",
      checks: {
        manualExportDirectoryReady: true,
      },
    });

    const dispatch = await app.inject({
      method: "POST",
      url: "/bridge/dispatch",
      payload: buildDispatchPayload(),
    });
    const metrics = await app.inject({ method: "GET", url: "/metrics" });

    expect(dispatch.statusCode).toBe(200);
    expect(metrics.body).toContain("nora_bridge_up 1");
    expect(metrics.body).toContain("nora_bridge_dispatch_requests_total 1");

    await app.close();
  });
});
