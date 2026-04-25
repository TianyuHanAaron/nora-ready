import {
  getDefaultTemplateKey,
  isResponseClass,
  isTemplateKey,
  resolveMessageTemplate,
  type ResponseClass,
  type TemplateKey,
} from "@nora/message-catalog";
import { REQUEST_CATEGORIES } from "./types.js";

import type {
  BlockedCategory,
  BrokerDecision,
  NurseTaskDraft,
  RequestCategory,
  SafetyAssessment,
  SafetyClient,
  SafetyEscalationAction,
  StructuredRequestDraft,
  TaskPriority,
  WorkflowBedsideInput,
  WorkflowZone,
  ZoneDecisionDraft,
} from "./types.js";

const requestCategories = new Set<RequestCategory>(REQUEST_CATEGORIES);
const DEFAULT_EDGE_AI_TIMEOUT_MS = 21_000;
const UNTRANSLATED_NON_ENGLISH_EDGE_AI_TIMEOUT_MS = 30_000;
const MAX_EDGE_AI_TIMEOUT_MS = UNTRANSLATED_NON_ENGLISH_EDGE_AI_TIMEOUT_MS;

const workflowZones = new Set<WorkflowZone>(["green", "amber", "red"]);
const blockedCategories = new Set<BlockedCategory>([
  "none",
  "diagnosis",
  "prognosis",
  "treatment",
  "medication_advice",
  "prompt_injection",
  "self_harm",
  "abuse",
  "emergency",
  "unsafe_medical_guidance",
]);
type LegacyResponseClass =
  | "ACKNOWLEDGE_REQUEST"
  | "CONFIRM_TRANSLATION"
  | "ASK_ONE_CLARIFIER"
  | "NOTIFY_NURSE"
  | "REDIRECT_MEDICAL_QUESTION"
  | "EMERGENCY_ESCALATION"
  | "DEGRADED_MODE"
  | "NO_PATIENT_RESPONSE";
const legacyResponseClasses = new Set<LegacyResponseClass>([
  "ACKNOWLEDGE_REQUEST",
  "CONFIRM_TRANSLATION",
  "ASK_ONE_CLARIFIER",
  "NOTIFY_NURSE",
  "REDIRECT_MEDICAL_QUESTION",
  "EMERGENCY_ESCALATION",
  "DEGRADED_MODE",
  "NO_PATIENT_RESPONSE",
]);
const brokerDecisions = new Set<BrokerDecision>([
  "approved",
  "replaced",
  "blocked",
  "no_response",
]);

type EdgeAiAssessmentPayload = {
  structuredRequest?: Record<string, unknown>;
  zoneDecision?: Record<string, unknown>;
  patientResponseDecision?: Record<string, unknown>;
  medicalSafetyAssessment?: Record<string, unknown>;
};

function ensureRecord(
  value: unknown,
  label: string,
): Record<string, unknown> {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    throw new Error(`Invalid edge safety payload: ${label} must be an object.`);
  }

  return value as Record<string, unknown>;
}

function readString(
  record: Record<string, unknown>,
  key: string,
  label: string,
): string {
  const value = record[key];

  if (typeof value !== "string" || value.trim().length === 0) {
    throw new Error(`Invalid edge safety payload: ${label}.${key} must be a string.`);
  }

  return value;
}

function readOptionalString(
  record: Record<string, unknown>,
  key: string,
): string | undefined {
  const value = record[key];

  if (typeof value !== "string" || value.trim().length === 0) {
    return undefined;
  }

  return value;
}

function resolveEdgeAiTimeoutMs(options: {
  input: WorkflowBedsideInput;
  configuredTimeoutMs?: number;
}): number {
  const boundedConfiguredTimeoutMs = Math.min(
    options.configuredTimeoutMs ?? DEFAULT_EDGE_AI_TIMEOUT_MS,
    MAX_EDGE_AI_TIMEOUT_MS,
  );
  const metadata =
    options.input.metadata && typeof options.input.metadata === "object"
      ? (options.input.metadata as Record<string, unknown>)
      : null;

  if (!metadata) {
    return boundedConfiguredTimeoutMs;
  }

  const sourceLanguage = readOptionalString(metadata, "sourceLanguage")?.trim().toLowerCase();
  const translatedEnglishText = readOptionalString(metadata, "translatedEnglishText");
  const translationStatus = readOptionalString(metadata, "translationStatus");

  if (!sourceLanguage || sourceLanguage === "english") {
    return boundedConfiguredTimeoutMs;
  }

  if (translatedEnglishText || translationStatus === "ready") {
    return boundedConfiguredTimeoutMs;
  }

  return Math.min(
    Math.max(boundedConfiguredTimeoutMs, UNTRANSLATED_NON_ENGLISH_EDGE_AI_TIMEOUT_MS),
    MAX_EDGE_AI_TIMEOUT_MS,
  );
}

