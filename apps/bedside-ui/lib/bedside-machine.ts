import {
  resolveMessageTemplate,
  responseClasses,
  type TemplateKey,
} from "@nora/message-catalog";

import type {
  ApprovedResponseClass,
  BedsideAssignment,
  BedsideRequestCategory,
  BedsideSubmissionInput,
  BedsideSubmissionResult,
  BedsideTranslationSource,
  BedsideTranslationStatus,
  DeviceMode,
  InteractionState,
  ZoneKey,
} from "./bedside-types";
import type { TaskPriority } from "../../../services/workflow/src/types";

export const approvedResponseClasses: ApprovedResponseClass[] = responseClasses;

export const bedsideInteractionStates: InteractionState[] = [
  "idle",
  "listening",
  "submitting",
  "request_received",
  "nurse_notified",
  "confirmed",
  "staff_on_the_way",
  "in_progress",
  "request_completed",
  "emergency_escalated",
  "offline_buffered",
  "degraded_mode",
];

export const bedsidePhysicalControls = [
  {
    control: "Short press",
    behavior: "Begin request capture or arm the bedside microphone path.",
    ledTone: "soft white or blue",
    audioCue: "single ready chime",
  },
  {
    control: "Second short press",
    behavior: "End capture and submit the request to the workflow path.",
    ledTone: "amber pulse while sending",
    audioCue: "send chime",
  },
  {
    control: "Long press emergency",
    behavior: "Latch the local emergency path immediately without waiting on AI or transport.",
    ledTone: "red flash",
    audioCue: "continuous emergency alarm until cleared by staff",
  },
] as const;

export type ApiAcceptedResponse = {
  bedsideRequestId?: string;
  nurseTaskId?: string;
  zone: ZoneKey;
  requestCategory?: BedsideRequestCategory;
  priority: TaskPriority;
  responseClass: ApprovedResponseClass;
  templateKey: TemplateKey;
  displayText: string;
  speechText?: string | null;
  translatedEnglishText?: string;
  sourceLanguage?: string;
  translationStatus?: BedsideTranslationStatus;
  translationSource?: BedsideTranslationSource;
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
      metadata?: Record<string, unknown> & {
        translatedEnglishText?: string;
        sourceLanguage?: string;
        translationStatus?: BedsideSubmissionInput["translationStatus"];
      };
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
    case "REQUEST_RECEIVED":
      return "request_received";
    case "NURSE_NOTIFIED":
    case "INTERPRETER_REQUESTED":
    case "REDIRECT_TO_STAFF":
      return "nurse_notified";
    case "REQUEST_CONFIRMED":
      return "confirmed";
    case "STAFF_ON_THE_WAY":
      return "staff_on_the_way";
    case "REQUEST_IN_PROGRESS":
      return "in_progress";
    case "REQUEST_COMPLETED":
      return "request_completed";
    case "EMERGENCY_ESCALATED":
      return "emergency_escalated";
    case "REQUEST_NOT_UNDERSTOOD":
      return "listening";
    case "DEGRADED_MODE":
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
    interactionState: resolveInteractionState(input.responseClass, "online"),
    deviceMode:
      input.responseClass === "EMERGENCY_ESCALATED"
        ? "emergency_local_fallback"
        : "online",
    responseClass: input.responseClass,
    templateKey: input.templateKey,
    displayText: input.displayText,
    ...(typeof input.speechText === "string"
      ? { speechText: input.speechText }
      : {}),
    zone: input.zone,
    requestCategory: input.requestCategory ?? "unknown",
    priority: input.priority,
    note:
      input.responseClass === "EMERGENCY_ESCALATED"
        ? "Emergency escalation stays visible immediately and does not depend on open-ended dialogue."
        : "Patient-facing text is broker-approved and safety-gated before it is rendered.",
    correlationId: input.correlationId,
    ...(input.translatedEnglishText?.trim()
      ? {
          translatedEnglishText: input.translatedEnglishText.trim(),
        }
      : {}),
    ...(input.sourceLanguage?.trim()
      ? {
          sourceLanguage: input.sourceLanguage.trim(),
        }
      : {}),
    ...(input.translationStatus
      ? {
          translationStatus: input.translationStatus,
        }
      : {}),
    ...(input.translationSource
      ? {
          translationSource: input.translationSource,
        }
      : {}),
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
  locale?: string;
  translatedEnglishText?: string;
  sourceLanguage?: string;
  translationStatus?: BedsideTranslationStatus;
  translationSource?: BedsideTranslationSource;
}): BedsideSubmissionResult {
  const locale = options.locale ?? "en-AU";
  if (options.isEmergencyIntent) {
    const message = resolveMessageTemplate({
      responseClass: "EMERGENCY_ESCALATED",
      locale,
    });
    return {
      source: "local_fallback",
      interactionState: "emergency_escalated",
      deviceMode: "emergency_local_fallback",
      responseClass: "EMERGENCY_ESCALATED",
      templateKey: message.templateKey,
      displayText: message.displayText,
      ...(message.speechText ? { speechText: message.speechText } : {}),
      zone: "red",
      requestCategory: "unknown",
      priority: "p1_critical",
      note: options.reason,
      correlationId: options.correlationId,
      ...(options.translatedEnglishText?.trim()
        ? {
            translatedEnglishText: options.translatedEnglishText.trim(),
          }
        : {}),
      ...(options.sourceLanguage?.trim()
        ? {
            sourceLanguage: options.sourceLanguage.trim(),
          }
        : {}),
      ...(options.translationStatus
        ? {
            translationStatus: options.translationStatus,
          }
        : {}),
      ...(options.translationSource
        ? {
            translationSource: options.translationSource,
          }
        : {}),
    };
  }

  const degradedMode =
    options.failureMode === "edge_ai_degraded" ||
    options.failureMode === "bridge_degraded"
      ? options.failureMode
      : "offline_buffering";
  const degradedMessage = resolveMessageTemplate({
    responseClass: "DEGRADED_MODE",
    templateKey:
      degradedMode === "offline_buffering"
        ? "system.degraded.buffering"
        : "system.degraded.default",
    locale,
  });

  return {
    source: "local_fallback",
    interactionState:
      degradedMode === "offline_buffering" ? "offline_buffered" : "degraded_mode",
    deviceMode: degradedMode,
    responseClass: "DEGRADED_MODE",
    templateKey: degradedMessage.templateKey,
    displayText: degradedMessage.displayText,
    ...(degradedMessage.speechText
      ? {
          speechText: degradedMessage.speechText,
        }
      : {}),
    zone: "amber",
    requestCategory: "unknown",
    priority: "p2_urgent",
    note: options.reason,
    correlationId: options.correlationId,
    ...(options.translatedEnglishText?.trim()
      ? {
          translatedEnglishText: options.translatedEnglishText.trim(),
        }
      : {}),
    ...(options.sourceLanguage?.trim()
      ? {
          sourceLanguage: options.sourceLanguage.trim(),
        }
      : {}),
    ...(options.translationStatus
      ? {
          translationStatus: options.translationStatus,
        }
      : {}),
    ...(options.translationSource
      ? {
          translationSource: options.translationSource,
        }
      : {}),
  };
}

