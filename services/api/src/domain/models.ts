import type { ResponseClass } from "@nora/workflow";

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
  correlationId: string;
  organizationCode: string;
  organizationName: string;
  wardCode: string;
  wardName: string;
  roomNumber: string;
  bedLabel: string;
  zone: Zone;
  priority: TaskPriority;
  status: NurseTaskStatus;
  taskTitle: string;
  originalPatientWording: string;
  aiAssistedSummary: string;
  recommendedAction: string;
  safetyReason: string;
  createdAt: string;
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
  bridgeDeliveries: BridgeDeliveryView[];
  auditEvents: AuditEventView[];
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
  escalationMode: "nurse_visible";
  integrationFallbackMode: "manual_export" | "webhook" | "bridge_simulator";
  policyVersion: string;
  brokerVersion: string;
  updatedAt: string;
  updatedByActorId: string | null;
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
  patientResponseClass: ResponseClass;
  patientMessage: string;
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
