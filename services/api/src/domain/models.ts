import type {
  RequestCategory,
  ResponseClass,
  TemplateKey,
  WorkflowRequestState,
} from "@nora/workflow";
import type { SupportedLocale } from "@nora/message-catalog";

export type Zone = "green" | "amber" | "red";
export type NurseTaskStatus =
  | "new"
  | "acknowledged"
  | "in_progress"
  | "escalated"
  | "completed"
  | "cancelled";
export type TaskPriority =
  | "p1_critical"
  | "p2_urgent"
  | "p3_routine"
  | "p4_self_service";
export type OperatorRole =
  | "nurse"
  | "ward_manager"
  | "ops_admin"
  | "integration_admin"
  | "auditor";
export type MachineRole = "device_ingest" | "bridge_ingest" | "audit_ingest";

export type OperatorActor = {
  actorType: "staff" | "admin";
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
  deviceStatus:
    | "online"
    | "degraded"
    | "offline"
    | "maintenance"
    | "unassigned";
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
  deliveryStatus: string;
  attempts: number;
  lastAttemptAt: string | null;
  deliveredAt: string | null;
  createdAt: string;
};

export type AuditEventView = {
  id: string;
  occurredAt: string;
  actorType: string;
  actorId: string | null;
  resourceType: string;
  resourceId: string;
  action: string;
  outcome: string;
  summary: string;
  safetyImpact: string;
  policyVersion: string | null;
};

export type DashboardTaskView = NurseTaskView & {
  emergencyFlag: boolean;
  emergencyFlagReason: string | null;
  flagSource: string;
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
  deviceStatus: "online" | "degraded" | "offline" | "maintenance" | "unassigned";
  firmwareVersion: string | null;
  lastSeenAt: string | null;
};

export type IntegrationAdapterMode =
  | "simulator"
  | "webhook"
  | "manual_export";

export type IntegrationAdapterView = {
  id: string;
  organizationCode: string;
  adapterKey: string;
  displayName: string;
  adapterType: string;
  mode: IntegrationAdapterMode;
  enabled: boolean;
  endpointUrl: string | null;
  secretStatus: "external_secret_ref" | "not_configured";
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
  escalationMode: "nurse_visible";
  integrationFallbackMode: "manual_export" | "webhook" | "bridge_simulator";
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
  integrationFallbackMode: "manual_export" | "webhook" | "bridge_simulator";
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
  actorType: string;
  actorId: string | null;
  action: string;
  outcome: string;
  summary: string;
  safetyImpact: string;
  resourceType: string;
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
