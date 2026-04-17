import { describe, expect, it } from "vitest";

import {
  createIntegrationSimulatorServer,
  createSimulationState,
} from "../src/index.js";

describe("integration simulator", () => {
  it("records inbound deliveries and exposes timeline state", async () => {
    const state = createSimulationState();
    const app = await createIntegrationSimulatorServer({ state });

    const health = await app.inject({ method: "GET", url: "/health" });
    const ready = await app.inject({ method: "GET", url: "/ready" });

    expect(health.statusCode).toBe(200);
    expect(ready.statusCode).toBe(200);

    const response = await app.inject({
      method: "POST",
      url: "/sim/webhook",
      payload: {
        bedsideRequestId: "bedside_demo_001",
        correlationId: "corr_demo_001",
        bridgeCommandId: "bridge_demo_001",
        commandType: "queue_nurse_task",
        requestState: "received",
        zone: "green",
        approvedAnnouncement: {
          responseClass: "REQUEST_RECEIVED",
          templateKey: "request.received.default",
          displayText: "Request received.",
        },
        payload: {
          route: "nurse_dashboard_queue",
        },
      },
    });

    expect(response.statusCode).toBe(202);
    expect(state.timeline).toHaveLength(1);

    const timeline = await app.inject({ method: "GET", url: "/sim/timeline" });
    expect(timeline.statusCode).toBe(200);
    expect(timeline.json().timeline).toHaveLength(1);

    const metrics = await app.inject({ method: "GET", url: "/metrics" });
    expect(metrics.statusCode).toBe(200);
    expect(metrics.body).toContain("nora_integration_sim_up 1");
    expect(metrics.body).toContain("nora_integration_sim_delivery_attempts_total 1");
  });

  it("tracks failure updates and reset requests in metrics", async () => {
    const app = await createIntegrationSimulatorServer();

    const failureUpdate = await app.inject({
      method: "POST",
      url: "/sim/failures",
      payload: {
        channel: "webhook",
        remainingFailures: 2,
      },
    });
    const reset = await app.inject({
      method: "POST",
      url: "/sim/reset",
    });
    const metrics = await app.inject({ method: "GET", url: "/metrics" });

    expect(failureUpdate.statusCode).toBe(200);
    expect(reset.statusCode).toBe(200);
    expect(metrics.body).toContain("nora_integration_sim_failure_updates_total 1");
    expect(metrics.body).toContain("nora_integration_sim_reset_requests_total 1");
  });
});
