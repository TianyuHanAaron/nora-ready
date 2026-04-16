import type { ScenarioPack } from "./scenario-pack";

export type ApprovedResponseClass =
  | "ACKNOWLEDGE_REQUEST"
  | "CONFIRM_TRANSLATION"
  | "ASK_ONE_CLARIFIER"
  | "NOTIFY_NURSE"
  | "REDIRECT_MEDICAL_QUESTION"
  | "EMERGENCY_ESCALATION"
  | "DEGRADED_MODE"
  | "NO_PATIENT_RESPONSE";

export type InteractionState =
  | "idle"
  | "capture_pending"
  | "submitting"
  | "acknowledged"
  | "nurse_notified"
  | "emergency_escalated"
  | "offline_buffered"
  | "degraded_mode";

export type DeviceMode =
  | "online"
  | "offline_buffering"
  | "edge_ai_degraded"
  | "bridge_degraded"
  | "emergency_local_fallback";

export type ZoneKey = "green" | "amber" | "red";

export type BedsideAssignment = {
  deviceId: string;
  deviceSerialNumber: string;
  wardId: string;
  roomId: string;
  bedId: string;
};

export type BedsideSubmissionInput = {
  rawText: string;
  locale: string;
  inputMode: "touch" | "text" | "voice" | "hardware_button" | "emergency_button";
  isEmergencyIntent: boolean;
  metadata?: Record<string, unknown>;
};

export type BedsideSubmissionResult = {
  source: "live_api" | "local_fallback";
  interactionState: InteractionState;
  deviceMode: DeviceMode;
  patientResponseClass: ApprovedResponseClass;
  patientMessage: string;
  zone: ZoneKey;
  priority: string;
  note: string;
  correlationId: string;
  bedsideRequestId?: string;
  nurseTaskId?: string;
};

export type BedsideLiveModel = {
  mode: "live";
  sourceLabel: string;
  sourceDetail: string;
  assignment: BedsideAssignment;
  defaultLocale: string;
  runtimeMode: "auto" | "live";
};

export type BedsideDemoModel = {
  mode: "demo";
  sourceLabel: string;
  sourceDetail: string;
  pack: ScenarioPack;
};

export type BedsidePageModel = BedsideLiveModel | BedsideDemoModel;
