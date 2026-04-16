import {
  InMemoryBufferedEventStore,
  createNoraDeviceAgent,
  createScriptedTransport,
} from "@nora/nora-agent";
import type { DeviceAssignment, DeviceSnapshot } from "@nora/nora-agent";
import { createHeartbeat, createProbe, evaluateWatchdog } from "@nora/watchdog";
import type {
  WatchdogAction,
  WatchdogHeartbeat,
  WatchdogObservation,
  WatchdogStatus,
} from "@nora/watchdog";

export type DemoScenarioName =
  | "offline-recovery"
  | "emergency-only"
  | "kiosk-freeze"
  | "agent-heartbeat-loss"
  | "buffer-pressure";

export type SimulatorWatchdogStatus = WatchdogStatus | null;

export type SimulatorTimelineEntry = {
  kind:
    | "buffered"
    | "buffer_replayed"
    | "health_event"
    | "emergency_fallback"
    | "watchdog_action"
    | "degraded_entered"
    | "recovery";
  at: string;
  detail: string;
  component?: "device_agent" | "bedside_ui";
  requiresLocalEscalation?: true;
};

export type DemoScenarioResult = {
  scenario: DemoScenarioName;
  assignment: DeviceAssignment;
  timeline: SimulatorTimelineEntry[];
  finalSnapshot: DeviceSnapshot;
  watchdogStatus: SimulatorWatchdogStatus;
};

export type RunDemoScenarioOptions = {
  scenario: DemoScenarioName;
  assignment: DeviceAssignment;
};