export function buildUnrecognizedSubmission(options: {
  correlationId: string;
  locale?: string;
  reason: string;
}): BedsideSubmissionResult {
  const message = resolveMessageTemplate({
    responseClass: "REQUEST_NOT_UNDERSTOOD",
    locale: options.locale ?? "en-AU",
  });

  return {
    source: "local_fallback",
    interactionState: "listening",
    deviceMode: "online",
    responseClass: "REQUEST_NOT_UNDERSTOOD",
    templateKey: message.templateKey,
    displayText: message.displayText,
    ...(message.speechText
      ? {
          speechText: message.speechText,
        }
      : {}),
    zone: "amber",
    requestCategory: "unknown",
    priority: "p3_routine",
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
  const fallbackRawText =
    options.input.isEmergencyIntent ||
    options.input.inputMode === "emergency_button" ||
    options.input.inputMode === "hardware_button"
      ? "Emergency button pressed."
      : undefined;
  const rawText = options.input.rawText || fallbackRawText;
  const translationMetadata =
    !options.input.isEmergencyIntent &&
    options.input.inputMode !== "emergency_button" &&
    options.input.inputMode !== "hardware_button"
      ? {
          ...(options.input.translatedEnglishText?.trim()
            ? {
                translatedEnglishText: options.input.translatedEnglishText.trim(),
              }
            : {}),
          ...(options.input.sourceLanguage?.trim()
            ? {
                sourceLanguage: options.input.sourceLanguage.trim(),
              }
            : {}),
          ...(options.input.translationStatus
            ? {
                translationStatus: options.input.translationStatus,
              }
            : {}),
          ...(options.input.translationSource
            ? {
                translationSource: options.input.translationSource,
              }
            : {}),
        }
      : {};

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
        ...(rawText
          ? {
              rawText,
            }
          : {}),
        locale: options.input.locale,
        isEmergencyIntent: options.input.isEmergencyIntent,
        metadata: {
          ...translationMetadata,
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
