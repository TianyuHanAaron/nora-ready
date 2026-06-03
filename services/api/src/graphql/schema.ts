import { randomUUID } from "node:crypto";
import { GraphQLError } from "graphql";

import type {
  AdminConsoleSnapshot,
  DashboardTaskView,
  OperatorRole,
  NurseTaskFilters,
  NurseTaskStatus,
  OperatorActor,
  TransitionNurseTaskInput,
  UpdatePolicyBoundaryInput,
  UpsertIntegrationAdapterInput,
  UpsertPilotBedConfigInput,
  Zone,
} from "../domain/models.js";
import { safetyBoundaries } from "../domain/safety-boundaries.js";
import type { GraphqlContext } from "../types.js";

const operationalEndpoints = [
  "/health",
  "/ready",
  "/metrics",
  "/device/events",
  "/bridge/events",
  "/audit/events",
] as const;

function requireOperator(context: GraphqlContext): OperatorActor {
  if (!context.operatorActor) {
    throw new GraphQLError("Operator authentication required", {
      extensions: {
        code: "UNAUTHENTICATED",
      },
    });
  }

  return context.operatorActor;
}

function requireDatabase(context: GraphqlContext) {
  if (!context.services.database) {
    throw new GraphQLError("Database is not configured", {
      extensions: {
        code: "SERVICE_UNAVAILABLE",
      },
    });
  }

  return context.services.database;
}

function requireOperatorRole(
  context: GraphqlContext,
  allowedRoles: OperatorRole[],
): OperatorActor {
  const operator = requireOperator(context);

  if (!allowedRoles.includes(operator.role)) {
    throw new GraphQLError("Operator role does not have access to this admin action", {
      extensions: {
        code: "FORBIDDEN",
      },
    });
  }

  return operator;
}

