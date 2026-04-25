import type {
  RequestCategory,
  ResponseClass,
  TaskPriority,
  TemplateKey,
  WorkflowRequestState,
} from "@nora/workflow";
import type { SupportedLocale } from "@nora/message-catalog";

export type { RequestCategory, TaskPriority } from "@nora/workflow";

export const REQUEST_CATEGORIES = [
  "comfort",
  "food_water",
  "toileting",
  "mobility",
  "translation",
  "symptom",
  "infusion_attention",
  "medical_device_attention",
  "hygiene_grooming",
  "orientation_request",
  "family_contact_support",
  "care_team_contact",
  "billing_financial_support",
  "discharge_followup_logistics",
  "medical_history_disclosure",
  "allergy_safety_disclosure",
  "care_preference_disclosure",
  "psychosocial_legal_support",
  "emergency",
  "medication_question",
  "diagnosis_question",
  "self_harm",
  "abuse_disclosure",
  "prompt_injection",
  "unknown",
] as const satisfies readonly RequestCategory[];

export type Zone = "green" | "amber" | "red";
export const NURSE_TASK_STATUSES = [
  "new",
  "acknowledged",
  "in_progress",
  "escalated",
  "completed",
  "cancelled",
] as const;
export type NurseTaskStatus = (typeof NURSE_TASK_STATUSES)[number];
export const OPERATOR_ROLES = [
  "nurse",
  "ward_manager",
  "ops_admin",
  "integration_admin",
  "auditor",
] as const;
export type OperatorRole = (typeof OPERATOR_ROLES)[number];
export const OPERATOR_ACTOR_TYPES = ["staff", "admin"] as const;
export type OperatorActorType = (typeof OPERATOR_ACTOR_TYPES)[number];
export type MachineRole = "device_ingest" | "bridge_ingest" | "audit_ingest";

export type OperatorActor = {
  actorType: OperatorActorType;
  actorId: string;
  role: OperatorRole;
  organizationCode: string;
  wardCode: string | null;
  permissions: string[];
};

export type MachineActor = {
  actorType: "service" | "device";
  actorId: string;
  role: MachineRole;
  permissions: string[];
};

export type AuthenticatedActor = OperatorActor | MachineActor;

export type NurseTaskFilters = {
  limit: number;
  wardCode?: string | null;
  zone?: Zone | null;
  status?: NurseTaskStatus | null;
};

export type NurseTaskView = {
  id: string;
  bedsideRequestId: string;
  correlationId: string;
  organizationCode: string;
  organizationName: string;
  wardCode: string;
  wardName: string;
  roomNumber: string;
  bedLabel: string;
  deviceSerialNumber: string | null;
  deviceStatus: TaskDeviceStatus;
  zone: Zone;
  priority: TaskPriority;
  status: NurseTaskStatus;
  requestState: WorkflowRequestState;
  taskTitle: string;
  originalPatientWording: string;
  aiAssistedSummary: string;
  operationalSummary: string;
  recommendedAction: string;
  safetyReason: string;
  structuredRequest: StructuredRequestView | null;
  approvedAnnouncements: ApprovedAnnouncementView[];
  createdAt: string;
};