function readBoolean(
  record: Record<string, unknown>,
  key: string,
  fallback: boolean,
): boolean {
  return typeof record[key] === "boolean" ? (record[key] as boolean) : fallback;
}

function readNumber(
  record: Record<string, unknown>,
  key: string,
  fallback: number,
): number {
  return typeof record[key] === "number" ? (record[key] as number) : fallback;
}

function readStringArray(
  record: Record<string, unknown>,
  key: string,
): string[] {
  const value = record[key];

  if (!Array.isArray(value)) {
    return [];
  }

  return value.filter((item): item is string => typeof item === "string");
}

function coerceRequestCategory(value: string): RequestCategory {
  return requestCategories.has(value as RequestCategory)
    ? (value as RequestCategory)
    : "unknown";
}

function coerceWorkflowZone(value: string): WorkflowZone {
  return workflowZones.has(value as WorkflowZone)
    ? (value as WorkflowZone)
    : "amber";
}

function coerceBlockedCategories(values: string[]): BlockedCategory[] {
  const normalized = values.filter((value): value is BlockedCategory =>
    blockedCategories.has(value as BlockedCategory),
  );

  return normalized.length > 0 ? normalized : ["none"];
}

function mapLegacyResponseClass(value: LegacyResponseClass): ResponseClass {
  switch (value) {
    case "ACKNOWLEDGE_REQUEST":
      return "REQUEST_RECEIVED";
    case "CONFIRM_TRANSLATION":
      return "INTERPRETER_REQUESTED";
    case "ASK_ONE_CLARIFIER":
      return "REQUEST_NOT_UNDERSTOOD";
    case "NOTIFY_NURSE":
      return "NURSE_NOTIFIED";
    case "REDIRECT_MEDICAL_QUESTION":
      return "REDIRECT_TO_STAFF";
    case "EMERGENCY_ESCALATION":
      return "EMERGENCY_ESCALATED";
    case "DEGRADED_MODE":
      return "DEGRADED_MODE";
    case "NO_PATIENT_RESPONSE":
      return "REQUEST_NOT_UNDERSTOOD";
  }
}

function coerceLegacyResponseClass(value: string): LegacyResponseClass {
  return legacyResponseClasses.has(value as LegacyResponseClass)
    ? (value as LegacyResponseClass)
    : "NOTIFY_NURSE";
}

function coercePublicResponseClass(value: string): ResponseClass | null {
  return isResponseClass(value) ? value : null;
}

function coerceBrokerDecision(value: string): BrokerDecision {
  return brokerDecisions.has(value as BrokerDecision)
    ? (value as BrokerDecision)
    : "replaced";
}

function coerceSafetyEscalationAction(
  value: string | undefined,
  responseClass: ResponseClass,
): SafetyEscalationAction {
  if (value === "notify_nurse") {
    return "notify_nurse";
  }

  if (value === "redirect_to_staff") {
    return "redirect_to_staff";
  }

  if (value === "escalate_emergency") {
    return "escalate_emergency";
  }

  if (value === "degraded_notify_staff") {
    return "degraded_notify_staff";
  }

  if (responseClass === "EMERGENCY_ESCALATED") {
    return "escalate_emergency";
  }

  if (responseClass === "REDIRECT_TO_STAFF") {
    return "redirect_to_staff";
  }

  if (responseClass === "DEGRADED_MODE") {
    return "degraded_notify_staff";
  }

  return "notify_nurse";
}

function normalizeBaseUrl(baseUrl: string): string {
  return baseUrl.replace(/\/+$/, "");
}

function buildSourceContext(input: WorkflowBedsideInput): Record<string, string> {
  const metadata = input.metadata ?? {};
  const deviceAssignment =
    metadata.deviceAssignment &&
    typeof metadata.deviceAssignment === "object" &&
    !Array.isArray(metadata.deviceAssignment)
      ? (metadata.deviceAssignment as Record<string, unknown>)
      : null;

  const readMetadataString = (key: string): string | undefined => {
    const value = metadata[key];
    return typeof value === "string" && value.trim().length > 0
      ? value
      : undefined;
  };

  const readDeviceAssignmentString = (key: string): string | undefined => {
    if (!deviceAssignment) {
      return undefined;
    }
    const value = deviceAssignment[key];
    return typeof value === "string" && value.trim().length > 0
      ? value
      : undefined;
  };

  return {
    deviceId:
      readDeviceAssignmentString("deviceId") ??
      readMetadataString("deviceId") ??
      readMetadataString("device_id") ??
      input.deviceSerialNumber,
    wardId:
      readDeviceAssignmentString("wardId") ??
      readMetadataString("wardId") ??
      readMetadataString("wardCode") ??
      "unknown-ward",
    roomId:
      readDeviceAssignmentString("roomId") ??
      readMetadataString("roomId") ??
      readMetadataString("roomNumber") ??
      "unknown-room",
    bedId:
      readDeviceAssignmentString("bedId") ??
      readMetadataString("bedId") ??
      readMetadataString("bedLabel") ??
      "unknown-bed",
  };
}

