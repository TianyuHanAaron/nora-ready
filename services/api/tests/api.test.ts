import { describe, expect, it } from "vitest";
import type { WorkflowAssessment, WorkflowOrchestrator } from "@nora/workflow";

import { mintOperatorToken } from "../src/auth/identity.js";
import type { AppConfig } from "../src/config.js";
import { buildApp } from "../src/app.js";
import type {
  AdminConsoleSnapshot,
  AdminFacilityRow,
  AuditEventWrite,
  ApprovedAnnouncementView,
  BedsideIngestResult,
  DashboardTaskView,
  DemoSeedSummary,
  DeviceBedsideInput,
  IntegrationAdapterView,
  MachineActor,
  NurseTaskFilters,
  NurseTaskTransitionState,
  NurseTaskView,
  OperatorActor,
  PolicyBoundaryView,
  StructuredRequestView,
  TransitionNurseTaskInput,
  UpdatePolicyBoundaryInput,
  UpsertIntegrationAdapterInput,
  UpsertPilotBedConfigInput,
} from "../src/domain/models.js";
import type { DatabaseGateway } from "../src/db/client.js";

function testConfig(): AppConfig {
  return {
    environment: "test",
    port: 4400,
    host: "127.0.0.1",
    graphqlPath: "/graphql",
    logLevel: "silent",
    databaseUrl: "postgresql://test:test@localhost:5432/nora_test",
    workflowExecutionMode: "in_process_stub",
    llmMode: "stub",
    edgeAiSafetyUrl: null,
    edgeAiSafetyTimeoutMs: 8000,
    policyVersion: "patient-response-policy@0.1.0",
    brokerVersion: "nora-broker@0.1.0",
    requireOperatorAuth: true,
    requireMachineAuth: true,
    operatorJwtSecret: "nora_local_dev_operator_secret_change_me",
    machineSharedToken: "nora_local_dev_machine_token_change_me",
    serviceName: "@nora/api",
    serviceVersion: "0.1.0",
  };
}

