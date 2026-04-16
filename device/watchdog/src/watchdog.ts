import type { DeviceHealthEvent, DeviceSnapshot } from "@nora/nora-agent";

import type {
  EvaluateWatchdogInput,
  WatchdogAction,
  WatchdogComponent,
  WatchdogEvaluation,
  WatchdogHeartbeat,
  WatchdogProbeKind,
} from "./types.js";

function toMillis(value: string): number {
  const parsed = Date.parse(value);
  if (Number.isNaN(parsed)) {
    throw new Error(`Invalid ISO timestamp: ${value}`);
  }

  return parsed;
}

function isRestartBudgetAvailable(heartbeat: WatchdogHeartbeat | undefined): boolean {
  return heartbeat ? heartbeat.restartCount < heartbeat.restartLimit : false;
}

function findHeartbeat(
  input: EvaluateWatchdogInput,
  component: WatchdogComponent,
): WatchdogHeartbeat | undefined {
  return input.observation.heartbeats.find((heartbeat) => heartbeat.component === component);
}

function inferDegradedMode(
  snapshot: DeviceSnapshot,
  failingProbes: WatchdogProbeKind[],
  bufferPressure: boolean,
): DeviceSnapshot["degradedMode"] {
  if (snapshot.emergencyFallbackActive) {
    return "emergency_local_fallback";
  }

  if (
    bufferPressure ||
    failingProbes.includes("network") ||
    failingProbes.includes("spool") ||
    snapshot.offlineBufferSize > 0
  ) {
    return "offline_buffering";
  }

  if (snapshot.aiConnectivity !== "available") {
    return "edge_ai_degraded";
  }

  if (snapshot.bridgeConnectivity !== "available") {
    return "bridge_degraded";
  }

  return snapshot.degradedMode === "online" ? "offline_buffering" : snapshot.degradedMode;
}

function createAlert(reason: string): WatchdogAction {
  return {
    kind: "raise_operator_alert",
    reason,
  };
}

function createHealthEvent(
  status: DeviceHealthEvent["status"],
  reason: string,
): WatchdogAction {
  return {
    kind: "emit_device_health",
    status,
    reason,
  };
}

