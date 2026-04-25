import { randomUUID } from "node:crypto";
import { GraphQLError, GraphQLScalarType, Kind } from "graphql";
import {
  TASK_PRIORITIES,
  WORKFLOW_ZONES,
  WORKFLOW_REQUEST_STATES,
} from "@nora/workflow";
import {
  isTemplateKey,
  responseClasses,
  supportedLocales,
} from "@nora/message-catalog";

import {
  AUDIT_ACTOR_TYPES,
  AUDIT_OUTCOMES,
  AUDIT_RESOURCE_TYPES,
  KNOWN_AUDIT_ACTIONS,
  BRIDGE_DELIVERY_STATUSES,
  ESCALATION_MODES,
  INTEGRATION_ADAPTER_MODES,
  INTEGRATION_FALLBACK_MODES,
  INTEGRATION_SECRET_STATUSES,
  NURSE_TASK_STATUSES,
  OPERATOR_ACTOR_TYPES,
  OPERATOR_ROLES,
  REQUEST_CATEGORIES,
  SAFETY_IMPACTS,
  TASK_DEVICE_STATUSES,
} from "../domain/models.js";
import { LLM_MODES, WORKFLOW_EXECUTION_MODES } from "../config.js";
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

const requestCategoryEnumValues = REQUEST_CATEGORIES.map((category) => `    ${category}`).join("\n");
const taskPriorityEnumValues = TASK_PRIORITIES.map((priority) => `    ${priority}`).join("\n");
const workflowRequestStateEnumValues = WORKFLOW_REQUEST_STATES.map((state) => `    ${state}`).join("\n");
const workflowZoneEnumValues = WORKFLOW_ZONES.map((zone) => `    ${zone}`).join("\n");
const responseClassEnumValues = responseClasses.map((responseClass) => `    ${responseClass}`).join("\n");
const nurseTaskStatusEnumValues = NURSE_TASK_STATUSES.map((status) => `    ${status}`).join("\n");
const integrationAdapterModeEnumValues = INTEGRATION_ADAPTER_MODES.map((mode) => `    ${mode}`).join("\n");
const integrationSecretStatusEnumValues = INTEGRATION_SECRET_STATUSES
  .map((status) => `    ${status}`)
  .join("\n");
const escalationModeEnumValues = ESCALATION_MODES.map((mode) => `    ${mode}`).join("\n");
const integrationFallbackModeEnumValues = INTEGRATION_FALLBACK_MODES
  .map((mode) => `    ${mode}`)
  .join("\n");
const workflowExecutionModeEnumValues = WORKFLOW_EXECUTION_MODES
  .map((mode) => `    ${mode}`)
  .join("\n");
const llmModeEnumValues = LLM_MODES.map((mode) => `    ${mode}`).join("\n");
const bridgeDeliveryStatusEnumValues = BRIDGE_DELIVERY_STATUSES
  .map((status) => `    ${status}`)
  .join("\n");
const auditActorTypeEnumValues = AUDIT_ACTOR_TYPES
  .map((actorType) => `    ${actorType}`)
  .join("\n");
const auditOutcomeEnumValues = AUDIT_OUTCOMES
  .map((outcome) => `    ${outcome}`)
  .join("\n");
const auditResourceTypeEnumValues = AUDIT_RESOURCE_TYPES
  .map((resourceType) => `    ${resourceType}`)
  .join("\n");
const knownAuditActionEnumValues = KNOWN_AUDIT_ACTIONS
  .map((action) => `    ${action}`)
  .join("\n");
const viewerActorTypeEnumValues = OPERATOR_ACTOR_TYPES
  .map((actorType) => `    ${actorType}`)
  .join("\n");
const operatorRoleEnumValues = OPERATOR_ROLES.map((role) => `    ${role}`).join("\n");
const safetyImpactEnumValues = SAFETY_IMPACTS
  .map((impact) => `    ${impact}`)
  .join("\n");