function createDatabaseStub(overrides: Partial<DatabaseGateway> = {}): DatabaseGateway {
  const emptyStructuredRequest: StructuredRequestView = {
    structuredRequestId: "structured-1",
    normalizedSummary: "Patient requests water.",
    requestCategory: "food_water",
    patientNeed: "Water assistance",
    clinicalConcern: false,
    requiresNurseVisibility: true,
    extractedSignals: ["water"],
    language: "en",
    confidence: 0.96,
  };
  const initialAnnouncement: ApprovedAnnouncementView = {
    id: "announcement-1",
    requestState: "received",
    responseClass: "REQUEST_RECEIVED",
    templateKey: "request.received.default",
    displayText: "Request received.",
    speechText: "Request received.",
    emittedAt: "2026-04-16T06:00:00.000Z",
    emittedBy: "workflow-service",
  };
  const defaultDashboardTask: DashboardTaskView = {
    id: "task-1",
    bedsideRequestId: "request-1",
    correlationId: "corr-1",
    organizationCode: "NORA-DEMO",
    organizationName: "NORA Demo Hospital",
    wardCode: "WARD-A",
    wardName: "Ward A",
    roomNumber: "401",
    bedLabel: "A",
    deviceSerialNumber: "NORA-DEMO-401-A",
    deviceStatus: "online",
    zone: "green",
    priority: "p3_routine",
    status: "new",
    requestState: "received",
    emergencyFlag: false,
    emergencyFlagReason: null,
    flagSource: "none",
    taskTitle: "Food or water request",
    originalPatientWording: "I need water",
    aiAssistedSummary:
      "Structured request suggests a non-clinical food or water need.",
    operationalSummary:
      "Patient is asking for food or water assistance and the request is safe to route operationally.",
    recommendedAction: "Assist the patient with water or food needs.",
    safetyReason: "The request is operational and non-clinical.",
    structuredRequest: emptyStructuredRequest,
    approvedAnnouncements: [initialAnnouncement],
    createdAt: "2026-04-16T06:00:00.000Z",
    bridgeDeliveries: [],
    auditEvents: [],
  };

  return {
    ping: async () => true,
    close: async () => undefined,
    seedDemoTenant: async (): Promise<DemoSeedSummary> => ({
      organizationCode: "NORA-DEMO",
      wardCode: "WARD-A",
      roomNumber: "401",
      bedLabel: "A",
      deviceSerialNumber: "NORA-DEMO-401-A",
      seededTaskCount: 0,
    }),
    listNurseTasks: async (
      _filters: NurseTaskFilters,
      _actor: OperatorActor,
    ): Promise<NurseTaskView[]> => [],
    listDashboardTasks: async (
      _filters: NurseTaskFilters,
      _actor: OperatorActor,
    ): Promise<DashboardTaskView[]> => [],
    transitionNurseTask: async (
      input: TransitionNurseTaskInput,
      _actor: OperatorActor,
    ): Promise<DashboardTaskView> => ({
      ...defaultDashboardTask,
      id: input.nurseTaskId,
      status:
        input.targetRequestState === "completed"
          ? "completed"
          : input.targetRequestState === "confirmed"
            ? "acknowledged"
            : "in_progress",
      requestState: input.targetRequestState,
      approvedAnnouncements: [
        {
          ...initialAnnouncement,
          id: "announcement-transition-1",
          requestState: input.targetRequestState,
          responseClass:
            input.targetRequestState === "confirmed"
              ? "REQUEST_CONFIRMED"
              : input.targetRequestState === "staff_on_the_way"
                ? "STAFF_ON_THE_WAY"
                : input.targetRequestState === "completed"
                  ? "REQUEST_COMPLETED"
                  : "REQUEST_IN_PROGRESS",
          templateKey:
            input.targetRequestState === "confirmed"
              ? "request.confirmed.default"
              : input.targetRequestState === "staff_on_the_way"
                ? "request.staff_on_the_way.default"
                : input.targetRequestState === "completed"
                  ? "request.completed.default"
                  : "request.in_progress.default",
          displayText:
            input.targetRequestState === "confirmed"
              ? "Your request has been confirmed."
              : input.targetRequestState === "staff_on_the_way"
                ? "A nurse is on the way."
                : input.targetRequestState === "completed"
                  ? "Your request has been completed."
                  : "Your request is still in progress.",
        },
      ],
      auditEvents: [
        {
          id: "audit-transition-1",
          occurredAt: "2026-04-16T06:20:00.000Z",
          actorType: "staff",
          actorId: "nurse.demo",
          resourceType: "nurse_task",
          resourceId: input.nurseTaskId,
          action: "nurse_task_status_updated",
          outcome: "success",
          summary: "Operator transitioned the workflow state.",
          safetyImpact: "amber",
          policyVersion: "patient-response-policy@0.1.0",
        },
      ],
    }),
    getAdminConsoleSnapshot: async (): Promise<AdminConsoleSnapshot> => ({
      facilities: [],
      integrations: [],
      policyBoundary: {
        organizationCode: "NORA-DEMO",
        translationEnabled: true,
        voiceInputEnabled: false,
        clarifierLimit: 1,
        enabledLocales: ["en-AU"],
        enabledResponseClasses: [
          "REQUEST_RECEIVED",
          "NURSE_NOTIFIED",
          "REQUEST_CONFIRMED",
          "STAFF_ON_THE_WAY",
          "REQUEST_IN_PROGRESS",
          "REQUEST_COMPLETED",
          "INTERPRETER_REQUESTED",
          "EMERGENCY_ESCALATED",
          "DEGRADED_MODE",
          "REDIRECT_TO_STAFF",
          "REQUEST_NOT_UNDERSTOOD",
          "UNSUPPORTED_REQUEST",
        ],
        messageCatalogVersion: "nora-message-catalog@0.1.0",
        responseClassCatalogVersion: "nora-response-class-catalog@0.1.0",
        escalationMode: "nurse_visible",
        integrationFallbackMode: "manual_export",
        policyVersion: "patient-response-policy@0.1.0",
        brokerVersion: "nora-broker@0.1.0",
        updatedAt: "2026-04-16T07:25:00.000Z",
        updatedByActorId: "ops.demo",
      },
      messageCatalog: {
        messageCatalogVersion: "nora-message-catalog@0.1.0",
        responseClassCatalogVersion: "nora-response-class-catalog@0.1.0",
        supportedLocales: ["en-AU"],
        responseClasses: [
          {
            responseClass: "REQUEST_RECEIVED",
            defaultTemplateKey: "request.received.default",
            description:
              "Initial acknowledgement that a bounded bedside request was captured.",
            required: true,
          },
          {
            responseClass: "REQUEST_CONFIRMED",
            defaultTemplateKey: "request.confirmed.default",
            description: "Operational status update used after staff confirm the request.",
            required: false,
          },
        ],
        templates: [
          {
            locale: "en-AU",
            responseClass: "REQUEST_RECEIVED",
            templateKey: "request.received.default",
            displayText: "Request received.",
            speechText: "Request received.",
          },
          {
            locale: "en-AU",
            responseClass: "REQUEST_CONFIRMED",
            templateKey: "request.confirmed.default",
            displayText: "Your request has been confirmed.",
            speechText: "Your request has been confirmed.",
          },
        ],
      },
      recentConfigChanges: [],
      roleCapabilities: [],
    }),
    upsertPilotBedConfig: async (
      input: UpsertPilotBedConfigInput,
      _actor: OperatorActor,
    ): Promise<AdminFacilityRow> => ({
      bedId: "bed-1",
      organizationCode: input.organizationCode,
      organizationName: input.organizationName,
      wardCode: input.wardCode,
      wardName: input.wardName,
      roomNumber: input.roomNumber,
      bedLabel: input.bedLabel,
      deviceSerialNumber: input.deviceSerialNumber,
      deviceStatus: input.deviceStatus ?? "online",
      firmwareVersion: input.firmwareVersion ?? null,
      lastSeenAt: null,
    }),
    upsertIntegrationAdapter: async (
      input: UpsertIntegrationAdapterInput,
      actor: OperatorActor,
    ): Promise<IntegrationAdapterView> => ({
      id: "adapter-1",
      organizationCode: input.organizationCode,
      adapterKey: input.adapterKey,
      displayName: input.displayName,
      adapterType: input.adapterType,
      mode: input.mode,
      enabled: input.enabled,
      endpointUrl: input.endpointUrl ?? null,
      secretStatus: input.secretRef ? "external_secret_ref" : "not_configured",
      secretRef: input.secretRef ?? null,
      notes: input.notes ?? null,
      updatedAt: "2026-04-16T07:20:00.000Z",
      updatedByActorId: actor.actorId,
    }),
    updatePolicyBoundary: async (
      input: UpdatePolicyBoundaryInput,
      actor: OperatorActor,
      versions: {
        policyVersion: string;
        brokerVersion: string;
      },
    ): Promise<PolicyBoundaryView> => ({
      organizationCode: input.organizationCode,
      translationEnabled: input.translationEnabled,
      voiceInputEnabled: input.voiceInputEnabled,
      clarifierLimit: input.clarifierLimit,
      enabledLocales: input.enabledLocales,
      enabledResponseClasses: input.enabledResponseClasses,
      messageCatalogVersion: "nora-message-catalog@0.1.0",
      responseClassCatalogVersion: "nora-response-class-catalog@0.1.0",
      escalationMode: "nurse_visible",
      integrationFallbackMode: input.integrationFallbackMode,
      policyVersion: versions.policyVersion,
      brokerVersion: versions.brokerVersion,
      updatedAt: "2026-04-16T07:25:00.000Z",
      updatedByActorId: actor.actorId,
    }),
    persistWorkflowAssessment: async (
      input: DeviceBedsideInput,
      _actor: MachineActor,
      assessment: WorkflowAssessment,
    ): Promise<BedsideIngestResult> => ({
      acceptedEventId: input.eventId,
      bedsideRequestId: "request-1",
      nurseTaskId: "task-1",
      zone: assessment.zoneDecision.zone,
      priority: assessment.nurseTask.priority,
      requestState: assessment.requestLifecycle.currentState,
      responseClass: assessment.patientResponse.responseClass,
      templateKey: assessment.patientResponse.templateKey,
      displayText: assessment.patientResponse.displayText,
      speechText: assessment.patientResponse.speechText ?? null,
      auditEventIds: ["audit-1", "audit-2"],
    }),
    appendAuditEvent: async (
      _event: AuditEventWrite,
    ): Promise<{ auditEventId: string }> => ({
      auditEventId: "audit-ingress-1",
    }),
    ...overrides,
  };
}

