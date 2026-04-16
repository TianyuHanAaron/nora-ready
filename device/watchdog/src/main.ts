import { createHeartbeat, createProbe, evaluateWatchdog } from "./index.js";

const assignment = {
  deviceId: "device_demo_ward_a_101_b",
  wardId: "ward_a",
  roomId: "room_101",
  bedId: "bed_b",
} as const;

const evaluation = evaluateWatchdog({
  now: "2026-04-16T04:20:00.000Z",
  observation: {
    deviceId: assignment.deviceId,
    assignment,
    deviceSnapshot: {
      assignment,
      registered: true,
      degradedMode: "online",
      offlineBufferSize: 0,
      emergencyFallbackActive: false,
      powerStatus: "poe",
      networkStatus: "online",
      aiConnectivity: "available",
      bridgeConnectivity: "available",
    },
    bufferHighWatermark: 2,
    heartbeats: [
      createHeartbeat({
        component: "device_agent",
        componentInstanceId: "agent-main",
        deviceId: assignment.deviceId,
        assignment,
        emittedAt: "2026-04-16T04:19:57.000Z",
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
        emittedAt: "2026-04-16T04:19:45.000Z",
        timeoutMs: 5_000,
        restartCount: 0,
        restartLimit: 2,
        detail: "bedside UI heartbeat stale",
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
        detail: "disk below pressure threshold",
      }),
    ],
  },
});

console.log(JSON.stringify(evaluation, null, 2));