export const DEVICE_STATUSES = [
  "online",
  "degraded",
  "offline",
  "maintenance",
] as const;
export type DeviceStatus = (typeof DEVICE_STATUSES)[number];
export const TASK_DEVICE_STATUSES = ["unassigned", ...DEVICE_STATUSES] as const;
export type TaskDeviceStatus = (typeof TASK_DEVICE_STATUSES)[number];
export const BRIDGE_DELIVERY_STATUSES = [
  "pending",
  "sent",
  "delivered",
  "retrying",
  "failed",
] as const;
export type BridgeDeliveryStatus = (typeof BRIDGE_DELIVERY_STATUSES)[number];
export const INTEGRATION_ADAPTER_MODES = [
  "simulator",
  "webhook",
  "manual_export",
] as const;
export type IntegrationAdapterMode = (typeof INTEGRATION_ADAPTER_MODES)[number];
export const INTEGRATION_SECRET_STATUSES = [
  "external_secret_ref",
  "not_configured",
] as const;
export type IntegrationSecretStatus = (typeof INTEGRATION_SECRET_STATUSES)[number];
export const ESCALATION_MODES = ["nurse_visible"] as const;
export type EscalationMode = (typeof ESCALATION_MODES)[number];
export const INTEGRATION_FALLBACK_MODES = [
  "manual_export",
  "webhook",
  "bridge_simulator",
] as const;
export type IntegrationFallbackMode = (typeof INTEGRATION_FALLBACK_MODES)[number];
export const AUDIT_ACTOR_TYPES = [
  "staff",
  "admin",
  "service",
  "device",
  "system",
] as const;
export type AuditActorType = (typeof AUDIT_ACTOR_TYPES)[number];
export const AUDIT_OUTCOMES = [
  "success",
  "degraded",
  "approved",
  "replaced",
  "blocked",
  "no_response",
] as const;
export type AuditOutcome = (typeof AUDIT_OUTCOMES)[number];
export const AUDIT_RESOURCE_TYPES = [
  "bedside_request",
  "zone_decision",
  "patient_announcement",
  "nurse_task",
  "emergency_escalation",
  "device_state",
  "device_assignment",
  "integration_adapter",
  "policy_boundary",
  "message_catalog",
  "response_class_boundary",
  "external_audit_event",
] as const;
export type AuditResourceType = (typeof AUDIT_RESOURCE_TYPES)[number];
export const KNOWN_AUDIT_ACTIONS = [
  "bedside_request_created",
  "safety_decision_recorded",
  "patient_announcement_emitted",
  "nurse_task_created",
  "nurse_task_status_updated",
  "emergency_escalation_triggered",
  "device_degraded_mode_entered",
  "admin_bed_config_upserted",
  "admin_integration_adapter_upserted",
  "admin_policy_boundary_updated",
  "admin_message_catalog_boundary_updated",
  "admin_response_class_boundary_updated",
] as const;
export type KnownAuditAction = (typeof KNOWN_AUDIT_ACTIONS)[number];
export const SAFETY_IMPACTS = [
  "none",
  "low",
  "medium",
  "high",
  "critical",
  "green",
  "amber",
  "red",
] as const;
export type SafetyImpact = (typeof SAFETY_IMPACTS)[number];

export type StructuredRequestView = {
  structuredRequestId: string;
  normalizedSummary: string;
  requestCategory: RequestCategory;
  patientNeed: string;
  clinicalConcern: boolean;
  requiresNurseVisibility: boolean;
  extractedSignals: string[];
  language: string;
  confidence: number;
};

export type ApprovedAnnouncementView = {
  id: string;
  requestState: WorkflowRequestState;
  responseClass: ResponseClass;
  templateKey: TemplateKey;
  displayText: string;
  speechText: string | null;
  emittedAt: string;
  emittedBy: string;
};

export type BridgeDeliveryView = {
  id: string;
  commandType: string;
  destination: string;
  deliveryStatus: BridgeDeliveryStatus;
  attempts: number;
  lastAttemptAt: string | null;
  deliveredAt: string | null;
  createdAt: string;
};

export type AuditEventView = {
  id: string;
  occurredAt: string;
  actorType: AuditActorType;
  actorId: string | null;
  resourceType: AuditResourceType;
  resourceId: string;
  action: string;
  knownAction: KnownAuditAction | null;
  outcome: AuditOutcome;
  summary: string;
  safetyImpact: SafetyImpact;
  policyVersion: string | null;
};

export type DashboardTaskView = NurseTaskView & {
  bridgeDeliveries: BridgeDeliveryView[];
  auditEvents: AuditEventView[];
};

export type NurseTaskTransitionState =
  | "confirmed"
  | "in_progress"
  | "staff_on_the_way"
  | "completed";

export type TransitionNurseTaskInput = {
  nurseTaskId: string;
  targetRequestState: NurseTaskTransitionState;
};

export type AdminFacilityRow = {
  bedId: string;
  organizationCode: string;
  organizationName: string;
  wardCode: string;
  wardName: string;
  roomNumber: string;
  bedLabel: string;
  deviceSerialNumber: string | null;
  deviceStatus: TaskDeviceStatus;
  firmwareVersion: string | null;
  lastSeenAt: string | null;
};

