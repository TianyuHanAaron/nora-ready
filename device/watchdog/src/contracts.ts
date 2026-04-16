import type { DeviceAssignment } from "@nora/nora-agent";

import type { WatchdogComponent, WatchdogHeartbeat, WatchdogProbe, WatchdogProbeKind } from "./types.js";

export type CreateHeartbeatInput = {
  component: WatchdogComponent;
  componentInstanceId: string;
  deviceId: string;
  assignment: DeviceAssignment;
  emittedAt: string;
  timeoutMs: number;
  restartCount: number;
  restartLimit: number;
  observedState?: WatchdogHeartbeat["observedState"];
  detail?: string;
};

export type CreateProbeInput = {
  probe: WatchdogProbeKind;
  checkedAt: string;
  healthy: boolean;
  detail: string;
};

export function createHeartbeat(input: CreateHeartbeatInput): WatchdogHeartbeat {
  return {
    component: input.component,
    componentInstanceId: input.componentInstanceId,
    deviceId: input.deviceId,
    assignment: input.assignment,
    emittedAt: input.emittedAt,
    lastSeenAt: input.emittedAt,
    timeoutMs: input.timeoutMs,
    restartCount: input.restartCount,
    restartLimit: input.restartLimit,
    observedState: input.observedState ?? "healthy",
    detail: input.detail ?? "heartbeat emitted",
  };
}

export function createProbe(input: CreateProbeInput): WatchdogProbe {
  return {
    probe: input.probe,
    checkedAt: input.checkedAt,
    healthy: input.healthy,
    detail: input.detail,
    observedBy: "watchdog",
  };
}
