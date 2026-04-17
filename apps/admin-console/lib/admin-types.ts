export type ViewerAccess = {
  actorId: string;
  actorType: string;
  role: string;
  organizationCode: string;
  wardCode: string | null;
  permissions: string[];
} | null;

export type PlatformStatus = {
  databaseConfigured: boolean;
  databaseReachable: boolean;
  workflowExecutionMode: string;
  llmMode: string;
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
  deviceStatus: string;
  firmwareVersion: string | null;
  lastSeenAt: string | null;
};

export type IntegrationAdapterConfig = {
  id: string;
  organizationCode: string;
  adapterKey: string;
  displayName: string;
  adapterType: string;
  mode: string;
  enabled: boolean;
  endpointUrl: string | null;
  secretStatus: string;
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
  enabledLocales: string[];
  enabledResponseClasses: string[];
  messageCatalogVersion: string;
  responseClassCatalogVersion: string;
  escalationMode: string;
  integrationFallbackMode: string;
  policyVersion: string;
  brokerVersion: string;
  updatedAt: string;
  updatedByActorId: string | null;
};

export type ResponseClassGovernance = {
  responseClass: string;
  defaultTemplateKey: string;
  description: string;
  required: boolean;
};

export type MessageTemplate = {
  locale: string;
  responseClass: string;
  templateKey: string;
  displayText: string;
  speechText: string | null;
};

export type MessageCatalogSnapshot = {
  messageCatalogVersion: string;
  responseClassCatalogVersion: string;
  supportedLocales: string[];
  responseClasses: ResponseClassGovernance[];
  templates: MessageTemplate[];
};

export type AuditEvent = {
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

export type RoleCapability = {
  role: string;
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