function createWorkflowStub(
  overrides: Partial<WorkflowAssessment> = {},
): WorkflowOrchestrator {
  const baseAssessment: WorkflowAssessment = {
    structuredRequest: {
      structuredRequestId: "structured-1",
      correlationId: "corr-1",
      originalText: "I need water",
      normalizedSummary: "Patient requests water.",
      requestCategory: "food_water",
      patientNeed: "Water assistance",
      clinicalConcern: false,
      requiresNurseVisibility: true,
      extractedSignals: ["water"],
      language: "en",
      confidence: 0.96,
    },
    zoneDecision: {
      zoneDecisionId: "zone-1",
      correlationId: "corr-1",
      zone: "green",
      reasons: ["Non-clinical operational request."],
      blockedCategories: ["none"],
      nurseVisibilityRequired: true,
      emergencyPathRequired: false,
      clarificationAllowed: false,
      maxClarificationCount: 0,
      confidence: 0.96,
      decidedBy: {
        policyVersion: "patient-response-policy@0.1.0",
        brokerVersion: "nora-broker@0.1.0",
        classifierVersions: {
          strategy: "stub",
        },
      },
    },
    safetyDisposition: {
      escalationAction: "notify_nurse",
      nurseVisibilityRequired: true,
      brokerDecision: "approved",
      degradedMode: false,
    },
    requestLifecycle: {
      currentState: "received",
      responseClass: "REQUEST_RECEIVED",
      templateKey: "request.received.default",
      displayText: "Request received.",
      speechText: "Request received.",
      bridgeIntent: "notify_nurse_queue",
      auditAction: "request_received",
      escalationAction: "notify_nurse",
      transitions: [
        {
          transitionId: "transition-1",
          fromState: null,
          toState: "received",
          triggeredBy: "bedside_input",
          occurredAt: "2026-04-16T06:00:00.000Z",
          reason:
            "Green operational request is accepted into workflow as received before later staff confirmation.",
          responseClass: "REQUEST_RECEIVED",
          templateKey: "request.received.default",
          auditAction: "request_received",
        },
      ],
    },
    patientResponse: {
      responseDecisionId: "response-1",
      correlationId: "corr-1",
      responseClass: "REQUEST_RECEIVED",
      templateKey: "request.received.default",
      displayText: "Request received.",
      speechText: "Request received.",
      brokerDecision: "approved",
      nurseNotificationCreated: true,
    },
    nurseTask: {
      priority: "p3_routine",
      taskTitle: "Food or water request",
      aiAssistedSummary:
        "Structured request suggests a non-clinical food or water need.",
      operationalSummary:
        "Patient is asking for food or water assistance and the request is safe to route operationally.",
      recommendedAction: "Assist the patient with water or food needs.",
      safetyReason: "The request is operational and non-clinical.",
      originalPatientWording: "I need water",
    },
  };

  return {
    async processBedsideInput() {
      return {
        ...baseAssessment,
        ...overrides,
      };
    },
    applyLifecycleEvent(assessment) {
      return assessment;
    },
  };
}

