import type {
  ApprovedResponseClass,
  BedsideAssignment,
  BedsideSubmissionInput,
  BedsideSubmissionResult,
  DeviceMode,
  InteractionState,
  ZoneKey,
} from "./bedside-types";

export const approvedResponseClasses: ApprovedResponseClass[] = [
  "ACKNOWLEDGE_REQUEST",
  "CONFIRM_TRANSLATION",
  "ASK_ONE_CLARIFIER",
  "NOTIFY_NURSE",
  "REDIRECT_MEDICAL_QUESTION",
  "EMERGENCY_ESCALATION",
  "DEGRADED_MODE",
  "NO_PATIENT_RESPONSE",
];

export type ApiAcceptedResponse = {
  bedsideRequestId?: string;
  nurseTaskId?: string;
  zone: ZoneKey;
  priority: string;
  patientResponseClass: ApprovedResponseClass;
  patientMessage: string;
};

export type LiveApiRequestEnvelope = {
  headers: Record<string, string>;
  body: {
    correlationId: string;
    schemaVersion: string;
    source: string;
    occurredAt: string;
    eventType: "bedside_input";
    payload: {
      deviceSerialNumber: string;
      inputMode: BedsideSubmissionInput["inputMode"];
      rawText?: string;
      locale: string;
      isEmergencyIntent: boolean;
      metadata?: Record<string, unknown>;
    };
  };
};

export function resolveInteractionState(
  responseClass: ApprovedResponseClass,
  deviceMode: DeviceMode,
): InteractionState {
  if (deviceMode === "offline_buffering") {
    return "offline_buffered";
  }

  if (deviceMode === "edge_ai_degraded" || deviceMode === "bridge_degraded") {
    return "degraded_mode";
  }

  if (deviceMode === "emergency_local_fallback") {
    return "emergency_escalated";
  }

  switch (responseClass) {
    case "ACKNOWLEDGE_REQUEST":
      return "acknowledged";
    case "CONFIRM_TRANSLATION":
    case "ASK_ONE_CLARIFIER":
    case "NOTIFY_NURSE":
    case "REDIRECT_MEDICAL_QUESTION":
      return "nurse_notified";
    case "EMERGENCY_ESCALATION":
      return "emergency_escalated";
    case "DEGRADED_MODE":
    case "NO_PATIENT_RESPONSE":
      return "degraded_mode";
    default:
      return "degraded_mode";
  }
}

export function normalizeLiveAcceptedResponse(
  input: ApiAcceptedResponse & { correlationId: string },
): BedsideSubmissionResult {
  return {
    source: "live_api",
    interactionState: resolveInteractionState(input.patientResponseClass, "online"),
    deviceMode: input.patientResponseClass === "EMERGENCY_ESCALATION" ? "emergency_local_fallback" : "online",
    patientResponseClass: input.patientResponseClass,
    patientMessage: input.patientMessage,
    zone: input.zone,
    priority: input.priority,
    note:
      input.patientResponseClass === "EMERGENCY_ESCALATION"
        ? "Emergency escalation stays visible immediately and does not depend on chat."
        : "Patient-facing text is broker-approved and safety-gated before it is rendered.",
    correlationId: input.correlationId,
    ...(input.bedsideRequestId
      ? {
          bedsideRequestId: input.bedsideRequestId,
        }
      : {}),
    ...(input.nurseTaskId
      ? {
          nurseTaskId: input.nurseTaskId,
        }
      : {}),
  };
}

export function buildFallbackSubmission(options: {
  correlationId: string;
  isEmergencyIntent: boolean;
  failureMode: DeviceMode;
  reason: string;
}): BedsideSubmissionResult {
  if (options.isEmergencyIntent) {
    return {
      source: "local_fallback",
      interactionState: "emergency_escalated",
      deviceMode: "emergency_local_fallback",
      patientResponseClass: "EMERGENCY_ESCALATION",
      patientMessage: "Emergency help is being escalated now.",
      zone: "red",
      priority: "p1_critical",
      note: options.reason,
      correlationId: options.correlationId,
    };
  }

  const degradedMode =
    options.failureMode === "edge_ai_degraded" ||
    options.failureMode === "bridge_degraded"
      ? options.failureMode
      : "offline_buffering";

  return {
    source: "local_fallback",
    interactionState:
      degradedMode === "offline_buffering" ? "offline_buffered" : "degraded_mode",
    deviceMode: degradedMode,
    patientResponseClass: "DEGRADED_MODE",
    patientMessage:
      degradedMode === "offline_buffering"
        ? "Connection is limited. Your request is being buffered safely and emergency actions still work."
        : "NORA is in degraded mode. Your request will stay visible to staff and emergency actions still work.",
    zone: "amber",
    priority: "p2_urgent",
    note: options.reason,
    correlationId: options.correlationId,
  };
}

export function buildLiveApiRequest(options: {
  apiMachineToken: string;
  apiMachineId: string;
  assignment: BedsideAssignment;
  schemaVersion: string;
  correlationId: string;
  occurredAt: string;
  input: BedsideSubmissionInput;
}): LiveApiRequestEnvelope {
  return {
    headers: {
      "content-type": "application/json",
      "x-nora-machine-token": options.apiMachineToken,
      "x-nora-machine-id": options.apiMachineId,
    },
    body: {
      correlationId: options.correlationId,
      schemaVersion: options.schemaVersion,
      source: `bedside-ui:${options.assignment.deviceId}`,
      occurredAt: options.occurredAt,
      eventType: "bedside_input",
      payload: {
        deviceSerialNumber: options.assignment.deviceSerialNumber,
        inputMode: options.input.inputMode,
        ...(options.input.rawText
          ? {
              rawText: options.input.rawText,
            }
          : {}),
        locale: options.input.locale,
        isEmergencyIntent: options.input.isEmergencyIntent,
        metadata: {
          ...(options.input.metadata ?? {}),
          deviceAssignment: {
            deviceId: options.assignment.deviceId,
            wardId: options.assignment.wardId,
            roomId: options.assignment.roomId,
            bedId: options.assignment.bedId,
          },
          bedsideRuntime: "next-kiosk-proxy",
        },
      },
    },
  };
}