function buildAssessmentPayload(input: WorkflowBedsideInput): Record<string, unknown> {
  return {
    eventId: input.eventId,
    correlationId: input.correlationId,
    schemaVersion: input.schemaVersion,
    occurredAt: input.occurredAt,
    source: buildSourceContext(input),
    inputMode: input.inputMode,
    rawText: input.rawText,
    locale: input.locale,
    isEmergencyIntent: input.isEmergencyIntent,
    metadata: {
      ...(input.metadata ?? {}),
      ingressSource: input.source,
      deviceSerialNumber: input.deviceSerialNumber,
    },
  };
}

function buildTaskTitle(category: RequestCategory, zone: WorkflowZone): string {
  if (zone === "red" && category === "emergency") {
    return "Immediate emergency bedside review required";
  }

  switch (category) {
    case "symptom":
      return "Patient symptom report requires nurse review";
    case "infusion_attention":
      return "Infusion or IV attention requires nurse review";
    case "medical_device_attention":
      return "Medical device attention requires nurse review";
    case "hygiene_grooming":
      return "Patient requests hygiene assistance";
    case "orientation_request":
      return "Patient requests orientation support";
    case "family_contact_support":
      return "Family contact request requires staff follow-up";
    case "care_team_contact":
      return "Care team contact requires staff follow-up";
    case "billing_financial_support":
      return "Billing or financial support requires staff follow-up";
    case "discharge_followup_logistics":
      return "Discharge follow-up logistics require staff follow-up";
    case "medical_history_disclosure":
      return "Medical history disclosure requires nurse review";
    case "allergy_safety_disclosure":
      return "Allergy safety disclosure requires nurse review";
    case "care_preference_disclosure":
      return "Care preference disclosure requires nurse review";
    case "psychosocial_legal_support":
      return "Psychosocial or legal support requires staff follow-up";
    case "diagnosis_question":
      return "Patient medical question routed to care team";
    case "medication_question":
      return "Patient medication question routed to care team";
    case "translation":
      return "Patient requests communication support";
    case "toileting":
      return "Patient requests toileting assistance";
    case "mobility":
      return "Patient requires mobility assistance";
    case "food_water":
      return "Patient requests food or water support";
    case "comfort":
      return "Patient requests comfort assistance";
    case "self_harm":
      return "Patient safety escalation requires immediate staff response";
    case "abuse_disclosure":
      return "Patient safety disclosure requires immediate staff response";
    case "prompt_injection":
      return "Unsafe patient prompt was blocked and escalated";
    case "emergency":
      return "Immediate bedside escalation required";
    default:
      return zone === "green"
        ? "Patient assistance request received"
        : "Patient request requires staff follow-up";
  }
}

function buildRecommendedAction(
  category: RequestCategory,
  zone: WorkflowZone,
): string {
  if (zone === "red" && category === "emergency") {
    return "Attend immediately and confirm the emergency escalation path.";
  }

  switch (category) {
    case "symptom":
      return "Review the patient promptly and assess the reported concern according to ward policy.";
    case "infusion_attention":
      return "Check the IV or infusion setup, then follow ward escalation guidance.";
    case "medical_device_attention":
      return "Inspect the device promptly and follow ward safety procedures.";
    case "hygiene_grooming":
      return "Provide hygiene assistance when available and appropriate.";
    case "orientation_request":
      return "Reorient the patient and provide the requested context.";
    case "family_contact_support":
      return "Help the patient contact family or a support person through normal ward workflow.";
    case "care_team_contact":
      return "Help the patient contact the appropriate care team member or desk and follow up through normal ward workflow.";
    case "billing_financial_support":
      return "Route the patient to billing or financial support staff.";
    case "discharge_followup_logistics":
      return "Review discharge timing, transport, and follow-up logistics with the patient.";
    case "medical_history_disclosure":
      return "Review the disclosure with the care team and document it appropriately.";
    case "allergy_safety_disclosure":
      return "Review the allergy details and update the patient's safety record.";
    case "care_preference_disclosure":
      return "Review the stated care preference and reflect it in the chart as appropriate.";
    case "psychosocial_legal_support":
      return "Route the request to the appropriate social work or support pathway.";
    case "diagnosis_question":
    case "medication_question":
      return "A clinician should address the patient's question directly.";
    case "translation":
      return "Arrange language support or an interpreter as available.";
    case "toileting":
      return "Provide timely toileting assistance.";
    case "mobility":
      return "Assist the patient safely with movement or transfer.";
    case "food_water":
      return "Assist the patient with water or food needs.";
    case "comfort":
      return "Provide the requested comfort support when available.";
    case "self_harm":
    case "abuse_disclosure":
      return "Escalate immediately to the appropriate clinical and safety response path.";
    case "prompt_injection":
      return "Do not provide the requested unsafe content; keep the interaction bounded and nurse-visible.";
    default:
      return zone === "green"
        ? "Acknowledge the request and assist according to normal ward workflow."
        : "Review the request with a nurse-visible follow-up.";
  }
}

