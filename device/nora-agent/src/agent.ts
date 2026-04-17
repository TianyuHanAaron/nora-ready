import { resolveMessageTemplate } from "@nora/message-catalog";

import { createDeterministicId } from "./ids.js";
import { InMemoryBufferedEventStore } from "./event-store.js";
import type {
  ApprovedPatientAnnouncement,
  AuditEvent,
  BedsideInputEvent,
  BufferedEnvelope,
  DeviceHealthEvent,
  DeviceSnapshot,
  NoraDeviceAgent,
  NoraDeviceAgentOptions,
  SubmissionResult,
  EmergencyResult,
} from "./types.js";

const DEFAULT_SCHEMA_VERSION = "0.1.0";

export function createNoraDeviceAgent(options: NoraDeviceAgentOptions): NoraDeviceAgent {
  const now = options.now ?? (() => new Date());
  const eventStore = options.eventStore ?? new InMemoryBufferedEventStore();

  const state: DeviceSnapshot = {
    assignment: options.assignment,
    registered: false,
    degradedMode: inferBaseDegradedMode(
      options.aiConnectivity ?? "available",
      options.bridgeConnectivity ?? "available",
    ),
    offlineBufferSize: 0,
    emergencyFallbackActive: false,
    powerStatus: options.powerStatus ?? "poe",
    networkStatus: "online",
    aiConnectivity: options.aiConnectivity ?? "available",
    bridgeConnectivity: options.bridgeConnectivity ?? "available",
  };

  async function registerIdentity() {
    state.registered = true;
    return state.assignment;
  }

  async function captureTextInput(input: { rawText: string; locale: string; metadata?: Record<string, unknown> }): Promise<SubmissionResult> {
    return submitInput({
      inputMode: "text",
      rawText: input.rawText,
      locale: input.locale,
      isEmergencyIntent: false,
      metadata: {
        ...input.metadata,
        captureChannel: "text_placeholder",
      },
    });
  }

  async function captureAudioPlaceholder(input: {
    locale: string;
    transcriptPlaceholder?: string;
    clipReference?: string;
    metadata?: Record<string, unknown>;
  }): Promise<SubmissionResult> {
    const metadata: Record<string, unknown> = {
      ...(input.metadata ?? {}),
      audioMode: "placeholder_only",
    };

    if (input.clipReference) {
      metadata.clipReference = input.clipReference;
    }

    return submitInput({
      inputMode: "voice",
      locale: input.locale,
      isEmergencyIntent: false,
      ...(input.transcriptPlaceholder ? { rawText: input.transcriptPlaceholder } : {}),
      metadata,
    });
  }

  async function captureHardwareButton(input: {
    label: string;
    locale?: string;
    metadata?: Record<string, unknown>;
  }): Promise<SubmissionResult> {
    return submitInput({
      inputMode: "hardware_button",
      rawText: input.label,
      locale: input.locale ?? "en-AU",
      isEmergencyIntent: false,
      metadata: {
        ...input.metadata,
        buttonType: input.label,
      },
    });
  }

  async function triggerEmergencyButton(input: {
    reason: string;
    locale?: string;
    metadata?: Record<string, unknown>;
  }): Promise<EmergencyResult> {
    state.emergencyFallbackActive = true;
    state.degradedMode = "emergency_local_fallback";

    const submission = await submitInput({
      inputMode: "emergency_button",
      rawText: input.reason,
      locale: input.locale ?? "en-AU",
      isEmergencyIntent: true,
      metadata: {
        ...input.metadata,
        localFallbackTriggered: true,
      },
    });

    return {
      ...submission,
      fallback: {
        triggered: true,
        requiresLocalEscalation: true,
        alarmChannel: "physical_button",
      },
    };
  }

  async function clearEmergencyFallback(_reason: string): Promise<DeviceSnapshot> {
    state.emergencyFallbackActive = false;
    state.degradedMode = state.offlineBufferSize > 0
      ? "offline_buffering"
      : inferBaseDegradedMode(state.aiConnectivity, state.bridgeConnectivity);

    return getSnapshot();
  }

  async function flushBufferedEvents() {
    const envelopes = await eventStore.list();
    const delivered: BedsideInputEvent[] = [];
    const auditTrail: AuditEvent[] = [];

    for (const envelope of envelopes) {
      const outcome = await options.transport.deliver(envelope.event);
      if (outcome.type === "accepted") {
        delivered.push(envelope.event);
        auditTrail.push(
          createAuditEvent({
            action: "offline_replay",
            correlationId: envelope.event.correlationId,
            occurredAt: now().toISOString(),
            summary: `Replayed buffered bedside event ${envelope.event.eventId}.`,
            subjectId: envelope.event.eventId,
            outcome: "success",
            safetyImpact: envelope.event.isEmergencyIntent ? "red" : "amber",
            metadata: {
              offlineSequence: envelope.event.offlineSequence,
              transportReference: outcome.reference,
            },
          }),
        );
        await eventStore.remove(envelope.event.eventId);
      } else {
        const nextEnvelope: BufferedEnvelope = {
          ...envelope,
          attemptCount: envelope.attemptCount + 1,
        };
        await eventStore.update(nextEnvelope);
        auditTrail.push(
          createAuditEvent({
            action: "offline_replay",
            correlationId: envelope.event.correlationId,
            occurredAt: now().toISOString(),
            summary: `Replay retry still pending for ${envelope.event.eventId}.`,
            subjectId: envelope.event.eventId,
            outcome: "retrying",
            safetyImpact: envelope.event.isEmergencyIntent ? "red" : "amber",
            metadata: {
              reason: outcome.reason,
              attemptCount: nextEnvelope.attemptCount,
            },
          }),
        );
      }
    }

    const pending = (await eventStore.list()).map((entry) => entry.event);
    state.offlineBufferSize = pending.length;
    state.networkStatus = pending.length > 0 ? "offline" : "online";
    if (!state.emergencyFallbackActive) {
      state.degradedMode = pending.length > 0 ? "offline_buffering" : inferBaseDegradedMode(state.aiConnectivity, state.bridgeConnectivity);
    }

    return {
      delivered,
      pending,
      auditTrail,
    };
  }

  async function emitHealthEvent(): Promise<DeviceHealthEvent> {
    const healthTime = now().toISOString();
    const pending = await eventStore.list();
    state.offlineBufferSize = pending.length;
    state.networkStatus = pending.length > 0 ? "offline" : state.networkStatus === "offline" ? "online" : state.networkStatus;
    state.lastHealthEventAt = healthTime;

    return {
      deviceHealthEventId: createDeterministicId("health", now()),
      deviceId: state.assignment.deviceId,
      correlationId: createDeterministicId("corr", now()),
      occurredAt: healthTime,
      wardId: state.assignment.wardId,
      roomId: state.assignment.roomId,
      bedId: state.assignment.bedId,
      status: deriveHealthStatus(state),
      powerStatus: state.powerStatus,
      networkStatus: state.networkStatus,
      aiConnectivity: state.aiConnectivity,
      bridgeConnectivity: state.bridgeConnectivity,
      offlineBufferSize: state.offlineBufferSize,
    };
  }

  function getSnapshot(): DeviceSnapshot {
    return { ...state, assignment: { ...state.assignment } };
  }

  async function submitInput(input: {
    inputMode: BedsideInputEvent["inputMode"];
    rawText?: string;
    locale: string;
    isEmergencyIntent: boolean;
    metadata?: Record<string, unknown>;
  }): Promise<SubmissionResult> {
    if (!state.registered) {
      await registerIdentity();
    }

    const eventTime = now();
    const event: BedsideInputEvent = {
      eventId: createDeterministicId("input", eventTime),
      schemaVersion: options.schemaVersion ?? DEFAULT_SCHEMA_VERSION,
      occurredAt: eventTime.toISOString(),
      correlationId: createDeterministicId("corr", eventTime),
      source: state.assignment,
      inputMode: input.inputMode,
      locale: input.locale,
      isEmergencyIntent: input.isEmergencyIntent,
      ...(input.rawText ? { rawText: input.rawText } : {}),
      ...(input.metadata ? { metadata: input.metadata } : {}),
    };

    const deliveryAttempt = await options.transport.deliver(event);
    const auditTrail: AuditEvent[] = [
      createAuditEvent({
        action: "input_captured",
        correlationId: event.correlationId,
        occurredAt: event.occurredAt,
        summary: `Captured bedside ${event.inputMode} input for ${state.assignment.deviceId}.`,
        subjectId: event.eventId,
        outcome: "success",
        safetyImpact: event.isEmergencyIntent ? "red" : "none",
        metadata: {
          locale: event.locale,
          emergency: event.isEmergencyIntent,
          rawTextPresent: Boolean(event.rawText),
        },
      }),
    ];

    if (deliveryAttempt.type === "accepted") {
      state.lastDeliveryAt = event.occurredAt;
      if (!state.emergencyFallbackActive) {
        state.degradedMode = inferBaseDegradedMode(state.aiConnectivity, state.bridgeConnectivity);
      }
      state.networkStatus = "online";
      const patientAnnouncement = createApprovedAnnouncement({
        correlationId: event.correlationId,
        occurredAt: now().toISOString(),
        locale: event.locale,
        responseClass: resolveAcceptedResponseClass(event, state),
      });

      return {
        event,
        delivery: {
          status: "accepted",
          transportReference: deliveryAttempt.reference ?? event.eventId,
        },
        patientAnnouncement,
        auditTrail,
      };
    }

    const pending = await eventStore.list();
    event.offlineSequence = String(pending.length + 1);
    const envelope: BufferedEnvelope = {
      event,
      attemptCount: 1,
      firstBufferedAt: event.occurredAt,
    };
    await eventStore.add(envelope);
    state.offlineBufferSize = pending.length + 1;
    state.networkStatus = "offline";
    if (!state.emergencyFallbackActive) {
      state.degradedMode = "offline_buffering";
    }

    auditTrail.push(
      createAuditEvent({
        action: event.isEmergencyIntent ? "degraded_mode" : "degraded_mode",
        correlationId: event.correlationId,
        occurredAt: now().toISOString(),
        summary: event.isEmergencyIntent
          ? `Emergency event ${event.eventId} buffered while local fallback remains active.`
          : `Buffered bedside event ${event.eventId} because transport is unavailable.`,
        subjectId: event.eventId,
        outcome: event.isEmergencyIntent ? "degraded" : "retrying",
        safetyImpact: event.isEmergencyIntent ? "red" : "amber",
        metadata: {
          reason: deliveryAttempt.reason,
          offlineSequence: event.offlineSequence,
          degradedMode: state.degradedMode,
        },
      }),
    );

    const patientAnnouncement = createApprovedAnnouncement({
      correlationId: event.correlationId,
      occurredAt: now().toISOString(),
      locale: event.locale,
      responseClass: event.isEmergencyIntent ? "EMERGENCY_ESCALATED" : "DEGRADED_MODE",
      ...(event.isEmergencyIntent
        ? {}
        : {
            templateKey: "system.degraded.buffering",
          }),
    });

    return {
      event,
      delivery: {
        status: "buffered_offline",
        reason: deliveryAttempt.reason,
      },
      patientAnnouncement,
      auditTrail,
    };
  }

  return {
    registerIdentity,
    captureTextInput,
    captureAudioPlaceholder,
    captureHardwareButton,
    triggerEmergencyButton,
    clearEmergencyFallback,
    flushBufferedEvents,
    emitHealthEvent,
    getSnapshot,
  };
}