const deviceStatusEnumValues = TASK_DEVICE_STATUSES
  .map((status) => `    ${status}`)
  .join("\n");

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
  enum RequestCategory {
${requestCategoryEnumValues}
  }

  enum TaskPriority {
${taskPriorityEnumValues}
  }

  enum WorkflowRequestState {
${workflowRequestStateEnumValues}
  }

  enum WorkflowZone {
${workflowZoneEnumValues}
  }

  enum ResponseClass {
${responseClassEnumValues}
  }

  enum IntegrationAdapterMode {
${integrationAdapterModeEnumValues}
  }

  enum IntegrationSecretStatus {
${integrationSecretStatusEnumValues}
  }

  enum EscalationMode {
${escalationModeEnumValues}
  }

  enum IntegrationFallbackMode {
${integrationFallbackModeEnumValues}
  }

  enum WorkflowExecutionMode {
${workflowExecutionModeEnumValues}
  }

  enum LlmMode {
${llmModeEnumValues}
  }

  enum BridgeDeliveryStatus {
${bridgeDeliveryStatusEnumValues}
  }

  enum AuditActorType {
${auditActorTypeEnumValues}
  }

  enum AuditOutcome {
${auditOutcomeEnumValues}
  }

  enum AuditResourceType {
${auditResourceTypeEnumValues}
  }

  enum KnownAuditAction {
${knownAuditActionEnumValues}
  }

  enum ViewerActorType {
${viewerActorTypeEnumValues}
  }

  enum OperatorRole {
${operatorRoleEnumValues}
  }

  enum SafetyImpact {
${safetyImpactEnumValues}
  }

  enum NurseTaskStatus {
${nurseTaskStatusEnumValues}
  }

  enum DeviceStatus {
${deviceStatusEnumValues}
  }

  scalar SupportedLocale
  scalar TemplateKey

  type BridgeDelivery {
    id: ID!
    commandType: String!
    destination: String!
    deliveryStatus: BridgeDeliveryStatus!
    attempts: Int!
    lastAttemptAt: String
    deliveredAt: String
    createdAt: String!
  }

  type AuditEvent {
    id: ID!
    occurredAt: String!
    actorType: AuditActorType!
    actorId: String
    resourceType: AuditResourceType!
    resourceId: String!
    action: String!
    knownAction: KnownAuditAction
    outcome: AuditOutcome!
    summary: String!
    safetyImpact: SafetyImpact!
    policyVersion: String
  }

  type StructuredRequestSummary {
    structuredRequestId: ID!
    normalizedSummary: String!
    requestCategory: RequestCategory!
    patientNeed: String!
    clinicalConcern: Boolean!
    requiresNurseVisibility: Boolean!
    extractedSignals: [String!]!
    language: String!
    confidence: Float!
  }

  type ApprovedAnnouncement {
    id: ID!
    requestState: WorkflowRequestState!
    responseClass: ResponseClass!
    templateKey: TemplateKey!
    displayText: String!
    speechText: String
    emittedAt: String!
    emittedBy: String!
  }

  type ResponseClassGovernance {
    responseClass: ResponseClass!
    defaultTemplateKey: TemplateKey!
    description: String!
    required: Boolean!
  }

  type MessageTemplate {
    locale: SupportedLocale!
    responseClass: ResponseClass!
    templateKey: TemplateKey!
    displayText: String!
    speechText: String
  }

  type MessageCatalogSnapshot {
    messageCatalogVersion: String!
    responseClassCatalogVersion: String!
    supportedLocales: [SupportedLocale!]!
    responseClasses: [ResponseClassGovernance!]!
    templates: [MessageTemplate!]!
  }

  type ViewerAccess {
    actorId: String!
    actorType: ViewerActorType!
    role: OperatorRole!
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
    deviceStatus: DeviceStatus!
    zone: WorkflowZone!
    priority: TaskPriority!
    status: NurseTaskStatus!
    requestState: WorkflowRequestState!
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
    deviceStatus: DeviceStatus!
    zone: WorkflowZone!
    priority: TaskPriority!
    status: NurseTaskStatus!
    requestState: WorkflowRequestState!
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
    deviceStatus: DeviceStatus!
    firmwareVersion: String
    lastSeenAt: String
  }

  type IntegrationAdapterConfig {
    id: ID!
    organizationCode: String!
    adapterKey: String!
    displayName: String!
    adapterType: String!
    mode: IntegrationAdapterMode!
    enabled: Boolean!
    endpointUrl: String
    secretStatus: IntegrationSecretStatus!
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
    enabledLocales: [SupportedLocale!]!
    enabledResponseClasses: [ResponseClass!]!
    messageCatalogVersion: String!
    responseClassCatalogVersion: String!
    escalationMode: EscalationMode!
    integrationFallbackMode: IntegrationFallbackMode!
    policyVersion: String!
    brokerVersion: String!
    updatedAt: String!
    updatedByActorId: String
  }

  type RoleCapability {
    role: OperatorRole!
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
    deviceStatus: DeviceStatus
  }

  input IntegrationAdapterInput {
    organizationCode: String!
    adapterKey: String!
    displayName: String!
    adapterType: String!
    mode: IntegrationAdapterMode!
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
    enabledLocales: [SupportedLocale!]!
    enabledResponseClasses: [ResponseClass!]!
    integrationFallbackMode: IntegrationFallbackMode!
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
    nurseTasks(limit: Int = 20, wardCode: String, zone: WorkflowZone, status: NurseTaskStatus): [NurseTask!]!
    dashboardTasks(limit: Int = 20, wardCode: String, zone: WorkflowZone, status: NurseTaskStatus): [DashboardTask!]!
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
    workflowExecutionMode: WorkflowExecutionMode!
    llmMode: LlmMode!
    policyVersion: String!
    brokerVersion: String!
  }

  type SafetyBoundary {
    code: String!
    description: String!
  }
`;

const templateKeyScalar = new GraphQLScalarType({
  name: "TemplateKey",
  description: "Approved bedside message template key.",
  serialize(value) {
    if (typeof value !== "string" || !isTemplateKey(value)) {
      throw new TypeError("TemplateKey must be a valid approved template key");
    }

    return value;
  },
  parseValue(value) {
    if (typeof value !== "string" || !isTemplateKey(value)) {
      throw new TypeError("TemplateKey must be a valid approved template key");
    }

    return value;
  },
  parseLiteral(ast) {
    if (ast.kind !== Kind.STRING || !isTemplateKey(ast.value)) {
      throw new TypeError("TemplateKey must be a valid approved template key");
    }

    return ast.value;
  },
});

const supportedLocaleScalar = new GraphQLScalarType({
  name: "SupportedLocale",
  description: "Supported bedside locale.",
  serialize(value) {
    if (typeof value !== "string" || !supportedLocales.includes(value as (typeof supportedLocales)[number])) {
      throw new TypeError("SupportedLocale must be a valid supported locale");
    }

    return value;
  },
  parseValue(value) {
    if (typeof value !== "string" || !supportedLocales.includes(value as (typeof supportedLocales)[number])) {
      throw new TypeError("SupportedLocale must be a valid supported locale");
    }

    return value;
  },
  parseLiteral(ast) {
    if (
      ast.kind !== Kind.STRING ||
      !supportedLocales.includes(ast.value as (typeof supportedLocales)[number])
    ) {
      throw new TypeError("SupportedLocale must be a valid supported locale");
    }

    return ast.value;
  },
});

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
  SupportedLocale: supportedLocaleScalar,
  TemplateKey: templateKeyScalar,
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