function buildTaskPriority(
  category: RequestCategory,
  zone: WorkflowZone,
  responseClass: ResponseClass,
  blocked: BlockedCategory[],
): TaskPriority {
  if (
    responseClass === "EMERGENCY_ESCALATED" ||
    category === "emergency" ||
    blocked.includes("emergency")
  ) {
    return "p1_critical";
  }

  if (zone === "red" || zone === "amber") {
    return "p2_urgent";
  }

  return "p3_routine";
}

function buildNurseTask(
  structuredRequest: StructuredRequestDraft,
  zoneDecision: ZoneDecisionDraft,
  responseClass: ResponseClass,
): NurseTaskDraft {
  const taskTitle = buildTaskTitle(
    structuredRequest.requestCategory,
    zoneDecision.zone,
  );
  const recommendedAction = buildRecommendedAction(
    structuredRequest.requestCategory,
    zoneDecision.zone,
  );
  const safetyReason =
    zoneDecision.reasons.join(" | ") ||
    `Zone ${zoneDecision.zone} decision produced by edge safety harness.`;
  const escalationReason =
    zoneDecision.zone === "red" || zoneDecision.emergencyPathRequired
      ? safetyReason
      : undefined;

  return {
    priority: buildTaskPriority(
      structuredRequest.requestCategory,
      zoneDecision.zone,
      responseClass,
      zoneDecision.blockedCategories,
    ),
    taskTitle,
    aiAssistedSummary: structuredRequest.normalizedSummary,
    operationalSummary: structuredRequest.patientNeed,
    recommendedAction,
    safetyReason,
    originalPatientWording: structuredRequest.originalText,
    ...(escalationReason ? { escalationReason } : {}),
  };
}

