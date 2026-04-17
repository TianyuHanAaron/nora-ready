import type { ResponseClass, TemplateKey } from "@nora/message-catalog";

export type DeviceAssignment = {
  deviceId: string;
  wardId: string;
  roomId: string;
  bedId: string;
};

export type BedsideInputEvent = {
  eventId: string;
  schemaVersion: string;
  occurredAt: string;
  correlationId: string;
  source: DeviceAssignment;
  inputMode: "touch" | "text" | "voice" | "emergency_button" | "hardware_button";
  rawText?: string;
  locale: string;
  isEmergencyIntent: boolean;
  offlineSequence?: string;
  metadata?: Record<string, unknown>;
};

export type DeviceHealthEvent = {
  deviceHealthEventId: string;
  deviceId: string;
  correlationId: string;
  occurredAt: string;
  wardId: string;
  roomId: string;
  bedId: string;
  status: "healthy" | "degraded" | "offline" | "recovering" | "maintenance";
  powerStatus: "mains" | "poe" | "battery" | "unknown";
  networkStatus: "online" | "offline" | "degraded";
  aiConnectivity: "available" | "unavailable" | "degraded" | "not_configured";
  bridgeConnectivity: "available" | "unavailable" | "degraded" | "not_configured";
  offlineBufferSize: number;
};

export type AuditEvent = {
  auditEventId: string;
  correlationId: string;
  occurredAt: string;
  actor: {
    type: "patient" | "device" | "service" | "staff" | "admin" | "system";
    id: string;
  };
  action:
    | "input_captured"
    | "device_health_changed"
    | "error"
    | "degraded_mode"
    | "offline_replay";
  subject: {
    type: string;
    id: string;
  };
  outcome: "success" | "failure" | "blocked" | "replaced" | "retrying" | "degraded";
  summary: string;
  safetyImpact: "none" | "green" | "amber" | "red" | "security";
  metadata?: Record<string, unknown>;
};

export type BufferedEnvelope = {
  event: BedsideInputEvent;
  attemptCount: number;
  firstBufferedAt: string;
};

export type PatientAnnouncementState =
  | "request_received"
  | "degraded_mode"
  | "offline_buffered"
  | "emergency_escalated";

export type DeviceFeedbackHint = {
  ledState:
    | "idle"
    | "capture_ready"
    | "request_received"
    | "degraded"
    | "emergency";
  audioCue:
    | "none"
    | "ready_chime"
    | "request_received_chime"
    | "degraded_tone"
    | "emergency_alarm";
};

export type ApprovedPatientAnnouncement = {
  patientAnnouncementId: string;
  correlationId: string;
  occurredAt: string;
  responseClass: ResponseClass;
  templateKey: TemplateKey;
  displayText: string;
  speechText?: string;
  announcementState: PatientAnnouncementState;
  feedback: DeviceFeedbackHint;
};

export type DeviceTransportDelivery =
  | {
      status: "accepted";
      transportReference: string;
    }
  | {
      status: "buffered_offline";
      reason: string;
    };

export type DeliveryAttempt =
  | {
      type: "accepted";
      reference?: string;
    }
  | {
      type: "unavailable";
      reason: string;
    };

export type DeviceTransport = {
  deliver: (event: BedsideInputEvent) => Promise<DeliveryAttempt>;
};

export type BufferedEventStore = {
  add: (envelope: BufferedEnvelope) => Promise<void>;
  remove: (eventId: string) => Promise<void>;
  list: () => Promise<BufferedEnvelope[]>;
  update: (envelope: BufferedEnvelope) => Promise<void>;
};

export type DeviceSnapshot = {
  assignment: DeviceAssignment;
  registered: boolean;
  degradedMode:
    | "online"
    | "offline_buffering"
    | "edge_ai_degraded"
    | "bridge_degraded"
    | "emergency_local_fallback";
  offlineBufferSize: number;
  emergencyFallbackActive: boolean;
  lastDeliveryAt?: string;
  lastHealthEventAt?: string;
  powerStatus: DeviceHealthEvent["powerStatus"];
  networkStatus: DeviceHealthEvent["networkStatus"];
  aiConnectivity: DeviceHealthEvent["aiConnectivity"];
  bridgeConnectivity: DeviceHealthEvent["bridgeConnectivity"];
};

export type NoraDeviceAgentOptions = {
  assignment: DeviceAssignment;
  transport: DeviceTransport;
  eventStore?: BufferedEventStore;
  now?: () => Date;
  schemaVersion?: string;
  powerStatus?: DeviceHealthEvent["powerStatus"];
  aiConnectivity?: DeviceHealthEvent["aiConnectivity"];
  bridgeConnectivity?: DeviceHealthEvent["bridgeConnectivity"];
};

export type CaptureTextInput = {
  rawText: string;
  locale: string;
  metadata?: Record<string, unknown>;
};

export type CaptureAudioPlaceholderInput = {
  locale: string;
  transcriptPlaceholder?: string;
  clipReference?: string;
  metadata?: Record<string, unknown>;
};

export type HardwareButtonInput = {
  label: string;
  locale?: string;
  metadata?: Record<string, unknown>;
};

export type EmergencyTriggerInput = {
  reason: string;
  locale?: string;
  metadata?: Record<string, unknown>;
};

export type SubmissionResult = {
  event: BedsideInputEvent;
  delivery: DeviceTransportDelivery;
  patientAnnouncement: ApprovedPatientAnnouncement;
  auditTrail: AuditEvent[];
};

export type EmergencyResult = SubmissionResult & {
  fallback: {
    triggered: true;
    requiresLocalEscalation: true;
    alarmChannel: "physical_button" | "local_buzzer" | "nurse_call_relay_placeholder";
  };
};

export type FlushResult = {
  delivered: BedsideInputEvent[];
  pending: BedsideInputEvent[];
  auditTrail: AuditEvent[];
};

export type NoraDeviceAgent = {
  registerIdentity: () => Promise<DeviceAssignment>;
  captureTextInput: (input: CaptureTextInput) => Promise<SubmissionResult>;
  captureAudioPlaceholder: (input: CaptureAudioPlaceholderInput) => Promise<SubmissionResult>;
  captureHardwareButton: (input: HardwareButtonInput) => Promise<SubmissionResult>;
  triggerEmergencyButton: (input: EmergencyTriggerInput) => Promise<EmergencyResult>;
  clearEmergencyFallback: (reason: string) => Promise<DeviceSnapshot>;
  flushBufferedEvents: () => Promise<FlushResult>;
  emitHealthEvent: () => Promise<DeviceHealthEvent>;
  getSnapshot: () => DeviceSnapshot;
};