function resolveAcceptedResponseClass(
  event: BedsideInputEvent,
  snapshot: DeviceSnapshot,
) {
  if (event.isEmergencyIntent || snapshot.emergencyFallbackActive) {
    return "EMERGENCY_ESCALATED" as const;
  }

  if (
    snapshot.aiConnectivity !== "available" ||
    snapshot.bridgeConnectivity !== "available"
  ) {
    return "DEGRADED_MODE" as const;
  }

  return "REQUEST_RECEIVED" as const;
}

function createApprovedAnnouncement(options: {
  correlationId: string;
  occurredAt: string;
  locale: string;
  responseClass: "REQUEST_RECEIVED" | "DEGRADED_MODE" | "EMERGENCY_ESCALATED";
  templateKey?: "system.degraded.buffering";
}): ApprovedPatientAnnouncement {
  const message = resolveMessageTemplate({
    responseClass: options.responseClass,
    ...(options.templateKey
      ? {
          templateKey: options.templateKey,
        }
      : {}),
    locale: options.locale,
  });

  return {
    patientAnnouncementId: createDeterministicId(
      "announcement",
      new Date(options.occurredAt),
    ),
    correlationId: options.correlationId,
    occurredAt: options.occurredAt,
    responseClass: message.responseClass,
    templateKey: message.templateKey,
    displayText: message.displayText,
    ...(message.speechText ? { speechText: message.speechText } : {}),
    announcementState: resolveAnnouncementState(message.responseClass, message.templateKey),
    feedback: resolveFeedbackHint(message.responseClass, message.templateKey),
  };
}