export const typeDefs = `#graphql
  type BridgeDelivery {
    id: ID!
    commandType: String!
    destination: String!
    deliveryStatus: String!
    attempts: Int!
    lastAttemptAt: String
    deliveredAt: String
    createdAt: String!
  }

  type AuditEvent {
    id: ID!
    occurredAt: String!
    actorType: String!
    actorId: String
    resourceType: String!
    resourceId: String!
    action: String!
    outcome: String!
    summary: String!
    safetyImpact: String!
    policyVersion: String
  }

  type StructuredRequestSummary {
    structuredRequestId: ID!
    normalizedSummary: String!
    requestCategory: String!
    patientNeed: String!
    clinicalConcern: Boolean!
    requiresNurseVisibility: Boolean!
    extractedSignals: [String!]!
    language: String!
    confidence: Float!
  }

  type ApprovedAnnouncement {
    id: ID!
    requestState: String!
    responseClass: String!
    templateKey: String!
    displayText: String!
    speechText: String
    emittedAt: String!
    emittedBy: String!
  }

  type ResponseClassGovernance {
    responseClass: String!
    defaultTemplateKey: String!
    description: String!
    required: Boolean!
  }

  type MessageTemplate {
    locale: String!
    responseClass: String!
    templateKey: String!
    displayText: String!
    speechText: String
  }

  type MessageCatalogSnapshot {
    messageCatalogVersion: String!
    responseClassCatalogVersion: String!
    supportedLocales: [String!]!
    responseClasses: [ResponseClassGovernance!]!
    templates: [MessageTemplate!]!
  }

  type ViewerAccess {
    actorId: String!
    actorType: String!
    role: String!
    organizationCode: String!
    wardCode: String
    permissions: [String!]!
  }

  type NurseTask {
    id: ID!
    bedsideRequestId: ID!
    correlationId: ID!
    organizationCode: String!
    organizationName: String!
    wardCode: String!
    wardName: String!
    roomNumber: String!
    bedLabel: String!
    deviceSerialNumber: String
    deviceStatus: String!
    zone: String!
    priority: String!
    status: String!
    requestState: String!
    taskTitle: String!
    originalPatientWording: String!
    aiAssistedSummary: String!
    operationalSummary: String!
    recommendedAction: String!
    safetyReason: String!
    structuredRequest: StructuredRequestSummary
    approvedAnnouncements: [ApprovedAnnouncement!]!
    createdAt: String!
  }

  type DashboardTask {
    id: ID!
    bedsideRequestId: ID!
    correlationId: ID!
    organizationCode: String!
    organizationName: String!
    wardCode: String!
    wardName: String!
    roomNumber: String!
    bedLabel: String!
    deviceSerialNumber: String
    deviceStatus: String!
    zone: String!
    priority: String!
    status: String!
    requestState: String!
    emergencyFlag: Boolean!
    emergencyFlagReason: String
    flagSource: String!
    taskTitle: String!
    originalPatientWording: String!
    aiAssistedSummary: String!
    operationalSummary: String!
    recommendedAction: String!
    safetyReason: String!
    structuredRequest: StructuredRequestSummary
    createdAt: String!
    approvedAnnouncements: [ApprovedAnnouncement!]!
    bridgeDeliveries: [BridgeDelivery!]!
    auditEvents: [AuditEvent!]!
  }

  type AdminFacilityRow {
    bedId: ID!
    organizationCode: String!
    organizationName: String!
    wardCode: String!
    wardName: String!
    roomNumber: String!
    bedLabel: String!
    deviceSerialNumber: String
    deviceStatus: String!
    firmwareVersion: String
    lastSeenAt: String
  }

  type IntegrationAdapterConfig {
    id: ID!
    organizationCode: String!
    adapterKey: String!
    displayName: String!
    adapterType: String!
    mode: String!
    enabled: Boolean!
    endpointUrl: String
    secretStatus: String!
    secretRef: String
    notes: String
    updatedAt: String!
    updatedByActorId: String
  }

  type PolicyBoundaryConfig {
    organizationCode: String!
    translationEnabled: Boolean!
    voiceInputEnabled: Boolean!
    clarifierLimit: Int!
    enabledLocales: [String!]!
    enabledResponseClasses: [String!]!
    messageCatalogVersion: String!
    responseClassCatalogVersion: String!
    escalationMode: String!
    integrationFallbackMode: String!
    policyVersion: String!
    brokerVersion: String!
    updatedAt: String!
    updatedByActorId: String
  }

  type RoleCapability {
    role: String!
    label: String!
    scope: String!
    permissions: [String!]!
  }

  type AdminConsoleSnapshot {
    facilities: [AdminFacilityRow!]!
    integrations: [IntegrationAdapterConfig!]!
    policyBoundary: PolicyBoundaryConfig
    messageCatalog: MessageCatalogSnapshot!
    recentConfigChanges: [AuditEvent!]!
    roleCapabilities: [RoleCapability!]!
  }

  input PilotBedConfigInput {
    organizationCode: String!
    organizationName: String!
    wardCode: String!
    wardName: String!
    roomNumber: String!
    bedLabel: String!
    deviceSerialNumber: String!
    firmwareVersion: String
    deviceStatus: String
  }

  input IntegrationAdapterInput {
    organizationCode: String!
    adapterKey: String!
    displayName: String!
    adapterType: String!
    mode: String!
    enabled: Boolean!
    endpointUrl: String
    secretRef: String
    notes: String
  }

  input PolicyBoundaryInput {
    organizationCode: String!
    translationEnabled: Boolean!
    voiceInputEnabled: Boolean!
    clarifierLimit: Int!
    enabledLocales: [String!]!
    enabledResponseClasses: [String!]!
    integrationFallbackMode: String!
  }

  enum NurseTaskTransitionState {
    confirmed
    in_progress
    staff_on_the_way
    completed
  }

  input NurseTaskTransitionInput {
    nurseTaskId: ID!
    targetRequestState: NurseTaskTransitionState!
  }

  type Query {
    serviceInfo: ServiceInfo!
    platformStatus: PlatformStatus!
    safetyBoundaries: [SafetyBoundary!]!
    operationalEndpoints: [String!]!
    viewerAccess: ViewerAccess
    nurseTasks(limit: Int = 20, wardCode: String, zone: String, status: String): [NurseTask!]!
    dashboardTasks(limit: Int = 20, wardCode: String, zone: String, status: String): [DashboardTask!]!
    adminConsoleSnapshot: AdminConsoleSnapshot!
  }

  type Mutation {
    transitionNurseTask(input: NurseTaskTransitionInput!): DashboardTask!
    upsertPilotBedConfig(input: PilotBedConfigInput!): AdminFacilityRow!
    upsertIntegrationAdapter(input: IntegrationAdapterInput!): IntegrationAdapterConfig!
    updatePolicyBoundary(input: PolicyBoundaryInput!): PolicyBoundaryConfig!
  }

  type ServiceInfo {
    serviceName: String!
    serviceVersion: String!
    environment: String!
    graphqlPath: String!
    contractsPackage: String!
    databaseConfigured: Boolean!
  }

  type PlatformStatus {
    databaseConfigured: Boolean!
    databaseReachable: Boolean!
    workflowExecutionMode: String!
    llmMode: String!
    policyVersion: String!
    brokerVersion: String!
  }

  type SafetyBoundary {
    code: String!
    description: String!
  }
`;

