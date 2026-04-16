import type { DeviceAssignment, DeviceHealthEvent, DeviceSnapshot } from "@nora/nora-agent";

export type WatchdogComponent = "bedside_ui" | "device_agent";
export type WatchdogProbeKind = "network" | "transport" | "spool" | "disk";
export type WatchdogStatus = "healthy" | "degraded" | "recovering" | "maintenance";

export type WatchdogHeartbeat = {
  component: WatchdogComponent;
  componentInstanceId: string;
  deviceId: string;
  assignment: DeviceAssignment;
  emittedAt: string;
  lastSeenAt: string;
  timeoutMs: number;
  restartCount: number;
  restartLimit: number;
  observedState: "starting" | "healthy" | "degraded";
  detail: string;
};

export type WatchdogProbe = {
  probe: WatchdogProbeKind;
  checkedAt: string;
  healthy: boolean;
  detail: string;
  observedBy: "watchdog";
};

export type WatchdogObservation = {
  deviceId: string;
  assignment: DeviceAssignment;
  deviceSnapshot: DeviceSnapshot;
  bufferHighWatermark: number;
  maintenanceMode?: boolean;
  heartbeats: WatchdogHeartbeat[];
  probes: WatchdogProbe[];
};

export type WatchdogAction =
  | {
      kind: "restart_component";
      component: WatchdogComponent;
      reason: string;
    }
  | {
      kind: "emit_device_health";
      status: DeviceHealthEvent["status"];
      reason: string;
    }
  | {
      kind: "raise_operator_alert";
      reason: string;
    }
  | {
      kind: "enter_degraded_mode";
      degradedMode: DeviceSnapshot["degradedMode"];
      reason: string;
    }
  | {
      kind: "request_system_reboot";
      reason: string;
    }
  | {
      kind: "none";
      reason: string;
    };

export type EvaluateWatchdogInput = {
  now: string;
  observation: WatchdogObservation;
  previousStatus?: WatchdogStatus;
};

export type WatchdogEvaluation = {
  status: WatchdogStatus;
  emergencyPathPreserved: true;
  staleHeartbeats: WatchdogComponent[];
  failingProbes: WatchdogProbeKind[];
  actions: WatchdogAction[];
  summary: string;
};