export async function runDemoScenario(options: RunDemoScenarioOptions): Promise<DemoScenarioResult> {
  const timestamps = [
    "2026-04-16T03:00:00.000Z",
    "2026-04-16T03:00:01.000Z",
    "2026-04-16T03:00:02.000Z",
    "2026-04-16T03:00:03.000Z",
    "2026-04-16T03:00:04.000Z",
    "2026-04-16T03:00:05.000Z",
    "2026-04-16T03:00:06.000Z",
    "2026-04-16T03:00:07.000Z",
    "2026-04-16T03:00:08.000Z",
    "2026-04-16T03:00:09.000Z",
    "2026-04-16T03:00:10.000Z",
  ];
  let index = 0;

  const currentTimestamp = (): string => {
    const nextIndex = Math.min(index++, timestamps.length - 1);
    const next = timestamps[nextIndex];
    if (!next) {
      throw new Error("Simulator timestamp sequence exhausted");
    }

    return next;
  };

  const transportScript =
    options.scenario === "offline-recovery"
      ? [
          { type: "unavailable", reason: "ward uplink unavailable" } as const,
          { type: "unavailable", reason: "edge safety unavailable" } as const,
          { type: "unavailable", reason: "bridge unavailable" } as const,
          { type: "accepted", reference: "recovered_delivery_1" } as const,
          { type: "accepted", reference: "recovered_delivery_2" } as const,
          { type: "accepted", reference: "recovered_delivery_3" } as const,
        ]
      : options.scenario === "buffer-pressure"
        ? [
            { type: "unavailable", reason: "ward uplink unavailable" } as const,
            { type: "unavailable", reason: "ward uplink unavailable" } as const,
            { type: "unavailable", reason: "ward uplink unavailable" } as const,
          ]
        : [{ type: "unavailable", reason: "bridge unavailable" } as const];

  const agent = createNoraDeviceAgent({
    assignment: options.assignment,
    eventStore: new InMemoryBufferedEventStore(),
    transport: createScriptedTransport(transportScript),
    now: () => new Date(currentTimestamp()),
  });

  const timeline: SimulatorTimelineEntry[] = [];
  let watchdogStatus: SimulatorWatchdogStatus = null;

  if (options.scenario === "offline-recovery") {
    const blanket = await agent.captureTextInput({
      rawText: "I need another blanket",
      locale: "en-AU",
      metadata: { scenario: options.scenario },
    });
    timeline.push({
      kind: "buffered",
      at: blanket.event.occurredAt,
      detail: `Buffered ${blanket.event.inputMode} event ${blanket.event.eventId} for ${options.assignment.deviceId}.`,
    });
    const water = await agent.captureTextInput({
      rawText: "I need some water",
      locale: "en-AU",
      metadata: { scenario: options.scenario },
    });
    timeline.push({
      kind: "buffered",
      at: water.event.occurredAt,
      detail: `Buffered follow-up request ${water.event.eventId} after repeated transport failure.`,
    });

    const emergency = await agent.triggerEmergencyButton({
      reason: "patient_pressed_red_button",
      locale: "en-AU",
      metadata: { scenario: options.scenario },
    });
    timeline.push({
      kind: "emergency_fallback",
      at: emergency.event.occurredAt,
      detail: `Emergency fallback triggered for ${options.assignment.bedId} while backend paths were unavailable.`,
      requiresLocalEscalation: true,
    });

    const replay = await agent.flushBufferedEvents();
    for (const event of replay.delivered) {
      timeline.push({
        kind: "buffer_replayed",
        at: event.occurredAt,
        detail: `Replayed buffered event ${event.eventId} with offline sequence ${event.offlineSequence ?? "n/a"}.`,
      });
    }

    await agent.clearEmergencyFallback("manual_operator_reset_after_delivery_confirmation");
  } else if (options.scenario === "emergency-only") {
    const emergency = await agent.triggerEmergencyButton({
      reason: "patient_pressed_red_button",
      locale: "en-AU",
      metadata: { scenario: options.scenario },
    });
    timeline.push({
      kind: "emergency_fallback",
      at: emergency.event.occurredAt,
      detail: `Emergency fallback triggered for ${options.assignment.bedId}.`,
      requiresLocalEscalation: true,
    });
  } else if (options.scenario === "buffer-pressure") {
    const requests = [
      "I need another blanket",
      "I need water",
      "Please help me sit up",
    ] as const;

    for (const request of requests) {
      const submission = await agent.captureTextInput({
        rawText: request,
        locale: "en-AU",
        metadata: { scenario: options.scenario },
      });
      timeline.push({
        kind: "buffered",
        at: submission.event.occurredAt,
        detail: `Buffered request ${submission.event.eventId} while the uplink remained unavailable.`,
      });
    }

    const degradedEvaluation = evaluateWatchdogCycle({
      now: currentTimestamp(),
      assignment: options.assignment,
      snapshot: agent.getSnapshot(),
      heartbeats: freshHeartbeats({
        assignment: options.assignment,
        now: currentTimestamp(),
        agentRestartCount: 0,
        bedsideUiRestartCount: 0,
      }),
      networkHealthy: false,
      transportHealthy: false,
      spoolHealthy: true,
      diskHealthy: true,
      previousStatus: watchdogStatus,
    });
    watchdogStatus = degradedEvaluation.status;
    timeline.push(...degradedEvaluation.timeline);
  } else if (options.scenario === "kiosk-freeze") {
    const recoveringEvaluation = evaluateWatchdogCycle({
      now: currentTimestamp(),
      assignment: options.assignment,
      snapshot: agent.getSnapshot(),
      heartbeats: [
        staleHeartbeat(options.assignment, "device_agent", "agent-main", "2026-04-16T03:00:04.000Z", 0),
        staleHeartbeat(
          options.assignment,
          "bedside_ui",
          "chromium-kiosk-1",
          "2026-04-16T02:59:50.000Z",
          0,
        ),
      ],
      networkHealthy: true,
      transportHealthy: true,
      spoolHealthy: true,
      diskHealthy: true,
      previousStatus: watchdogStatus,
    });
    watchdogStatus = recoveringEvaluation.status;
    timeline.push(...recoveringEvaluation.timeline);

    const healthyEvaluation = evaluateWatchdogCycle({
      now: currentTimestamp(),
      assignment: options.assignment,
      snapshot: agent.getSnapshot(),
      heartbeats: freshHeartbeats({
        assignment: options.assignment,
        now: currentTimestamp(),
        agentRestartCount: 0,
        bedsideUiRestartCount: 1,
      }),
      networkHealthy: true,
      transportHealthy: true,
      spoolHealthy: true,
      diskHealthy: true,
      previousStatus: watchdogStatus,
    });
    watchdogStatus = healthyEvaluation.status;
    timeline.push(...healthyEvaluation.timeline);
  } else if (options.scenario === "agent-heartbeat-loss") {
    const recoveringEvaluation = evaluateWatchdogCycle({
      now: currentTimestamp(),
      assignment: options.assignment,
      snapshot: agent.getSnapshot(),
      heartbeats: [
        staleHeartbeat(options.assignment, "device_agent", "agent-main", "2026-04-16T02:59:45.000Z", 0),
        staleHeartbeat(
          options.assignment,
          "bedside_ui",
          "chromium-kiosk-1",
          "2026-04-16T03:00:04.000Z",
          0,
        ),
      ],
      networkHealthy: true,
      transportHealthy: true,
      spoolHealthy: true,
      diskHealthy: true,
      previousStatus: watchdogStatus,
    });
    watchdogStatus = recoveringEvaluation.status;
    timeline.push(...recoveringEvaluation.timeline);

    const degradedEvaluation = evaluateWatchdogCycle({
      now: currentTimestamp(),
      assignment: options.assignment,
      snapshot: agent.getSnapshot(),
      heartbeats: [
        staleHeartbeat(options.assignment, "device_agent", "agent-main", "2026-04-16T02:59:35.000Z", 2),
        staleHeartbeat(
          options.assignment,
          "bedside_ui",
          "chromium-kiosk-1",
          "2026-04-16T03:00:05.000Z",
          0,
        ),
      ],
      networkHealthy: true,
      transportHealthy: true,
      spoolHealthy: true,
      diskHealthy: true,
      previousStatus: watchdogStatus,
    });
    watchdogStatus = degradedEvaluation.status;
    timeline.push(...degradedEvaluation.timeline);
  }

  const healthEvent = await agent.emitHealthEvent();
  timeline.push({
    kind: "health_event",
    at: healthEvent.occurredAt,
    detail: `Health status ${healthEvent.status} with buffer size ${healthEvent.offlineBufferSize}.`,
  });

  return {
    scenario: options.scenario,
    assignment: options.assignment,
    timeline,
    finalSnapshot: agent.getSnapshot(),
    watchdogStatus,
  };
}