export function evaluateWatchdog(input: EvaluateWatchdogInput): WatchdogEvaluation {
  const nowMillis = toMillis(input.now);
  const staleHeartbeats = input.observation.heartbeats
    .filter((heartbeat) => nowMillis - toMillis(heartbeat.lastSeenAt) > heartbeat.timeoutMs)
    .map((heartbeat) => heartbeat.component);
  const failingProbes = input.observation.probes
    .filter((probe) => !probe.healthy)
    .map((probe) => probe.probe);
  const bufferPressure =
    input.observation.deviceSnapshot.offlineBufferSize >= input.observation.bufferHighWatermark;
  const staleAgent = staleHeartbeats.includes("device_agent");
  const staleBedsideUi = staleHeartbeats.includes("bedside_ui");
  const spoolUnsafe = failingProbes.includes("spool") || failingProbes.includes("disk");
  const networkUnavailable = failingProbes.includes("network");
  const transportUnavailable = failingProbes.includes("transport");
  const agentHeartbeat = findHeartbeat(input, "device_agent");
  const bedsideUiHeartbeat = findHeartbeat(input, "bedside_ui");
  const restartLimitExceeded =
    (staleAgent && !isRestartBudgetAvailable(agentHeartbeat)) ||
    (staleBedsideUi && !isRestartBudgetAvailable(bedsideUiHeartbeat));
  const degradedMode = inferDegradedMode(
    input.observation.deviceSnapshot,
    failingProbes,
    bufferPressure,
  );

  if (input.observation.maintenanceMode) {
    return {
      status: "maintenance",
      emergencyPathPreserved: true,
      staleHeartbeats,
      failingProbes,
      actions: [createHealthEvent("maintenance", "Watchdog suppressed during maintenance mode.")],
      summary: "Maintenance mode enabled; watchdog restart actions are suppressed.",
    };
  }

  if (restartLimitExceeded || spoolUnsafe || bufferPressure) {
    const reasons: string[] = [];
    if (restartLimitExceeded) {
      reasons.push("restart threshold exceeded");
    }
    if (spoolUnsafe) {
      reasons.push("local spool or disk probe unhealthy");
    }
    if (bufferPressure) {
      reasons.push("offline buffer high-watermark exceeded");
    }

    return {
      status: "degraded",
      emergencyPathPreserved: true,
      staleHeartbeats,
      failingProbes,
      actions: [
        {
          kind: "enter_degraded_mode",
          degradedMode,
          reason: `Watchdog entered degraded mode because ${reasons.join(", ")}.`,
        },
        createAlert(
          `Operator intervention required for ${input.observation.deviceId}: ${reasons.join(", ")}.`,
        ),
        createHealthEvent(
          bufferPressure || networkUnavailable || transportUnavailable ? "offline" : "degraded",
          `Watchdog degraded ${input.observation.deviceId} because ${reasons.join(", ")}.`,
        ),
        {
          kind: "request_system_reboot",
          reason:
            "Repeated local failures exceed watchdog recovery budget; request supervised reboot.",
        },
      ],
      summary: `Degraded mode enforced for ${input.observation.deviceId} because ${reasons.join(", ")}.`,
    };
  }

  if (staleHeartbeats.length > 0) {
    const restartActions: WatchdogAction[] = staleHeartbeats.map((component) => ({
      kind: "restart_component",
      component,
      reason:
        component === "device_agent"
          ? "Agent heartbeat missed while spool remains accessible."
          : "Bedside UI heartbeat missed while device agent remains available.",
    }));

    return {
      status: "recovering",
      emergencyPathPreserved: true,
      staleHeartbeats,
      failingProbes,
      actions: [
        ...restartActions,
        createHealthEvent(
          "recovering",
          `Watchdog restarting ${staleHeartbeats.join(" and ")} after missed heartbeat.`,
        ),
      ],
      summary: `Watchdog initiated targeted recovery for ${staleHeartbeats.join(" and ")} heartbeat loss.`,
    };
  }

  if (networkUnavailable || transportUnavailable) {
    return {
      status: "degraded",
      emergencyPathPreserved: true,
      staleHeartbeats,
      failingProbes,
      actions: [
        {
          kind: "enter_degraded_mode",
          degradedMode,
          reason: networkUnavailable
            ? "Upstream network reachability failed; preserve buffering and visible degraded mode."
            : "Upstream transport health failed; preserve buffering and visible degraded mode.",
        },
        createAlert(
          `${networkUnavailable ? "Network reachability" : "Transport delivery"} failed for ${input.observation.deviceId}; preserve buffering and emergency fallback.`,
        ),
        createHealthEvent(
          input.observation.deviceSnapshot.offlineBufferSize > 0 ? "offline" : "degraded",
          networkUnavailable ? "Network probe unhealthy." : "Transport probe unhealthy.",
        ),
      ],
      summary: "Connectivity degraded; watchdog preserved offline buffering and visible degraded mode.",
    };
  }

  if (input.previousStatus === "degraded") {
    return {
      status: "recovering",
      emergencyPathPreserved: true,
      staleHeartbeats,
      failingProbes,
      actions: [
        createHealthEvent(
          "recovering",
          "All watchdog probes recovered after a degraded interval; continue post-recovery monitoring.",
        ),
      ],
      summary: "All probes recovered after degraded mode; watchdog remains in recovery observation.",
    };
  }

  if (input.previousStatus === "recovering") {
    return {
      status: "healthy",
      emergencyPathPreserved: true,
      staleHeartbeats,
      failingProbes,
      actions: [createHealthEvent("healthy", "Watchdog recovery complete; all probes healthy.")],
      summary: "Watchdog recovery complete; all probes healthy.",
    };
  }

  return {
    status: "healthy",
    emergencyPathPreserved: true,
    staleHeartbeats,
    failingProbes,
    actions: [{ kind: "none", reason: "All watchdog heartbeats and probes are healthy." }],
    summary: "All watchdog heartbeats and probes are healthy.",
  };
}