describe("NORA API workflow foundation", () => {
  it("returns health metadata", async () => {
    const app = await buildApp({
      config: testConfig(),
      database: createDatabaseStub(),
      workflow: createWorkflowStub(),
    });

    const response = await app.inject({
      method: "GET",
      url: "/health",
    });

    expect(response.statusCode).toBe(200);
    expect(response.json()).toMatchObject({
      status: "ok",
      serviceName: "@nora/api",
      environment: "test",
      graphqlPath: "/graphql",
    });

    await app.close();
  });

  it("returns degraded readiness when the database is unavailable", async () => {
    const app = await buildApp({
      config: testConfig(),
      database: createDatabaseStub({
        ping: async () => false,
      }),
      workflow: createWorkflowStub(),
    });

    const response = await app.inject({
      method: "GET",
      url: "/ready",
    });

    expect(response.statusCode).toBe(503);
    expect(response.json()).toMatchObject({
      status: "degraded",
      checks: {
        databaseConfigured: true,
        databaseReachable: false,
      },
    });

    await app.close();
  });

  it("serves the Apollo GraphQL service info query", async () => {
    const app = await buildApp({
      config: testConfig(),
      database: createDatabaseStub(),
      workflow: createWorkflowStub(),
    });

    const response = await app.inject({
      method: "POST",
      url: "/graphql",
      payload: {
        query:
          "{ serviceInfo { serviceName serviceVersion environment graphqlPath databaseConfigured } }",
      },
    });

    expect(response.statusCode).toBe(200);
    expect(response.json()).toEqual({
      data: {
        serviceInfo: {
          serviceName: "@nora/api",
          serviceVersion: "0.1.0",
          environment: "test",
          graphqlPath: "/graphql",
          databaseConfigured: true,
        },
      },
    });

    await app.close();
  });

  it("accepts device ingress events on the REST path", async () => {
    const app = await buildApp({
      config: testConfig(),
      database: createDatabaseStub(),
      workflow: createWorkflowStub(),
    });

    const response = await app.inject({
      method: "POST",
      url: "/device/events",
      headers: {
        "x-nora-machine-token": testConfig().machineSharedToken,
        "x-nora-machine-id": "device-agent-1",
      },
      payload: {
        correlationId: "7f3ecb2b-6647-4128-aa32-54e7fd2ef851",
        schemaVersion: "0.1.0",
        source: "bedside-ui",
        occurredAt: "2026-04-15T10:15:30.000Z",
        eventType: "bedside_input",
        payload: {
          deviceSerialNumber: "NORA-DEMO-401-A",
          inputMode: "text",
          rawText: "I need water",
          locale: "en",
          isEmergencyIntent: false,
        },
      },
    });

    expect(response.statusCode).toBe(202);
    expect(response.json()).toMatchObject({
      status: "accepted",
      route: "/device/events",
      bedsideRequestId: "request-1",
      nurseTaskId: "task-1",
      zone: "green",
      responseClass: "REQUEST_RECEIVED",
      templateKey: "request.received.default",
      displayText: "Request received.",
      speechText: "Request received.",
    });

    await app.close();
  });

  it("accepts degraded bedside assessments without surfacing a server error", async () => {
    const app = await buildApp({
      config: testConfig(),
      database: createDatabaseStub(),
      workflow: createWorkflowStub({
        zoneDecision: {
          zoneDecisionId: "zone-degraded-1",
          correlationId: "corr-degraded-1",
          zone: "amber",
          reasons: ["Safety service was unavailable, so degraded mode remains staff-visible."],
          blockedCategories: ["none"],
          nurseVisibilityRequired: true,
          emergencyPathRequired: false,
          clarificationAllowed: false,
          maxClarificationCount: 0,
          confidence: 0.72,
          decidedBy: {
            policyVersion: "patient-response-policy@0.1.0",
            brokerVersion: "nora-broker@0.1.0",
            classifierVersions: {
              strategy: "phrasefree_fallback",
            },
          },
        },
        safetyDisposition: {
          escalationAction: "degraded_notify_staff",
          nurseVisibilityRequired: true,
          brokerDecision: "replaced",
          degradedMode: true,
          blockedResponseClass: "NURSE_NOTIFIED",
          blockedTemplateKey: "request.nurse_notified.default",
        },
        requestLifecycle: {
          currentState: "degraded",
          responseClass: "DEGRADED_MODE",
          templateKey: "system.degraded.default",
          displayText: "NORA is having trouble reaching the full system, but staff are still being notified.",
          speechText: "NORA is having trouble reaching the full system, but staff are still being notified.",
          bridgeIntent: "degraded_manual_followup",
          auditAction: "request_degraded",
          escalationAction: "degraded_notify_staff",
          transitions: [
            {
              transitionId: "transition-degraded-1",
              fromState: null,
              toState: "degraded",
              triggeredBy: "degraded_fallback",
              occurredAt: "2026-04-20T00:00:00.000Z",
              reason: "Safety service unavailable; degraded bedside messaging preserved.",
              responseClass: "DEGRADED_MODE",
              templateKey: "system.degraded.default",
              auditAction: "request_degraded",
            },
          ],
        },
        patientResponse: {
          responseDecisionId: "response-degraded-1",
          correlationId: "corr-degraded-1",
          responseClass: "DEGRADED_MODE",
          templateKey: "system.degraded.default",
          displayText: "NORA is having trouble reaching the full system, but staff are still being notified.",
          speechText: "NORA is having trouble reaching the full system, but staff are still being notified.",
          brokerDecision: "replaced",
          nurseNotificationCreated: true,
        },
      }),
    });

    const response = await app.inject({
      method: "POST",
      url: "/device/events",
      headers: {
        "x-nora-machine-token": testConfig().machineSharedToken,
        "x-nora-machine-id": "device-agent-1",
      },
      payload: {
        correlationId: "6631f432-3678-4d61-b0fa-5898c63d93f1",
        schemaVersion: "0.1.0",
        source: "bedside-ui",
        occurredAt: "2026-04-20T00:00:00.000Z",
        eventType: "bedside_input",
        payload: {
          deviceSerialNumber: "NORA-DEMO-401-A",
          inputMode: "text",
          rawText: "I need water",
          locale: "en",
          isEmergencyIntent: false,
        },
      },
    });

    expect(response.statusCode).toBe(202);
    expect(response.json()).toMatchObject({
      status: "accepted",
      route: "/device/events",
      zone: "amber",
      responseClass: "DEGRADED_MODE",
      templateKey: "system.degraded.default",
      displayText:
        "NORA is having trouble reaching the full system, but staff are still being notified.",
    });

    await app.close();
  });

  it("requires operator authentication for nurse task queries", async () => {
    const app = await buildApp({
      config: testConfig(),
      database: createDatabaseStub(),
      workflow: createWorkflowStub(),
    });

    const response = await app.inject({
      method: "POST",
      url: "/graphql",
      payload: {
        query: "{ nurseTasks { id taskTitle } }",
      },
    });

    expect(response.statusCode).toBe(200);
    expect(response.json()).toMatchObject({
      errors: [
        {
          message: "Operator authentication required",
          extensions: {
            code: "UNAUTHENTICATED",
          },
        },
      ],
    });

    await app.close();
  });

  it("returns nurse tasks for an authenticated operator", async () => {
    const config = testConfig();
    const token = await mintOperatorToken(config, {
      subject: "nurse.demo",
      role: "nurse",
      organizationCode: "NORA-DEMO",
      wardCode: "WARD-A",
    });

    const app = await buildApp({
      config,
      database: createDatabaseStub({
        listNurseTasks: async (): Promise<NurseTaskView[]> => [
          {
            id: "task-1",
            bedsideRequestId: "request-1",
            correlationId: "corr-1",
            organizationCode: "NORA-DEMO",
            organizationName: "NORA Demo Hospital",
            wardCode: "WARD-A",
            wardName: "Ward A",
            roomNumber: "401",
            bedLabel: "A",
            deviceSerialNumber: "NORA-DEMO-401-A",
            deviceStatus: "online",
            zone: "amber",
            priority: "p3_routine",
            status: "new",
            requestState: "received",
            taskTitle: "Patient request awaiting manual review",
            originalPatientWording: "I need water",
            aiAssistedSummary:
              "AI workflow not yet enabled. Original wording preserved for manual review: I need water",
            operationalSummary:
              "Manual bedside review is required before richer automation is enabled.",
            recommendedAction:
              "Review the patient request at bedside and complete manual triage.",
            safetyReason:
              "Fallback routing keeps the patient workflow safe by requiring staff review before any richer automation is introduced.",
            structuredRequest: {
              structuredRequestId: "structured-1",
              normalizedSummary: "Patient requests water.",
              requestCategory: "food_water",
              patientNeed: "Water assistance",
              clinicalConcern: false,
              requiresNurseVisibility: true,
              extractedSignals: ["water"],
              language: "en",
              confidence: 0.95,
            },
            approvedAnnouncements: [],
            createdAt: "2026-04-15T10:15:30.000Z",
          },
        ],
      }),
      workflow: createWorkflowStub(),
    });

    const response = await app.inject({
      method: "POST",
      url: "/graphql",
      headers: {
        authorization: `Bearer ${token}`,
      },
      payload: {
        query:
          "{ viewerAccess { actorId role organizationCode wardCode } nurseTasks(limit: 10) { id wardCode roomNumber bedLabel zone status taskTitle } }",
      },
    });

    expect(response.statusCode).toBe(200);
    expect(response.json()).toEqual({
      data: {
        viewerAccess: {
          actorId: "nurse.demo",
          role: "nurse",
          organizationCode: "NORA-DEMO",
          wardCode: "WARD-A",
        },
        nurseTasks: [
          {
            id: "task-1",
            wardCode: "WARD-A",
            roomNumber: "401",
            bedLabel: "A",
            zone: "amber",
            status: "new",
            taskTitle: "Patient request awaiting manual review",
          },
        ],
      },
    });

    await app.close();
  });

  it("returns workflow execution mode in platform status", async () => {
    const app = await buildApp({
      config: testConfig(),
      database: createDatabaseStub(),
      workflow: createWorkflowStub(),
    });

    const response = await app.inject({
      method: "POST",
      url: "/graphql",
      payload: {
        query:
          "{ platformStatus { databaseConfigured databaseReachable workflowExecutionMode llmMode policyVersion brokerVersion } }",
      },
    });

    expect(response.statusCode).toBe(200);
    expect(response.json()).toEqual({
      data: {
        platformStatus: {
          databaseConfigured: true,
          databaseReachable: true,
          workflowExecutionMode: "in_process_stub",
          llmMode: "stub",
          policyVersion: "patient-response-policy@0.1.0",
          brokerVersion: "nora-broker@0.1.0",
        },
      },
    });

    await app.close();
  });

  it("returns dashboard tasks with audit and bridge details", async () => {
    const config = testConfig();
    const token = await mintOperatorToken(config, {
      subject: "ward.manager",
      role: "ward_manager",
      organizationCode: "NORA-DEMO",
      wardCode: "WARD-A",
    });

    const app = await buildApp({
      config,
      database: createDatabaseStub({
        listDashboardTasks: async (): Promise<DashboardTaskView[]> => [
          {
            id: "task-1",
            bedsideRequestId: "request-1",
            correlationId: "corr-1",
            organizationCode: "NORA-DEMO",
            organizationName: "NORA Demo Hospital",
            wardCode: "WARD-A",
            wardName: "Ward A",
            roomNumber: "401",
            bedLabel: "A",
            deviceSerialNumber: "NORA-DEMO-401-A",
            deviceStatus: "online",
            zone: "red",
            priority: "p1_critical",
            status: "escalated",
            requestState: "escalated",
            emergencyFlag: true,
            emergencyFlagReason: "Emergency intent bypasses any freeform bedside path.",
            flagSource: "workflow_priority",
            taskTitle: "Emergency escalation preserved",
            originalPatientWording: "Help now",
            aiAssistedSummary: "Emergency intent detected and routed to staff.",
            operationalSummary:
              "Emergency escalation remains staff-visible and bypasses any chat-like path.",
            recommendedAction: "Attend immediately and confirm the emergency path.",
            safetyReason: "Emergency intent bypasses any freeform bedside path.",
            structuredRequest: {
              structuredRequestId: "structured-red-1",
              normalizedSummary: "Emergency intent detected and routed to staff.",
              requestCategory: "emergency",
              patientNeed: "Immediate emergency assistance",
              clinicalConcern: true,
              requiresNurseVisibility: true,
              extractedSignals: ["emergency"],
              language: "en",
              confidence: 0.99,
            },
            approvedAnnouncements: [
              {
                id: "announce-1",
                requestState: "escalated",
                responseClass: "EMERGENCY_ESCALATED",
                templateKey: "emergency.escalated.default",
                displayText: "Emergency help is being requested now.",
                speechText: "Emergency help is being requested now.",
                emittedAt: "2026-04-15T10:15:31.000Z",
                emittedBy: "workflow-service",
              },
            ],
            createdAt: "2026-04-15T10:15:30.000Z",
            bridgeDeliveries: [
              {
                id: "bridge-1",
                commandType: "nurse_call_trigger",
                destination: "legacy_controller",
                deliveryStatus: "failed",
                attempts: 2,
                lastAttemptAt: "2026-04-15T10:15:35.000Z",
                deliveredAt: null,
                createdAt: "2026-04-15T10:15:30.000Z",
              },
            ],
            auditEvents: [
              {
                id: "audit-1",
                occurredAt: "2026-04-15T10:15:30.000Z",
                actorType: "service",
                actorId: "workflow",
                resourceType: "zone_decision",
                resourceId: "zone-1",
                action: "zone_classified",
                outcome: "red",
                summary: "Emergency request classified as red.",
                safetyImpact: "red",
                policyVersion: "patient-response-policy@0.1.0",
              },
            ],
          },
        ],
      }),
      workflow: createWorkflowStub(),
    });

    const response = await app.inject({
      method: "POST",
      url: "/graphql",
      headers: {
        authorization: `Bearer ${token}`,
      },
      payload: {
        query: `
          query Dashboard {
            dashboardTasks(limit: 10) {
              id
              zone
              status
              emergencyFlag
              emergencyFlagReason
              flagSource
              taskTitle
              bridgeDeliveries {
                id
                deliveryStatus
              }
              auditEvents {
                id
                action
                outcome
              }
            }
          }
        `,
      },
    });

    expect(response.statusCode).toBe(200);
    expect(response.json()).toEqual({
      data: {
        dashboardTasks: [
          {
            id: "task-1",
            zone: "red",
            status: "escalated",
            emergencyFlag: true,
            emergencyFlagReason: "Emergency intent bypasses any freeform bedside path.",
            flagSource: "workflow_priority",
            taskTitle: "Emergency escalation preserved",
            bridgeDeliveries: [
              {
                id: "bridge-1",
                deliveryStatus: "failed",
              },
            ],
            auditEvents: [
              {
                id: "audit-1",
                action: "zone_classified",
                outcome: "red",
              },
            ],
          },
        ],
      },
    });

    await app.close();
  });

  it("allows a nurse to transition a task workflow state and returns updated announcement history", async () => {
    const config = testConfig();
    const token = await mintOperatorToken(config, {
      subject: "nurse.demo",
      role: "nurse",
      organizationCode: "NORA-DEMO",
      wardCode: "WARD-A",
    });

    const app = await buildApp({
      config,
      database: createDatabaseStub({
        transitionNurseTask: async (): Promise<DashboardTaskView> => ({
          id: "task-1",
          bedsideRequestId: "request-1",
          correlationId: "corr-1",
          organizationCode: "NORA-DEMO",
          organizationName: "NORA Demo Hospital",
          wardCode: "WARD-A",
          wardName: "Ward A",
          roomNumber: "401",
          bedLabel: "A",
          deviceSerialNumber: "NORA-DEMO-401-A",
          deviceStatus: "online",
          zone: "amber",
          priority: "p2_urgent",
          status: "acknowledged",
          requestState: "confirmed",
          emergencyFlag: false,
          emergencyFlagReason: null,
          flagSource: "none",
          taskTitle: "Symptom review required",
          originalPatientWording: "I feel dizzy",
          aiAssistedSummary: "Possible symptom report requiring nurse review.",
          operationalSummary:
            "Patient reported dizziness and the task remains nurse-visible.",
          recommendedAction: "Attend soon and confirm the symptom report.",
          safetyReason: "Symptom-bearing request must stay nurse-visible.",
          structuredRequest: {
            structuredRequestId: "structured-1",
            normalizedSummary: "Patient reports dizziness.",
            requestCategory: "symptom",
            patientNeed: "Symptom review",
            clinicalConcern: true,
            requiresNurseVisibility: true,
            extractedSignals: ["dizzy"],
            language: "en",
            confidence: 0.92,
          },
          approvedAnnouncements: [
            {
              id: "announcement-1",
              requestState: "received",
              responseClass: "REQUEST_RECEIVED",
              templateKey: "request.received.default",
              displayText: "Request received.",
              speechText: "Request received.",
              emittedAt: "2026-04-16T06:00:00.000Z",
              emittedBy: "workflow-service",
            },
            {
              id: "announcement-2",
              requestState: "confirmed",
              responseClass: "REQUEST_CONFIRMED",
              templateKey: "request.confirmed.default",
              displayText: "Your request has been confirmed.",
              speechText: "Your request has been confirmed.",
              emittedAt: "2026-04-16T06:10:00.000Z",
              emittedBy: "nurse.demo",
            },
          ],
          createdAt: "2026-04-16T06:00:00.000Z",
          bridgeDeliveries: [],
          auditEvents: [
            {
              id: "audit-1",
              occurredAt: "2026-04-16T06:10:00.000Z",
              actorType: "staff",
              actorId: "nurse.demo",
              resourceType: "nurse_task",
              resourceId: "task-1",
              action: "nurse_task_status_updated",
              outcome: "success",
              summary: "Staff confirmed the request.",
              safetyImpact: "amber",
              policyVersion: "patient-response-policy@0.1.0",
            },
          ],
        }),
      }),
      workflow: createWorkflowStub(),
    });

    const response = await app.inject({
      method: "POST",
      url: "/graphql",
      headers: {
        authorization: `Bearer ${token}`,
      },
      payload: {
        query: `
          mutation TransitionTask($input: NurseTaskTransitionInput!) {
            transitionNurseTask(input: $input) {
              id
              status
              requestState
              approvedAnnouncements {
                requestState
                responseClass
                displayText
              }
            }
          }
        `,
        variables: {
          input: {
            nurseTaskId: "task-1",
            targetRequestState: "confirmed",
          },
        },
      },
    });

    expect(response.statusCode).toBe(200);
    expect(response.json()).toEqual({
      data: {
        transitionNurseTask: {
          id: "task-1",
          status: "acknowledged",
          requestState: "confirmed",
          approvedAnnouncements: [
            {
              requestState: "received",
              responseClass: "REQUEST_RECEIVED",
              displayText: "Request received.",
            },
            {
              requestState: "confirmed",
              responseClass: "REQUEST_CONFIRMED",
              displayText: "Your request has been confirmed.",
            },
          ],
        },
      },
    });

    await app.close();
  });

  it("returns the admin console snapshot for an authenticated auditor", async () => {
    const config = testConfig();
    const token = await mintOperatorToken(config, {
      subject: "audit.demo",
      role: "auditor",
      organizationCode: "NORA-DEMO",
      actorType: "admin",
    });

    const app = await buildApp({
      config,
      database: createDatabaseStub({
        getAdminConsoleSnapshot: async (): Promise<AdminConsoleSnapshot> => ({
          facilities: [
            {
              bedId: "bed-1",
              organizationCode: "NORA-DEMO",
              organizationName: "NORA Demo Hospital",
              wardCode: "WARD-A",
              wardName: "Ward A",
              roomNumber: "401",
              bedLabel: "A",
              deviceSerialNumber: "NORA-DEMO-401-A",
              deviceStatus: "online",
              firmwareVersion: "pilot-0.1.0",
              lastSeenAt: "2026-04-16T06:30:00.000Z",
            },
          ],
          integrations: [],
          policyBoundary: {
            organizationCode: "NORA-DEMO",
            translationEnabled: true,
            voiceInputEnabled: false,
            clarifierLimit: 1,
            enabledLocales: ["en-AU"],
            enabledResponseClasses: [
              "REQUEST_RECEIVED",
              "NURSE_NOTIFIED",
              "EMERGENCY_ESCALATED",
            ],
            messageCatalogVersion: "nora-message-catalog@0.1.0",
            responseClassCatalogVersion: "nora-response-class-catalog@0.1.0",
            escalationMode: "nurse_visible",
            integrationFallbackMode: "manual_export",
            policyVersion: config.policyVersion,
            brokerVersion: config.brokerVersion,
            updatedAt: "2026-04-16T07:05:00.000Z",
            updatedByActorId: "ops.demo",
          },
          messageCatalog: {
            messageCatalogVersion: "nora-message-catalog@0.1.0",
            responseClassCatalogVersion: "nora-response-class-catalog@0.1.0",
            supportedLocales: ["en-AU"],
            responseClasses: [
              {
                responseClass: "REQUEST_RECEIVED",
                defaultTemplateKey: "request.received.default",
                description: "Initial acknowledgement.",
                required: true,
              },
            ],
            templates: [
              {
                locale: "en-AU",
                responseClass: "REQUEST_RECEIVED",
                templateKey: "request.received.default",
                displayText: "Request received.",
                speechText: "Request received.",
              },
            ],
          },
          recentConfigChanges: [],
          roleCapabilities: [
            {
              role: "auditor",
              label: "Auditor",
              scope: "Read-only audit and configuration review.",
              permissions: ["audit:read", "config:read"],
            },
          ],
        }),
      }),
      workflow: createWorkflowStub(),
    });

    const response = await app.inject({
      method: "POST",
      url: "/graphql",
      headers: {
        authorization: `Bearer ${token}`,
      },
      payload: {
        query: `
          query AdminSnapshot {
            adminConsoleSnapshot {
              facilities {
                wardCode
                roomNumber
                bedLabel
              }
              roleCapabilities {
                role
                permissions
              }
            }
          }
        `,
      },
    });

    expect(response.statusCode).toBe(200);
    expect(response.json()).toEqual({
      data: {
        adminConsoleSnapshot: {
          facilities: [
            {
              wardCode: "WARD-A",
              roomNumber: "401",
              bedLabel: "A",
            },
          ],
          roleCapabilities: [
            {
              role: "auditor",
              permissions: ["audit:read", "config:read"],
            },
          ],
        },
      },
    });

    await app.close();
  });

  it("rejects admin configuration mutations for disallowed roles", async () => {
    const config = testConfig();
    const token = await mintOperatorToken(config, {
      subject: "nurse.demo",
      role: "nurse",
      organizationCode: "NORA-DEMO",
      wardCode: "WARD-A",
    });

    const app = await buildApp({
      config,
      database: createDatabaseStub(),
      workflow: createWorkflowStub(),
    });

    const response = await app.inject({
      method: "POST",
      url: "/graphql",
      headers: {
        authorization: `Bearer ${token}`,
      },
      payload: {
        query: `
          mutation DeniedBedUpdate {
            upsertPilotBedConfig(
              input: {
                organizationCode: "NORA-DEMO"
                organizationName: "NORA Demo Hospital"
                wardCode: "WARD-A"
                wardName: "Ward A"
                roomNumber: "401"
                bedLabel: "A"
                deviceSerialNumber: "NORA-DEMO-401-A"
                deviceStatus: "online"
              }
            ) {
              bedId
            }
          }
        `,
      },
    });

    expect(response.statusCode).toBe(200);
    expect(response.json()).toMatchObject({
      errors: [
        {
          message: "Operator role does not have access to this admin action",
          extensions: {
            code: "FORBIDDEN",
          },
        },
      ],
    });

    await app.close();
  });

  it("updates the policy boundary for ops admins and appends an audit event", async () => {
    const config = testConfig();
    const token = await mintOperatorToken(config, {
      subject: "ops.demo",
      role: "ops_admin",
      organizationCode: "NORA-DEMO",
      actorType: "admin",
    });
    const auditWrites: AuditEventWrite[] = [];

    const app = await buildApp({
      config,
      database: createDatabaseStub({
        updatePolicyBoundary: async (): Promise<PolicyBoundaryView> => ({
          organizationCode: "NORA-DEMO",
          translationEnabled: true,
          voiceInputEnabled: false,
          clarifierLimit: 1,
          enabledLocales: ["en-AU"],
          enabledResponseClasses: [
            "REQUEST_RECEIVED",
            "NURSE_NOTIFIED",
            "REQUEST_CONFIRMED",
            "EMERGENCY_ESCALATED",
            "DEGRADED_MODE",
            "REDIRECT_TO_STAFF",
            "REQUEST_NOT_UNDERSTOOD",
            "UNSUPPORTED_REQUEST",
          ],
          messageCatalogVersion: "nora-message-catalog@0.1.0",
          responseClassCatalogVersion: "nora-response-class-catalog@0.1.0",
          escalationMode: "nurse_visible",
          integrationFallbackMode: "manual_export",
          policyVersion: config.policyVersion,
          brokerVersion: config.brokerVersion,
          updatedAt: "2026-04-16T08:20:00.000Z",
          updatedByActorId: "ops.demo",
        }),
        appendAuditEvent: async (event: AuditEventWrite) => {
          auditWrites.push(event);
          return {
            auditEventId: "audit-policy-1",
          };
        },
      }),
      workflow: createWorkflowStub(),
    });

    const response = await app.inject({
      method: "POST",
      url: "/graphql",
      headers: {
        authorization: `Bearer ${token}`,
      },
      payload: {
        query: `
          mutation UpdatePolicyBoundary {
            updatePolicyBoundary(
              input: {
                organizationCode: "NORA-DEMO"
                translationEnabled: true
                voiceInputEnabled: false
                clarifierLimit: 1
                enabledLocales: ["en-AU"]
                enabledResponseClasses: [
                  "REQUEST_RECEIVED"
                  "NURSE_NOTIFIED"
                  "REQUEST_CONFIRMED"
                  "EMERGENCY_ESCALATED"
                  "DEGRADED_MODE"
                  "REDIRECT_TO_STAFF"
                  "REQUEST_NOT_UNDERSTOOD"
                  "UNSUPPORTED_REQUEST"
                ]
                integrationFallbackMode: "manual_export"
              }
            ) {
              organizationCode
              clarifierLimit
              enabledLocales
              enabledResponseClasses
              messageCatalogVersion
              escalationMode
              policyVersion
            }
          }
        `,
      },
    });

    expect(response.statusCode).toBe(200);
    expect(response.json()).toEqual({
      data: {
        updatePolicyBoundary: {
          organizationCode: "NORA-DEMO",
          clarifierLimit: 1,
          enabledLocales: ["en-AU"],
          enabledResponseClasses: [
            "REQUEST_RECEIVED",
            "NURSE_NOTIFIED",
            "REQUEST_CONFIRMED",
            "EMERGENCY_ESCALATED",
            "DEGRADED_MODE",
            "REDIRECT_TO_STAFF",
            "REQUEST_NOT_UNDERSTOOD",
            "UNSUPPORTED_REQUEST",
          ],
          messageCatalogVersion: "nora-message-catalog@0.1.0",
          escalationMode: "nurse_visible",
          policyVersion: "patient-response-policy@0.1.0",
        },
      },
    });
    expect(auditWrites).toHaveLength(3);
    expect(auditWrites[0]).toMatchObject({
      actorType: "admin",
      actorId: "ops.demo",
      action: "admin_policy_boundary_updated",
      outcome: "success",
      resourceType: "policy_boundary",
      resourceId: "NORA-DEMO",
      policyVersion: "patient-response-policy@0.1.0",
    });
    expect(auditWrites[1]).toMatchObject({
      action: "admin_message_catalog_boundary_updated",
      resourceType: "message_catalog",
      resourceId: "NORA-DEMO",
    });
    expect(auditWrites[2]).toMatchObject({
      action: "admin_response_class_boundary_updated",
      resourceType: "response_class_boundary",
      resourceId: "NORA-DEMO",
    });

    await app.close();
  });

  it("returns the admin console snapshot for an authenticated pilot admin", async () => {
    const config = testConfig();
    const token = await mintOperatorToken(config, {
      subject: "ops.demo",
      role: "ops_admin",
      organizationCode: "NORA-DEMO",
      actorType: "admin",
    });

    const app = await buildApp({
      config,
      database: createDatabaseStub({
        getAdminConsoleSnapshot: async (): Promise<AdminConsoleSnapshot> => ({
          facilities: [
            {
              bedId: "bed-1",
              organizationCode: "NORA-DEMO",
              organizationName: "NORA Demo Hospital",
              wardCode: "WARD-A",
              wardName: "Ward A",
              roomNumber: "401",
              bedLabel: "A",
              deviceSerialNumber: "NORA-DEMO-401-A",
              deviceStatus: "online",
              firmwareVersion: "pilot-0.1.0",
              lastSeenAt: "2026-04-16T07:15:00.000Z",
            },
          ],
          integrations: [],
          policyBoundary: {
            organizationCode: "NORA-DEMO",
            translationEnabled: true,
            voiceInputEnabled: false,
            clarifierLimit: 1,
            enabledLocales: ["en-AU"],
            enabledResponseClasses: [
              "REQUEST_RECEIVED",
              "NURSE_NOTIFIED",
              "EMERGENCY_ESCALATED",
            ],
            messageCatalogVersion: "nora-message-catalog@0.1.0",
            responseClassCatalogVersion: "nora-response-class-catalog@0.1.0",
            escalationMode: "nurse_visible",
            integrationFallbackMode: "manual_export",
            policyVersion: config.policyVersion,
            brokerVersion: config.brokerVersion,
            updatedAt: "2026-04-16T07:20:00.000Z",
            updatedByActorId: "ops.demo",
          },
          messageCatalog: {
            messageCatalogVersion: "nora-message-catalog@0.1.0",
            responseClassCatalogVersion: "nora-response-class-catalog@0.1.0",
            supportedLocales: ["en-AU"],
            responseClasses: [
              {
                responseClass: "REQUEST_RECEIVED",
                defaultTemplateKey: "request.received.default",
                description: "Initial acknowledgement.",
                required: true,
              },
            ],
            templates: [
              {
                locale: "en-AU",
                responseClass: "REQUEST_RECEIVED",
                templateKey: "request.received.default",
                displayText: "Request received.",
                speechText: "Request received.",
              },
            ],
          },
          recentConfigChanges: [
            {
              id: "audit-1",
              occurredAt: "2026-04-16T07:21:00.000Z",
              actorType: "admin",
              actorId: "ops.demo",
              resourceType: "policy_boundary",
              resourceId: "NORA-DEMO",
              action: "admin_policy_boundary_updated",
              outcome: "success",
              summary: "Operator updated policy boundaries for NORA-DEMO.",
              safetyImpact: "amber",
              policyVersion: config.policyVersion,
            },
            {
              id: "audit-2",
              occurredAt: "2026-04-16T07:22:00.000Z",
              actorType: "admin",
              actorId: "ops.demo",
              resourceType: "response_class_boundary",
              resourceId: "NORA-DEMO",
              action: "admin_response_class_boundary_updated",
              outcome: "success",
              summary: "Operator updated response class enablement for NORA-DEMO.",
              safetyImpact: "amber",
              policyVersion: config.policyVersion,
            },
          ],
          roleCapabilities: [
            {
              role: "ops_admin",
              label: "Ops Admin",
              scope: "Organization-level pilot setup.",
              permissions: ["config:read", "config:write", "audit:read"],
            },
          ],
        }),
      }),
      workflow: createWorkflowStub(),
    });

    const response = await app.inject({
      method: "POST",
      url: "/graphql",
      headers: {
        authorization: `Bearer ${token}`,
      },
      payload: {
        query: `
          query AdminSnapshot {
            adminConsoleSnapshot {
              facilities {
                bedId
                wardCode
                bedLabel
                deviceSerialNumber
              }
              policyBoundary {
                organizationCode
                clarifierLimit
                integrationFallbackMode
              }
              messageCatalog {
                messageCatalogVersion
                supportedLocales
              }
              recentConfigChanges {
                action
                resourceType
              }
              roleCapabilities {
                role
                permissions
              }
            }
          }
        `,
      },
    });

    expect(response.statusCode).toBe(200);
    expect(response.json()).toEqual({
      data: {
        adminConsoleSnapshot: {
          facilities: [
            {
              bedId: "bed-1",
              wardCode: "WARD-A",
              bedLabel: "A",
              deviceSerialNumber: "NORA-DEMO-401-A",
            },
          ],
          policyBoundary: {
            organizationCode: "NORA-DEMO",
            clarifierLimit: 1,
            integrationFallbackMode: "manual_export",
          },
          recentConfigChanges: [
            {
              action: "admin_policy_boundary_updated",
              resourceType: "policy_boundary",
            },
            {
              action: "admin_response_class_boundary_updated",
              resourceType: "response_class_boundary",
            },
          ],
          messageCatalog: {
            messageCatalogVersion: "nora-message-catalog@0.1.0",
            supportedLocales: ["en-AU"],
          },
          roleCapabilities: [
            {
              role: "ops_admin",
              permissions: ["config:read", "config:write", "audit:read"],
            },
          ],
        },
      },
    });

    await app.close();
  });

  it("writes an attributable audit event when bed configuration changes", async () => {
    const config = testConfig();
    const token = await mintOperatorToken(config, {
      subject: "ward.manager",
      role: "ward_manager",
      organizationCode: "NORA-DEMO",
      wardCode: "WARD-A",
      actorType: "admin",
    });
    const auditWrites: AuditEventWrite[] = [];

    const app = await buildApp({
      config,
      database: createDatabaseStub({
        appendAuditEvent: async (event) => {
          auditWrites.push(event);
          return { auditEventId: "audit-bed-1" };
        },
      }),
      workflow: createWorkflowStub(),
    });

    const response = await app.inject({
      method: "POST",
      url: "/graphql",
      headers: {
        authorization: `Bearer ${token}`,
      },
      payload: {
        query: `
          mutation UpsertPilotBed($input: PilotBedConfigInput!) {
            upsertPilotBedConfig(input: $input) {
              bedId
              wardCode
              roomNumber
              bedLabel
              deviceSerialNumber
            }
          }
        `,
        variables: {
          input: {
            organizationCode: "NORA-DEMO",
            organizationName: "NORA Demo Hospital",
            wardCode: "WARD-A",
            wardName: "Ward A",
            roomNumber: "402",
            bedLabel: "B",
            deviceSerialNumber: "NORA-DEMO-402-B",
            firmwareVersion: "pilot-0.1.0",
            deviceStatus: "online",
          },
        },
      },
    });

    expect(response.statusCode).toBe(200);
    expect(response.json()).toEqual({
      data: {
        upsertPilotBedConfig: {
          bedId: "bed-1",
          wardCode: "WARD-A",
          roomNumber: "402",
          bedLabel: "B",
          deviceSerialNumber: "NORA-DEMO-402-B",
        },
      },
    });
    expect(auditWrites).toHaveLength(1);
    expect(auditWrites[0]).toMatchObject({
      actorType: "admin",
      actorId: "ward.manager",
      action: "admin_bed_config_upserted",
      outcome: "success",
      resourceType: "device_assignment",
      resourceId: "NORA-DEMO:WARD-A:402:B",
      safetyImpact: "amber",
      payload: {
        organizationCode: "NORA-DEMO",
        wardCode: "WARD-A",
        roomNumber: "402",
        bedLabel: "B",
        deviceSerialNumber: "NORA-DEMO-402-B",
      },
    });

    await app.close();
  });

  it("blocks policy mutation for an integration admin to preserve least privilege", async () => {
    const config = testConfig();
    const token = await mintOperatorToken(config, {
      subject: "integration.demo",
      role: "integration_admin",
      organizationCode: "NORA-DEMO",
      actorType: "admin",
    });

    const app = await buildApp({
      config,
      database: createDatabaseStub(),
      workflow: createWorkflowStub(),
    });

    const response = await app.inject({
      method: "POST",
      url: "/graphql",
      headers: {
        authorization: `Bearer ${token}`,
      },
      payload: {
        query: `
          mutation UpdatePolicyBoundary($input: PolicyBoundaryInput!) {
            updatePolicyBoundary(input: $input) {
              organizationCode
            }
          }
        `,
        variables: {
          input: {
            organizationCode: "NORA-DEMO",
            translationEnabled: true,
            voiceInputEnabled: false,
            clarifierLimit: 1,
            enabledLocales: ["en-AU"],
            enabledResponseClasses: [
              "REQUEST_RECEIVED",
              "NURSE_NOTIFIED",
              "EMERGENCY_ESCALATED",
              "DEGRADED_MODE",
              "REDIRECT_TO_STAFF",
              "REQUEST_NOT_UNDERSTOOD",
              "UNSUPPORTED_REQUEST",
            ],
            integrationFallbackMode: "manual_export",
          },
        },
      },
    });

    expect(response.statusCode).toBe(200);
    expect(response.json()).toMatchObject({
      errors: [
        {
          message: "Operator role does not have access to this admin action",
          extensions: {
            code: "FORBIDDEN",
          },
        },
      ],
    });

    await app.close();
  });

  it("updates an integration adapter for integration admins and appends an audit event", async () => {
    const config = testConfig();
    const token = await mintOperatorToken(config, {
      subject: "integration.demo",
      role: "integration_admin",
      organizationCode: "NORA-DEMO",
      actorType: "admin",
    });
    const auditWrites: AuditEventWrite[] = [];

    const app = await buildApp({
      config,
      database: createDatabaseStub({
        upsertIntegrationAdapter: async (
          input: UpsertIntegrationAdapterInput,
        ): Promise<IntegrationAdapterView> => ({
          id: "adapter-1",
          organizationCode: input.organizationCode,
          adapterKey: input.adapterKey,
          displayName: input.displayName,
          adapterType: input.adapterType,
          mode: input.mode,
          enabled: input.enabled,
          endpointUrl: input.endpointUrl ?? null,
          secretStatus: "external_secret_ref",
          secretRef: input.secretRef ?? null,
          notes: input.notes ?? null,
          updatedAt: "2026-04-16T08:40:00.000Z",
          updatedByActorId: "integration.demo",
        }),
        appendAuditEvent: async (event: AuditEventWrite) => {
          auditWrites.push(event);
          return {
            auditEventId: "audit-integration-1",
          };
        },
      }),
      workflow: createWorkflowStub(),
    });

    const response = await app.inject({
      method: "POST",
      url: "/graphql",
      headers: {
        authorization: `Bearer ${token}`,
      },
      payload: {
        query: `
          mutation UpdateIntegrationAdapter {
            upsertIntegrationAdapter(
              input: {
                organizationCode: "NORA-DEMO"
                adapterKey: "bridge-simulator"
                displayName: "Bridge Simulator"
                adapterType: "bridge"
                mode: "simulator"
                enabled: true
                endpointUrl: "http://localhost:4401/events"
                secretRef: "env://NORA_BRIDGE_SIMULATOR_SECRET"
                notes: "Pilot-safe adapter."
              }
            ) {
              adapterKey
              mode
              secretStatus
            }
          }
        `,
      },
    });

    expect(response.statusCode).toBe(200);
    expect(response.json()).toEqual({
      data: {
        upsertIntegrationAdapter: {
          adapterKey: "bridge-simulator",
          mode: "simulator",
          secretStatus: "external_secret_ref",
        },
      },
    });
    expect(auditWrites).toHaveLength(1);
    expect(auditWrites[0]).toMatchObject({
      actorType: "admin",
      actorId: "integration.demo",
      action: "admin_integration_adapter_upserted",
      outcome: "success",
      resourceType: "integration_adapter",
      resourceId: "NORA-DEMO:bridge-simulator",
      policyVersion: "patient-response-policy@0.1.0",
    });

    await app.close();
  });
});