function staleHeartbeat(
  assignment: DeviceAssignment,
  component: "device_agent" | "bedside_ui",
  componentInstanceId: string,
  lastSeenAt: string,
  restartCount: number,
): WatchdogHeartbeat {
  return createHeartbeat({
    component,
    componentInstanceId,
    deviceId: assignment.deviceId,
    assignment,
    emittedAt: lastSeenAt,
    timeoutMs: 4_000,
    restartCount,
    restartLimit: 2,
    detail:
      component === "device_agent" ? "device agent heartbeat stale" : "bedside UI heartbeat stale",
  });
}

function freshHeartbeats(input: {
  assignment: DeviceAssignment;
  now: string;
  agentRestartCount: number;
  bedsideUiRestartCount: number;
}): WatchdogHeartbeat[] {
  return [
    createHeartbeat({
      component: "device_agent",
      componentInstanceId: "agent-main",
      deviceId: input.assignment.deviceId,
      assignment: input.assignment,
      emittedAt: input.now,
      timeoutMs: 4_000,
      restartCount: input.agentRestartCount,
      restartLimit: 2,
      detail: "device agent heartbeat healthy",
    }),
    createHeartbeat({
      component: "bedside_ui",
      componentInstanceId: "chromium-kiosk-1",
      deviceId: input.assignment.deviceId,
      assignment: input.assignment,
      emittedAt: input.now,
      timeoutMs: 4_000,
      restartCount: input.bedsideUiRestartCount,
      restartLimit: 2,
      detail: "bedside UI heartbeat healthy",
    }),
  ];
}

function evaluateWatchdogCycle(input: {
  now: string;
  assignment: DeviceAssignment;
  snapshot: DeviceSnapshot;
  heartbeats: WatchdogHeartbeat[];
  networkHealthy: boolean;
  transportHealthy: boolean;
  spoolHealthy: boolean;
  diskHealthy: boolean;
  previousStatus: SimulatorWatchdogStatus;
}): {
  status: WatchdogStatus;
  timeline: SimulatorTimelineEntry[];
} {
  const observation: WatchdogObservation = {
    deviceId: input.assignment.deviceId,
    assignment: input.assignment,
    deviceSnapshot: input.snapshot,
    bufferHighWatermark: 2,
    heartbeats: input.heartbeats,
    probes: [
      createProbe({
        probe: "network",
        checkedAt: input.now,
        healthy: input.networkHealthy,
        detail: input.networkHealthy ? "uplink reachable" : "uplink unavailable",
      }),
      createProbe({
        probe: "transport",
        checkedAt: input.now,
        healthy: input.transportHealthy,
        detail: input.transportHealthy ? "transport delivery healthy" : "transport delivery unhealthy",
      }),
      createProbe({
        probe: "spool",
        checkedAt: input.now,
        healthy: input.spoolHealthy,
        detail: input.spoolHealthy ? "spool writable" : "spool inaccessible",
      }),
      createProbe({
        probe: "disk",
        checkedAt: input.now,
        healthy: input.diskHealthy,
        detail: input.diskHealthy ? "disk below threshold" : "disk pressure high",
      }),
    ],
  };

  const evaluation = evaluateWatchdog({
    now: input.now,
    observation,
    ...(input.previousStatus ? { previousStatus: input.previousStatus } : {}),
  });

  return {
    status: evaluation.status,
    timeline: evaluation.actions.map((action) => createWatchdogTimelineEntry(input.now, action)),
  };
}

function createWatchdogTimelineEntry(
  at: string,
  action: WatchdogAction,
): SimulatorTimelineEntry {
  switch (action.kind) {
    case "restart_component":
      return {
        kind: "watchdog_action",
        at,
        detail: `Watchdog restarting ${
          action.component === "bedside_ui" ? "bedside UI" : "device agent"
        }: ${action.reason}`,
        component: action.component,
      };
    case "enter_degraded_mode":
      return {
        kind: "degraded_entered",
        at,
        detail: `Watchdog entered ${action.degradedMode}: ${action.reason}`,
      };
    case "emit_device_health":
      return {
        kind: action.status === "healthy" ? "recovery" : "health_event",
        at,
        detail: `Watchdog health event ${action.status}: ${action.reason}`,
      };
    case "raise_operator_alert":
      return {
        kind: "watchdog_action",
        at,
        detail: `Operator alert raised: ${action.reason}`,
      };
    case "request_system_reboot":
      return {
        kind: "watchdog_action",
        at,
        detail: `Supervised reboot requested: ${action.reason}`,
      };
    case "none":
      return {
        kind: "recovery",
        at,
        detail: action.reason,
      };
  }
}
