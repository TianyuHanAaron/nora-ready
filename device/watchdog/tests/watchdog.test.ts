import { describe, expect, it } from "vitest";

import { createHeartbeat, createProbe, evaluateWatchdog } from "../src/index.js";

const assignment = {
  deviceId: "device_ward_a_101_b",
  wardId: "ward_a",
  roomId: "room_101",
  bedId: "bed_b",
} as const;

function createBaseInput() {
  return {
    now: "2026-04-16T04:20:00.000Z",
    observation: {
      deviceId: assignment.deviceId,
      assignment,
      deviceSnapshot: {
        assignment,
        registered: true,
        degradedMode: "online" as const,
        offlineBufferSize: 0,
        emergencyFallbackActive: false,
        powerStatus: "poe" as const,
        networkStatus: "online" as const,
        aiConnectivity: "available" as const,
        bridgeConnectivity: "available" as const,
      },
      bufferHighWatermark: 2,
      heartbeats: [
        createHeartbeat({
          component: "device_agent",
          componentInstanceId: "agent-main",
          deviceId: assignment.deviceId,
          assignment,
          emittedAt: "2026-04-16T04:19:58.000Z",
          timeoutMs: 4_000,
          restartCount: 0,
          restartLimit: 2,
          detail: "device agent heartbeat healthy",
        }),
        createHeartbeat({
          component: "bedside_ui",
          componentInstanceId: "chromium-kiosk-1",
          deviceId: assignment.deviceId,
          assignment,
          emittedAt: "2026-04-16T04:19:58.000Z",
          timeoutMs: 4_000,
          restartCount: 0,
          restartLimit: 2,
          detail: "bedside ui heartbeat healthy",
        }),
      ],
      probes: [
        createProbe({
          probe: "network",
          checkedAt: "2026-04-16T04:20:00.000Z",
          healthy: true,
          detail: "uplink reachable",
        }),
        createProbe({
          probe: "transport",
          checkedAt: "2026-04-16T04:20:00.000Z",
          healthy: true,
          detail: "transport delivery healthy",
        }),
        createProbe({
          probe: "spool",
          checkedAt: "2026-04-16T04:20:00.000Z",
          healthy: true,
          detail: "spool writable",
        }),
        createProbe({
          probe: "disk",
          checkedAt: "2026-04-16T04:20:00.000Z",
          healthy: true,
          detail: "disk below threshold",
        }),
      ],
    },
  };
}

describe("watchdog", () => {
  it("restarts the bedside UI when only the UI heartbeat is stale", () => {
    const input = createBaseInput();
    input.observation.heartbeats = [
      input.observation.heartbeats[0]!,
      createHeartbeat({
        component: "bedside_ui",
        componentInstanceId: "chromium-kiosk-1",
        deviceId: assignment.deviceId,
        assignment,
        emittedAt: "2026-04-16T04:19:40.000Z",
        timeoutMs: 4_000,
        restartCount: 0,
        restartLimit: 2,
        detail: "bedside ui heartbeat stale",
      }),
    ];

    const evaluation = evaluateWatchdog(input);

    expect(evaluation.status).toBe("recovering");
    expect(evaluation.actions).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          kind: "restart_component",
          component: "bedside_ui",
        }),
      ]),
    );
    expect(evaluation.emergencyPathPreserved).toBe(true);
  });

  it("requests degraded mode and reboot when device-agent restart budget is exhausted", () => {
    const input = createBaseInput();
    input.observation.heartbeats = [
      createHeartbeat({
        component: "device_agent",
        componentInstanceId: "agent-main",
        deviceId: assignment.deviceId,
        assignment,
        emittedAt: "2026-04-16T04:19:40.000Z",
        timeoutMs: 4_000,
        restartCount: 2,
        restartLimit: 2,
        detail: "device agent heartbeat stale",
      }),
      input.observation.heartbeats[1]!,
    ];

    const evaluation = evaluateWatchdog(input);

    expect(evaluation.status).toBe("degraded");
    expect(evaluation.actions).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ kind: "enter_degraded_mode" }),
        expect.objectContaining({ kind: "request_system_reboot" }),
      ]),
    );
  });

  it("alerts when the offline buffer crosses the high-watermark", () => {
    const input = createBaseInput();
    input.observation.deviceSnapshot.offlineBufferSize = 3;
    input.observation.probes = [
      createProbe({
        probe: "network",
        checkedAt: "2026-04-16T04:20:00.000Z",
        healthy: false,
        detail: "uplink unavailable",
      }),
      createProbe({
        probe: "transport",
        checkedAt: "2026-04-16T04:20:00.000Z",
        healthy: false,
        detail: "transport retries exhausted",
      }),
      input.observation.probes[2]!,
      input.observation.probes[3]!,
    ];

    const evaluation = evaluateWatchdog(input);

    expect(evaluation.status).toBe("degraded");
    expect(evaluation.failingProbes).toEqual(expect.arrayContaining(["network", "transport"]));
    expect(evaluation.actions).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ kind: "raise_operator_alert" }),
      ]),
    );
  });

  it("enters recovery and then returns healthy after probes recover", () => {
    const degradedPass = evaluateWatchdog({
      ...createBaseInput(),
      observation: {
        ...createBaseInput().observation,
        probes: [
          createProbe({
            probe: "network",
            checkedAt: "2026-04-16T04:20:00.000Z",
            healthy: false,
            detail: "uplink unavailable",
          }),
          createProbe({
            probe: "transport",
            checkedAt: "2026-04-16T04:20:00.000Z",
            healthy: false,
            detail: "transport retries exhausted",
          }),
          createProbe({
            probe: "spool",
            checkedAt: "2026-04-16T04:20:00.000Z",
            healthy: true,
            detail: "spool writable",
          }),
          createProbe({
            probe: "disk",
            checkedAt: "2026-04-16T04:20:00.000Z",
            healthy: true,
            detail: "disk below threshold",
          }),
        ],
      },
    });

    const recoveringPass = evaluateWatchdog({
      ...createBaseInput(),
      previousStatus: degradedPass.status,
    });
    const healthyPass = evaluateWatchdog({
      ...createBaseInput(),
      previousStatus: recoveringPass.status,
    });

    expect(recoveringPass.status).toBe("recovering");
    expect(recoveringPass.actions).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ kind: "emit_device_health", status: "recovering" }),
      ]),
    );
    expect(healthyPass.status).toBe("healthy");
    expect(healthyPass.actions).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ kind: "emit_device_health", status: "healthy" }),
      ]),
    );
  });
});