function resolveAnnouncementState(
  responseClass: ApprovedPatientAnnouncement["responseClass"],
  templateKey: ApprovedPatientAnnouncement["templateKey"],
): ApprovedPatientAnnouncement["announcementState"] {
  if (responseClass === "EMERGENCY_ESCALATED") {
    return "emergency_escalated";
  }

  if (
    responseClass === "DEGRADED_MODE" &&
    templateKey === "system.degraded.buffering"
  ) {
    return "offline_buffered";
  }

  if (responseClass === "DEGRADED_MODE") {
    return "degraded_mode";
  }

  return "request_received";
}

function resolveFeedbackHint(
  responseClass: ApprovedPatientAnnouncement["responseClass"],
  _templateKey: ApprovedPatientAnnouncement["templateKey"],
): ApprovedPatientAnnouncement["feedback"] {
  if (responseClass === "EMERGENCY_ESCALATED") {
    return {
      ledState: "emergency",
      audioCue: "emergency_alarm",
    };
  }

  if (responseClass === "DEGRADED_MODE") {
    return {
      ledState: "degraded",
      audioCue: "degraded_tone",
    };
  }

  return {
    ledState: "request_received",
    audioCue: "request_received_chime",
  };
}

function createAuditEvent(input: {
  action: AuditEvent["action"];
  correlationId: string;
  occurredAt: string;
  summary: string;
  subjectId: string;
  outcome: AuditEvent["outcome"];
  safetyImpact: AuditEvent["safetyImpact"];
  metadata?: Record<string, unknown>;
}): AuditEvent {
  return {
    auditEventId: createDeterministicId("audit", new Date(input.occurredAt)),
    correlationId: input.correlationId,
    occurredAt: input.occurredAt,
    actor: {
      type: "device",
      id: "nora-agent",
    },
    action: input.action,
    subject: {
      type: "BedsideInputEvent",
      id: input.subjectId,
    },
    outcome: input.outcome,
    summary: input.summary,
    safetyImpact: input.safetyImpact,
    ...(input.metadata ? { metadata: input.metadata } : {}),
  };
}

function inferBaseDegradedMode(
  aiConnectivity: DeviceHealthEvent["aiConnectivity"],
  bridgeConnectivity: DeviceHealthEvent["bridgeConnectivity"],
): DeviceSnapshot["degradedMode"] {
  if (aiConnectivity !== "available") {
    return "edge_ai_degraded";
  }

  if (bridgeConnectivity !== "available") {
    return "bridge_degraded";
  }

  return "online";
}

function deriveHealthStatus(state: DeviceSnapshot): DeviceHealthEvent["status"] {
  if (state.networkStatus === "offline" && state.offlineBufferSize > 0) {
    return state.emergencyFallbackActive ? "degraded" : "offline";
  }

  if (
    state.degradedMode !== "online" ||
    state.aiConnectivity !== "available" ||
    state.bridgeConnectivity !== "available"
  ) {
    return "degraded";
  }

  return "healthy";
}