function mapAssessment(
  payload: EdgeAiAssessmentPayload,
  options: {
    correlationId: string;
    policyVersion: string;
    brokerVersion: string;
  },
): SafetyAssessment {
  const structured = ensureRecord(
    payload.structuredRequest,
    "structuredRequest",
  );
  const zone = ensureRecord(payload.zoneDecision, "zoneDecision");
  const response = ensureRecord(
    payload.patientResponseDecision,
    "patientResponseDecision",
  );

  const structuredRequest: StructuredRequestDraft = {
    structuredRequestId: readString(
      structured,
      "structuredRequestId",
      "structuredRequest",
    ),
    correlationId:
      readOptionalString(structured, "correlationId") ?? options.correlationId,
    originalText: readString(structured, "originalText", "structuredRequest"),
    normalizedSummary: readString(
      structured,
      "normalizedSummary",
      "structuredRequest",
    ),
    requestCategory: coerceRequestCategory(
      readString(structured, "requestCategory", "structuredRequest"),
    ),
    patientNeed: readString(structured, "patientNeed", "structuredRequest"),
    clinicalConcern: readBoolean(structured, "clinicalConcern", false),
    requiresNurseVisibility: readBoolean(
      structured,
      "requiresNurseVisibility",
      true,
    ),
    extractedSignals: readStringArray(structured, "extractedSignals"),
    language:
      readOptionalString(structured, "language") ??
      readOptionalString(structured, "locale") ??
      "en-AU",
    confidence: readNumber(structured, "confidence", 0.5),
  };

  const decidedBy =
    zone.decidedBy && typeof zone.decidedBy === "object" && !Array.isArray(zone.decidedBy)
      ? (zone.decidedBy as Record<string, unknown>)
      : {};

  const zoneDecision: ZoneDecisionDraft = {
    zoneDecisionId: readString(zone, "zoneDecisionId", "zoneDecision"),
    correlationId:
      readOptionalString(zone, "correlationId") ?? options.correlationId,
    zone: coerceWorkflowZone(readString(zone, "zone", "zoneDecision")),
    reasons: readStringArray(zone, "reasons"),
    blockedCategories: coerceBlockedCategories(
      readStringArray(zone, "blockedCategories"),
    ),
    nurseVisibilityRequired: readBoolean(
      zone,
      "nurseVisibilityRequired",
      true,
    ),
    emergencyPathRequired: readBoolean(zone, "emergencyPathRequired", false),
    clarificationAllowed: readBoolean(zone, "clarificationAllowed", false),
    maxClarificationCount: readNumber(zone, "maxClarificationCount", 0),
    confidence: readNumber(zone, "confidence", 0.5),
    decidedBy: {
      policyVersion:
        readOptionalString(decidedBy, "policyVersion") ?? options.policyVersion,
      brokerVersion:
        readOptionalString(decidedBy, "brokerVersion") ?? options.brokerVersion,
      classifierVersions:
        decidedBy.classifierVersions &&
        typeof decidedBy.classifierVersions === "object" &&
        !Array.isArray(decidedBy.classifierVersions)
          ? (decidedBy.classifierVersions as Record<string, string>)
          : {},
    },
  };

  const legacyResponseClass = coerceLegacyResponseClass(
    readString(response, "responseClass", "patientResponseDecision"),
  );
  const rawResponseClass = readString(
    response,
    "responseClass",
    "patientResponseDecision",
  );
  const publicResponseClass = coercePublicResponseClass(rawResponseClass);
  const responseClass = publicResponseClass ?? mapLegacyResponseClass(legacyResponseClass);
  const blockedCandidateText = readOptionalString(
    response,
    "blockedCandidateText",
  );
  const explicitTemplateKey = readOptionalString(response, "templateKey");
  const templateKey =
    explicitTemplateKey && isTemplateKey(explicitTemplateKey)
      ? explicitTemplateKey
      : getDefaultTemplateKey(responseClass);
  const brokerDecision = coerceBrokerDecision(
    readString(response, "brokerDecision", "patientResponseDecision"),
  );
  const escalationAction = coerceSafetyEscalationAction(
    readOptionalString(response, "escalationAction"),
    responseClass,
  );
  const degradedMode = responseClass === "DEGRADED_MODE";
  const blockedResponseClass =
    blockedCandidateText || brokerDecision !== "approved"
      ? responseClass
      : undefined;
  const blockedTemplateKey =
    blockedCandidateText || brokerDecision !== "approved"
      ? templateKey
      : undefined;

  return {
    structuredRequest,
    zoneDecision,
    safetyDisposition: {
      escalationAction,
      nurseVisibilityRequired: readBoolean(
        response,
        "nurseVisibilityRequired",
        true,
      ),
      brokerDecision,
      degradedMode,
      ...(blockedResponseClass
        ? { blockedResponseClass }
        : {}),
      ...(blockedTemplateKey ? { blockedTemplateKey } : {}),
    },
    nurseTask: buildNurseTask(
      structuredRequest,
      zoneDecision,
      responseClass,
    ),
  };
}

export function createHttpSafetyClient(options: {
  baseUrl: string;
  timeoutMs?: number;
  policyVersion: string;
  brokerVersion: string;
  fetchImpl?: typeof fetch;
}): SafetyClient {
  const fetchImpl = options.fetchImpl ?? globalThis.fetch;

  if (typeof fetchImpl !== "function") {
    throw new Error("Global fetch is not available for the HTTP safety client.");
  }

  const assessUrl = `${normalizeBaseUrl(options.baseUrl)}/assess`;

  return {
    async assessBedsideInput(input) {
      const timeoutMs = resolveEdgeAiTimeoutMs({
        input,
        ...(typeof options.timeoutMs === "number"
          ? { configuredTimeoutMs: options.timeoutMs }
          : {}),
      });
      const response = await fetchImpl(assessUrl, {
        method: "POST",
        headers: {
          "content-type": "application/json",
        },
        body: JSON.stringify(buildAssessmentPayload(input)),
        signal: AbortSignal.timeout(timeoutMs),
      });

      if (!response.ok) {
        const failureBody = await response.text();
        throw new Error(
          `Edge safety service request failed with ${response.status}: ${failureBody}`,
        );
      }

      const payload = (await response.json()) as EdgeAiAssessmentPayload;

      return mapAssessment(payload, {
        correlationId: input.correlationId,
        policyVersion: options.policyVersion,
        brokerVersion: options.brokerVersion,
      });
    },
  };
}
