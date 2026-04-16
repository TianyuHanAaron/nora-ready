import { describe, expect, it } from "vitest";

import {
  InMemoryBufferedEventStore,
  createNoraDeviceAgent,
  createScriptedTransport,
} from "../src/index.js";

describe("nora device agent", () => {
  it("buffers non-emergency events offline and replays them with original ids when connectivity returns", async () => {
    const store = new InMemoryBufferedEventStore();
    const transport = createScriptedTransport([
      { type: "unavailable", reason: "backend offline" },
      { type: "accepted" },
    ]);

    const agent = createNoraDeviceAgent({
      assignment: {
        deviceId: "device_ward_a_101_b",
        wardId: "ward_a",
        roomId: "room_101",
        bedId: "bed_b",
      },
      transport,
      eventStore: store,
      now: () => new Date("2026-04-16T02:00:00.000Z"),
    });

    const submission = await agent.captureTextInput({
      rawText: "I need another blanket",
      locale: "en-AU",
    });

    expect(submission.delivery.status).toBe("buffered_offline");
    expect(submission.event.offlineSequence).toBe("1");
    expect(agent.getSnapshot().degradedMode).toBe("offline_buffering");
    expect(agent.getSnapshot().offlineBufferSize).toBe(1);

    const replay = await agent.flushBufferedEvents();

    expect(replay.delivered).toHaveLength(1);
    expect(replay.delivered[0]?.eventId).toBe(submission.event.eventId);
    expect(replay.delivered[0]?.offlineSequence).toBe("1");
    expect(replay.pending).toHaveLength(0);
    expect(agent.getSnapshot().offlineBufferSize).toBe(0);
    expect(agent.getSnapshot().degradedMode).toBe("online");
  });

  it("triggers emergency fallback immediately without waiting for AI or backend success", async () => {
    const transport = createScriptedTransport([{ type: "unavailable", reason: "edge ai down" }]);
    const agent = createNoraDeviceAgent({
      assignment: {
        deviceId: "device_ward_a_101_b",
        wardId: "ward_a",
        roomId: "room_101",
        bedId: "bed_b",
      },
      transport,
      now: () => new Date("2026-04-16T02:05:00.000Z"),
    });

    const emergency = await agent.triggerEmergencyButton({ reason: "patient_pressed_red_button" });

    expect(emergency.fallback.triggered).toBe(true);
    expect(emergency.fallback.requiresLocalEscalation).toBe(true);
    expect(emergency.delivery.status).toBe("buffered_offline");
    expect(agent.getSnapshot().emergencyFallbackActive).toBe(true);
    expect(agent.getSnapshot().degradedMode).toBe("emergency_local_fallback");
  });

  it("emits degraded health events when AI connectivity is unavailable", async () => {
    const agent = createNoraDeviceAgent({
      assignment: {
        deviceId: "device_ward_a_101_b",
        wardId: "ward_a",
        roomId: "room_101",
        bedId: "bed_b",
      },
      transport: createScriptedTransport([{ type: "accepted" }]),
      aiConnectivity: "unavailable",
      bridgeConnectivity: "degraded",
      now: () => new Date("2026-04-16T02:10:00.000Z"),
    });

    const healthEvent = await agent.emitHealthEvent();

    expect(healthEvent.status).toBe("degraded");
    expect(healthEvent.aiConnectivity).toBe("unavailable");
    expect(healthEvent.bridgeConnectivity).toBe("degraded");
    expect(healthEvent.offlineBufferSize).toBe(0);
  });
});