function toDashboardTask(task: DashboardTaskView) {
  return {
    ...task,
    bridgeDeliveries: task.bridgeDeliveries,
    auditEvents: task.auditEvents,
  };
}

function toAdminSnapshot(snapshot: AdminConsoleSnapshot) {
  return snapshot;
}

export const resolvers = {
  Query: {
    serviceInfo: (_parent: unknown, _args: unknown, context: GraphqlContext) => ({
      serviceName: context.services.config.serviceName,
      serviceVersion: context.services.config.serviceVersion,
      environment: context.services.config.environment,
      graphqlPath: context.services.config.graphqlPath,
      contractsPackage: "@nora/contracts",
      databaseConfigured: context.services.database !== null,
    }),
    platformStatus: async (
      _parent: unknown,
      _args: unknown,
      context: GraphqlContext,
    ) => {
      const databaseConfigured = context.services.database !== null;
      const databaseReachable = databaseConfigured
        ? await context.services.database!.ping()
        : false;

      return {
        databaseConfigured,
        databaseReachable,
        workflowExecutionMode: context.services.config.workflowExecutionMode,
        llmMode: context.services.config.llmMode,
        policyVersion: context.services.config.policyVersion,
        brokerVersion: context.services.config.brokerVersion,
      };
    },
    safetyBoundaries: () => safetyBoundaries,
    operationalEndpoints: () => operationalEndpoints,
    viewerAccess: (_parent: unknown, _args: unknown, context: GraphqlContext) =>
      context.operatorActor
        ? {
            actorId: context.operatorActor.actorId,
            actorType: context.operatorActor.actorType,
            role: context.operatorActor.role,
            organizationCode: context.operatorActor.organizationCode,
            wardCode: context.operatorActor.wardCode,
            permissions: context.operatorActor.permissions,
          }
        : null,
    nurseTasks: async (
      _parent: unknown,
      args: {
        limit?: number | null;
        wardCode?: string | null;
        zone?: Zone | null;
        status?: NurseTaskStatus | null;
      },
      context: GraphqlContext,
    ) => {
      const operator = requireOperator(context);
      const database = requireDatabase(context);
      const filters: NurseTaskFilters = {
        limit: Math.max(1, Math.min(args.limit ?? 20, 100)),
        wardCode: args.wardCode ?? null,
        zone: args.zone ?? null,
        status: args.status ?? null,
      };

      return database.listNurseTasks(filters, operator);
    },
    dashboardTasks: async (
      _parent: unknown,
      args: {
        limit?: number | null;
        wardCode?: string | null;
        zone?: Zone | null;
        status?: NurseTaskStatus | null;
      },
      context: GraphqlContext,
    ) => {
      const operator = requireOperator(context);
      const database = requireDatabase(context);
      const filters: NurseTaskFilters = {
        limit: Math.max(1, Math.min(args.limit ?? 20, 100)),
        wardCode: args.wardCode ?? null,
        zone: args.zone ?? null,
        status: args.status ?? null,
      };

      const tasks = await database.listDashboardTasks(filters, operator);
      return tasks.map(toDashboardTask);
    },
    adminConsoleSnapshot: async (
      _parent: unknown,
      _args: unknown,
      context: GraphqlContext,
    ) => {
      const operator = requireOperatorRole(context, [
        "ward_manager",
        "ops_admin",
        "integration_admin",
        "auditor",
      ]);
      const database = requireDatabase(context);

      const snapshot = await database.getAdminConsoleSnapshot(operator);
      return toAdminSnapshot(snapshot);
    },
  },
  Mutation: {
    transitionNurseTask: async (
      _parent: unknown,
      args: {
        input: TransitionNurseTaskInput;
      },
      context: GraphqlContext,
    ) => {
      const operator = requireOperatorRole(context, [
        "nurse",
        "ward_manager",
        "ops_admin",
      ]);
      const database = requireDatabase(context);
      return database.transitionNurseTask(args.input, operator, {
        policyVersion: context.services.config.policyVersion,
        brokerVersion: context.services.config.brokerVersion,
      });
    },
    upsertPilotBedConfig: async (
      _parent: unknown,
      args: {
        input: UpsertPilotBedConfigInput;
      },
      context: GraphqlContext,
    ) => {
      const operator = requireOperatorRole(context, ["ward_manager", "ops_admin"]);
      const database = requireDatabase(context);
      const row = await database.upsertPilotBedConfig(args.input, operator);

      await database.appendAuditEvent({
        correlationId: randomUUID(),
        occurredAt: new Date().toISOString(),
        actorType: operator.actorType,
        actorId: operator.actorId,
        action: "admin_bed_config_upserted",
        outcome: "success",
        summary: `Operator updated bed mapping ${row.wardCode}/${row.roomNumber}/${row.bedLabel}.`,
        safetyImpact: "amber",
        resourceType: "device_assignment",
        resourceId: `${row.organizationCode}:${row.wardCode}:${row.roomNumber}:${row.bedLabel}`,
        payload: {
          organizationCode: row.organizationCode,
          wardCode: row.wardCode,
          roomNumber: row.roomNumber,
          bedLabel: row.bedLabel,
          deviceSerialNumber: row.deviceSerialNumber,
          deviceStatus: row.deviceStatus,
        },
        policyVersion: context.services.config.policyVersion,
      });

      return row;
    },
    upsertIntegrationAdapter: async (
      _parent: unknown,
      args: {
        input: UpsertIntegrationAdapterInput;
      },
      context: GraphqlContext,
    ) => {
      const operator = requireOperatorRole(context, ["integration_admin"]);
      const database = requireDatabase(context);
      const row = await database.upsertIntegrationAdapter(args.input, operator);

      await database.appendAuditEvent({
        correlationId: randomUUID(),
        occurredAt: new Date().toISOString(),
        actorType: operator.actorType,
        actorId: operator.actorId,
        action: "admin_integration_adapter_upserted",
        outcome: "success",
        summary: `Operator updated integration adapter ${row.adapterKey}.`,
        safetyImpact: "amber",
        resourceType: "integration_adapter",
        resourceId: `${row.organizationCode}:${row.adapterKey}`,
        payload: {
          organizationCode: row.organizationCode,
          adapterKey: row.adapterKey,
          mode: row.mode,
          enabled: row.enabled,
          endpointUrl: row.endpointUrl,
          secretStatus: row.secretStatus,
        },
        policyVersion: context.services.config.policyVersion,
      });

      return row;
    },
    updatePolicyBoundary: async (
      _parent: unknown,
      args: {
        input: UpdatePolicyBoundaryInput;
      },
      context: GraphqlContext,
    ) => {
      const operator = requireOperatorRole(context, ["ops_admin"]);
      const database = requireDatabase(context);
      const row = await database.updatePolicyBoundary(args.input, operator, {
        policyVersion: context.services.config.policyVersion,
        brokerVersion: context.services.config.brokerVersion,
      });

      await database.appendAuditEvent({
        correlationId: randomUUID(),
        occurredAt: new Date().toISOString(),
        actorType: operator.actorType,
        actorId: operator.actorId,
        action: "admin_policy_boundary_updated",
        outcome: "success",
        summary: `Operator updated policy boundaries for ${row.organizationCode}.`,
        safetyImpact: "amber",
        resourceType: "policy_boundary",
        resourceId: row.organizationCode,
        payload: {
          organizationCode: row.organizationCode,
          translationEnabled: row.translationEnabled,
          voiceInputEnabled: row.voiceInputEnabled,
          clarifierLimit: row.clarifierLimit,
          integrationFallbackMode: row.integrationFallbackMode,
          enabledLocales: row.enabledLocales,
          enabledResponseClasses: row.enabledResponseClasses,
        },
        policyVersion: row.policyVersion,
      });

      await database.appendAuditEvent({
        correlationId: randomUUID(),
        occurredAt: new Date().toISOString(),
        actorType: operator.actorType,
        actorId: operator.actorId,
        action: "admin_message_catalog_boundary_updated",
        outcome: "success",
        summary: `Operator updated message catalog governance for ${row.organizationCode}.`,
        safetyImpact: "amber",
        resourceType: "message_catalog",
        resourceId: row.organizationCode,
        payload: {
          organizationCode: row.organizationCode,
          enabledLocales: row.enabledLocales,
          messageCatalogVersion: row.messageCatalogVersion,
        },
        policyVersion: row.policyVersion,
      });

      await database.appendAuditEvent({
        correlationId: randomUUID(),
        occurredAt: new Date().toISOString(),
        actorType: operator.actorType,
        actorId: operator.actorId,
        action: "admin_response_class_boundary_updated",
        outcome: "success",
        summary: `Operator updated response class enablement for ${row.organizationCode}.`,
        safetyImpact: "amber",
        resourceType: "response_class_boundary",
        resourceId: row.organizationCode,
        payload: {
          organizationCode: row.organizationCode,
          enabledResponseClasses: row.enabledResponseClasses,
          responseClassCatalogVersion: row.responseClassCatalogVersion,
        },
        policyVersion: row.policyVersion,
      });

      return row;
    },
  },
};
