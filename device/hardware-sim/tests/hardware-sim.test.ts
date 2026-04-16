import { describe, expect, it } from "vitest";

import { runDemoScenario } from "../src/index.js";

describe("hardware simulator", () => {
  it("runs an offline-recovery scenario with deterministic emergency fallback visibility", async () => {
    const result = await runDemoScenario({
      scenario: "offline-recovery",
      assignment: {
        deviceId: "device_ward_a_101_b",
        wardId: "ward_a",
        roomId: "room_101",
        bedId: "bed_b",
      },
    });

    expect(result.timeline.length).toBeGreaterThanOrEqual(4);
    expect(result.finalSnapshot.offlineBufferSize).toBe(0);
    expect(result.finalSnapshot.degradedMode).toBe("online");
    expect(result.timeline.some((entry) => entry.kind === "emergency_fallback")).toBe(true);
    expect(result.timeline.some((entry) => entry.kind === "buffer_replayed")).toBe(true);
  });

  it("models kiosk freeze recovery through watchdog restart and healthy completion", async () => {
    const result = await runDemoScenario({
      scenario: "kiosk-freeze",
      assignment: {
        deviceId: "device_ward_a_101_b",
        wardId: "ward_a",
        roomId: "room_101",
        bedId: "bed_b",
      },
    });

    expect(result.watchdogStatus).toBe("healthy");
    expect(
      result.timeline.some(
        (entry) =>
          entry.kind === "watchdog_action" &&
          entry.component === "bedside_ui" &&
          entry.detail.includes("restarting bedside UI"),
      ),
    ).toBe(true);
    expect(result.timeline.some((entry) => entry.kind === "recovery")).toBe(true);
  });

  it("enters degraded mode when agent heartbeat loss exceeds watchdog restart budget", async () => {
    const result = await runDemoScenario({
      scenario: "agent-heartbeat-loss",
      assignment: {
        deviceId: "device_ward_a_101_b",
        wardId: "ward_a",
        roomId: "room_101",
        bedId: "bed_b",
      },
    });

    expect(result.watchdogStatus).toBe("degraded");
    expect(result.timeline.some((entry) => entry.kind === "degraded_entered")).toBe(true);
    expect(
      result.timeline.some(
        (entry) =>
          entry.kind === "watchdog_action" && entry.detail.includes("Supervised reboot requested"),
      ),
    ).toBe(true);
  });

  it("raises a degraded/offline warning when buffer pressure exceeds the watchdog threshold", async () => {
    const result = await runDemoScenario({
      scenario: "buffer-pressure",
      assignment: {
        deviceId: "device_ward_a_101_b",
        wardId: "ward_a",
        roomId: "room_101",
        bedId: "bed_b",
      },
    });

    expect(result.watchdogStatus).toBe("degraded");
    expect(result.finalSnapshot.offlineBufferSize).toBeGreaterThanOrEqual(3);
    expect(
      result.timeline.some(
        (entry) =>
          entry.kind === "watchdog_action" && entry.detail.includes("Operator alert raised"),
      ),
    ).toBe(true);
  });
});
