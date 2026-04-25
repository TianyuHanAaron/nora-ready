import type { ResponseClass, TemplateKey } from "@nora/message-catalog";
import type {
  RequestCategory,
  TaskPriority,
} from "../../../services/workflow/src/types";

import type { ScenarioPack } from "./scenario-pack";

export type ApprovedResponseClass = ResponseClass;
export type BedsideTranslationStatus = "ready" | "pending" | "unavailable";
export type BedsideTranslationSource = "preview" | "submit_fallback" | "none";

export type InteractionState =
  | "idle"
  | "listening"
  | "submitting"
  | "request_received"
  | "nurse_notified"
  | "confirmed"
  | "staff_on_the_way"
  | "in_progress"
  | "request_completed"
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
export type BedsideRequestCategory = RequestCategory;

export type BedsideAssignment = {
  deviceId: string;
  deviceSerialNumber: string;
  wardId: string;
  roomId: string;
  bedId: string;
};

export type BedsideSubmissionInput = {
  rawText: string;
  translatedEnglishText?: string;
  sourceLanguage?: string;
  translationStatus?: BedsideTranslationStatus;
  translationSource?: BedsideTranslationSource;
  locale: string;
  inputMode: "touch" | "text" | "voice" | "hardware_button" | "emergency_button";
  isEmergencyIntent: boolean;
  metadata?: Record<string, unknown>;
};

export type BedsideSubmissionResult = {
  source: "live_api" | "local_fallback";
  interactionState: InteractionState;
  deviceMode: DeviceMode;
  responseClass: ApprovedResponseClass;
  templateKey: TemplateKey;
  displayText: string;
  speechText?: string | null;
  zone: ZoneKey;
  requestCategory?: BedsideRequestCategory;
  priority: TaskPriority;
  note: string;
  correlationId: string;
  translatedEnglishText?: string;
  sourceLanguage?: string;
  translationStatus?: BedsideTranslationStatus;
  translationSource?: BedsideTranslationSource;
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
