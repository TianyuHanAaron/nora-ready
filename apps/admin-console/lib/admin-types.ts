import type {
  ResponseClass,
  SupportedLocale,
  TemplateKey,
} from "@nora/message-catalog";
import type {
  LlmMode,
  WorkflowExecutionMode,
} from "../../../services/api/src/config";
import type {
  AuditActorType,
  AuditOutcome,
  AuditResourceType,
  KnownAuditAction,
  OperatorActorType,
  OperatorRole,
  EscalationMode,
  IntegrationAdapterMode,
  IntegrationFallbackMode,
  IntegrationSecretStatus,
  SafetyImpact,
  TaskDeviceStatus,
} from "../../../services/api/src/domain/models";

export type ViewerAccess = {
  actorId: string;
  actorType: OperatorActorType;
  role: OperatorRole;
  organizationCode: string;
  wardCode: string | null;
  permissions: string[];
} | null;

export type PlatformStatus = {
  databaseConfigured: boolean;
  databaseReachable: boolean;
  workflowExecutionMode: WorkflowExecutionMode | "simulation_only";
  llmMode: LlmMode;
  policyVersion: string;
  brokerVersion: string;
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

export type IntegrationAdapterConfig = {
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

export type PolicyBoundaryConfig = {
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

export type ResponseClassGovernance = {
  responseClass: ResponseClass;
  defaultTemplateKey: TemplateKey;
  description: string;
  required: boolean;
};

export type MessageTemplate = {
  locale: SupportedLocale;
  responseClass: ResponseClass;
  templateKey: TemplateKey;
  displayText: string;
  speechText: string | null;
};

export type MessageCatalogSnapshot = {
  messageCatalogVersion: string;
  responseClassCatalogVersion: string;
  supportedLocales: SupportedLocale[];
  responseClasses: ResponseClassGovernance[];
  templates: MessageTemplate[];
};

export type AuditEvent = {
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

export type RoleCapability = {
  role: OperatorRole;
  label: string;
  scope: string;
  permissions: string[];
};

export type AdminConsoleSnapshot = {
  facilities: AdminFacilityRow[];
  integrations: IntegrationAdapterConfig[];
  policyBoundary: PolicyBoundaryConfig | null;
  messageCatalog: MessageCatalogSnapshot;
  recentConfigChanges: AuditEvent[];
  roleCapabilities: RoleCapability[];
};

export type AdminConsoleModel = {
  mode: "live" | "demo";
  sourceLabel: string;
  sourceDetail: string;
  viewerAccess: ViewerAccess;
  platformStatus: PlatformStatus;
  snapshot: AdminConsoleSnapshot;
};