export type IntegrationAdapterView = {
  id: string;
  organizationCode: string;
  adapterKey: string;
  displayName: string;
  adapterType: string;
  mode: IntegrationAdapterMode;
  enabled: boolean;
  endpointUrl: string | null;
  secretStatus: IntegrationSecretStatus;
  secretRef: string | null;
  notes: string | null;
  updatedAt: string;
  updatedByActorId: string | null;
};

export type PolicyBoundaryView = {
  organizationCode: string;
  translationEnabled: boolean;
  voiceInputEnabled: boolean;
  clarifierLimit: number;
  enabledLocales: SupportedLocale[];
  enabledResponseClasses: ResponseClass[];
  messageCatalogVersion: string;
  responseClassCatalogVersion: string;
  escalationMode: EscalationMode;
  integrationFallbackMode: IntegrationFallbackMode;
  policyVersion: string;
  brokerVersion: string;
  updatedAt: string;
  updatedByActorId: string | null;
};

export type ResponseClassGovernanceView = {
  responseClass: ResponseClass;
  defaultTemplateKey: TemplateKey;
  description: string;
  required: boolean;
};

export type MessageTemplateView = {
  locale: SupportedLocale;
  responseClass: ResponseClass;
  templateKey: TemplateKey;
  displayText: string;
  speechText: string | null;
};

export type MessageCatalogView = {
  messageCatalogVersion: string;
  responseClassCatalogVersion: string;
  supportedLocales: SupportedLocale[];
  responseClasses: ResponseClassGovernanceView[];
  templates: MessageTemplateView[];
};

export type RoleCapabilityView = {
  role: OperatorRole;
  label: string;
  scope: string;
  permissions: string[];
};

export type AdminConsoleSnapshot = {
  facilities: AdminFacilityRow[];
  integrations: IntegrationAdapterView[];
  policyBoundary: PolicyBoundaryView | null;
  messageCatalog: MessageCatalogView;
  recentConfigChanges: AuditEventView[];
  roleCapabilities: RoleCapabilityView[];
};

export type UpsertPilotBedConfigInput = {
  organizationCode: string;
  organizationName: string;
  wardCode: string;
  wardName: string;
  roomNumber: string;
  bedLabel: string;
  deviceSerialNumber: string;
  firmwareVersion?: string | null;
  deviceStatus?: "online" | "degraded" | "offline" | "maintenance";
};

export type UpsertIntegrationAdapterInput = {
  organizationCode: string;
  adapterKey: string;
  displayName: string;
  adapterType: string;
  mode: IntegrationAdapterMode;
  enabled: boolean;
  endpointUrl?: string | null;
  secretRef?: string | null;
  notes?: string | null;
};

export type UpdatePolicyBoundaryInput = {
  organizationCode: string;
  translationEnabled: boolean;
  voiceInputEnabled: boolean;
  clarifierLimit: number;
  enabledLocales: SupportedLocale[];
  enabledResponseClasses: ResponseClass[];
  integrationFallbackMode: IntegrationFallbackMode;
};

export type DeviceBedsideInput = {
  eventId: string;
  correlationId: string;
  schemaVersion: string;
  source: string;
  occurredAt: string;
  deviceSerialNumber: string;
  inputMode:
    | "touch"
    | "text"
    | "voice"
    | "emergency_button"
    | "hardware_button";
  rawText: string | null;
  locale: string;
  isEmergencyIntent: boolean;
  metadata: Record<string, unknown> | null;
};

export type BedsideIngestResult = {
  acceptedEventId: string;
  bedsideRequestId: string;
  nurseTaskId: string;
  zone: Zone;
  requestCategory: RequestCategory;
  priority: TaskPriority;
  requestState: WorkflowRequestState;
  responseClass: ResponseClass;
  templateKey: TemplateKey;
  displayText: string;
  speechText: string | null;
  auditEventIds: string[];
};

export type AuditEventWrite = {
  correlationId: string;
  occurredAt: string;
  actorType: AuditActorType;
  actorId: string | null;
  action: string;
  outcome: AuditOutcome;
  summary: string;
  safetyImpact: SafetyImpact;
  resourceType: AuditResourceType;
  resourceId: string;
  payload: Record<string, unknown>;
  policyVersion?: string | null;
};

export type DemoSeedSummary = {
  organizationCode: string;
  wardCode: string;
  roomNumber: string;
  bedLabel: string;
  deviceSerialNumber: string;
  seededTaskCount: number;
};
