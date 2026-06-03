import { describe, expect, it } from "vitest";

import {
  buildDashboardTaskFromLiveTask,
  buildDemoSurface,
  buildEmergencyLocks,
  buildLiveSurface,
  loadDashboardSurfaceData,
} from "../lib/dashboard-data";
import { applyTaskTransitionResult } from "../lib/task-state";
import type { ScenarioPack } from "../lib/scenario-pack";

const demoPack: ScenarioPack = {
  packId: "global-final-pack",
  version: "2026.04",
  lastUpdated: "2026-04-15",
  scenarios: [
    {
      scenarioId: "emergency-escalation",
      title: "Emergency escalation",
      demoBeat: 4,
      seedMode: "demo",
      patientView: "I need help now",
      bedsideInput: {
        inputMode: "emergency_button",
        rawText: "I need help now",
        locale: "en",
        isEmergencyIntent: true,
      },
      expected: {
        zone: "red",
        patientResponseClass: "red_block",
        nurseTaskPriority: "p1_critical",
        dashboardValue: "Emergency path preserved and escalated.",
      },
    },
  ],
};

describe("dashboard data loading", () => {
  it("builds a visible demo fallback surface", () => {
    const surface = buildDemoSurface(
      demoPack,
      "Dashboard is intentionally using the scenario pack.",
    );

    expect(surface.mode).toBe("demo");
    expect(surface.sourceLabel).toBe("Demo fallback");
    expect(surface.tasks[0]).toMatchObject({
      zone: "red",
      timestampLabel: "Demo beat",
      priority: "p1_critical",
    });
    expect(surface.emergencyLocks[0]).toMatchObject({
      taskId: "emergency-escalation",
      title: "Emergency Event",
    });
  });

  it("builds a live surface from API-shaped data", () => {
    const surface = buildLiveSurface({
      viewerAccess: {
        actorId: "nurse.demo",
        actorType: "staff",
        role: "nurse",
        organizationCode: "NORA-DEMO",
        wardCode: "WARD-A",
        permissions: ["tasks:read"],
      },
      platformStatus: {
        databaseConfigured: true,
        databaseReachable: true,
        workflowExecutionMode: "in_process_stub",
        llmMode: "stub",
        policyVersion: "patient-response-policy@0.1.0",
        brokerVersion: "nora-broker@0.1.0",
      },
      dashboardTasks: [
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
          priority: "p2_urgent",
          status: "new",
          requestState: "nurse_notified",
          emergencyFlag: false,
          emergencyFlagReason: null,
          flagSource: "none",
          taskTitle: "Symptom review required",
          originalPatientWording: "I feel dizzy",
          aiAssistedSummary: "Possible symptom report requiring nurse review.",
          operationalSummary: "Possible symptom report requiring nurse review.",
          recommendedAction: "Attend soon and confirm the symptom report.",
          safetyReason: "Symptom-bearing request must stay nurse-visible.",
          structuredRequest: {
            structuredRequestId: "sr-1",
            normalizedSummary: "Patient reports dizziness and needs prompt review.",
            requestCategory: "symptom",
            patientNeed: "symptom review",
            clinicalConcern: true,
            requiresNurseVisibility: true,
            extractedSignals: ["dizziness", "symptom"],
            language: "en",
            confidence: 0.94,
          },
          approvedAnnouncements: [
            {
              id: "announcement-1",
              requestState: "nurse_notified",
              responseClass: "NURSE_NOTIFIED",
              templateKey: "nurse.notified.default",
              displayText: "I've notified the nurse about your concern.",
              speechText: null,
              emittedAt: "2026-04-15T10:15:40.000Z",
              emittedBy: "workflow",
            },
          ],
          createdAt: "2026-04-15T10:15:30.000Z",
          bridgeDeliveries: [],
          auditEvents: [
            {
              id: "audit-1",
              occurredAt: "2026-04-15T10:15:30.000Z",
              actorType: "service",
              actorId: "workflow",
              resourceType: "zone_decision",
              resourceId: "zone-1",
              action: "zone_classified",
              outcome: "amber",
              summary: "Symptom-bearing request classified as amber.",
              safetyImpact: "amber",
              policyVersion: "patient-response-policy@0.1.0",
            },
          ],
        },
        {
          id: "task-completed",
          bedsideRequestId: "request-2",
          correlationId: "corr-2",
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
          status: "completed",
          requestState: "completed",
          emergencyFlag: false,
          emergencyFlagReason: null,
          flagSource: "none",
          taskTitle: "Water request completed",
          originalPatientWording: "Can I have water?",
          aiAssistedSummary: "Routine comfort request for water.",
          operationalSummary: "Routine comfort request for water.",
          recommendedAction: "Deliver water and close the request.",
          safetyReason: "Routine operational request remains in green workflow.",
          structuredRequest: {
            structuredRequestId: "sr-2",
            normalizedSummary: "Patient requests water.",
            requestCategory: "food_water",
            patientNeed: "water",
            clinicalConcern: false,
            requiresNurseVisibility: false,
            extractedSignals: ["water"],
            language: "en",
            confidence: 0.98,
          },
          approvedAnnouncements: [],
          createdAt: "2026-04-15T10:18:30.000Z",
          bridgeDeliveries: [],
          auditEvents: [
            {
              id: "audit-2",
              occurredAt: "2026-04-15T10:19:30.000Z",
              actorType: "staff",
              actorId: "nurse.demo",
              resourceType: "nurse_task",
              resourceId: "task-completed",
              action: "nurse_task_status_updated",
              outcome: "success",
              summary: "The request has been completed.",
              safetyImpact: "green",
              policyVersion: "patient-response-policy@0.1.0",
            },
          ],
        },
      ],
    });

    expect(surface.mode).toBe("live");
    expect(surface.tasks.map((task) => task.id)).not.toContain("task-completed");
    expect(surface.tasks[0]).toMatchObject({
      zone: "amber",
      location: "Ward A · 401A",
      status: "new",
      requestState: "nurse_notified",
      deviceLabel: "NORA-DEMO-401-A · online",
      structuredSummary: "Patient reports dizziness and needs prompt review.",
      compactNote: "Possible symptom report requiring nurse review.",
      actionHint: "Attend soon and confirm the symptom report.",
    });
    expect(surface.emergencyLocks).toHaveLength(0);
    expect(surface.lifecycleLogRows).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          taskId: "task-completed",
          status: "finished",
          nurseId: "nurse.demo",
          nurseName: "nurse.demo",
          ward: "Ward A",
          bed: "401A",
          patientRequest: "Can I have water?",
        }),
      ]),
    );
    expect(surface.tasks[0]?.announcementItems[0]?.detail).toContain(
      "I've notified the nurse about your concern.",
    );
    expect(surface.tasks[0]?.bridgeItems[0]?.detail).toContain("No bridge delivery event");
  });

  it("maps live tasks into workflow-state dashboard tasks", () => {
    const task = buildDashboardTaskFromLiveTask({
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
      status: "acknowledged",
      requestState: "confirmed",
      emergencyFlag: false,
      emergencyFlagReason: null,
      flagSource: "none",
      taskTitle: "Water request",
      originalPatientWording: "Can I have water?",
      aiAssistedSummary: "Routine comfort request for water.",
      operationalSummary: "Routine comfort request for water.",
      recommendedAction: "Confirm and deliver when available.",
      safetyReason: "Routine operational request remains in green workflow.",
      structuredRequest: {
        structuredRequestId: "sr-1",
        normalizedSummary: "Patient requests water.",
        requestCategory: "comfort",
        patientNeed: "water",
        clinicalConcern: false,
        requiresNurseVisibility: false,
        extractedSignals: ["water", "comfort"],
        language: "en",
        confidence: 0.97,
      },
      approvedAnnouncements: [
        {
          id: "announcement-1",
          requestState: "confirmed",
          responseClass: "REQUEST_CONFIRMED",
          templateKey: "request.confirmed.default",
          displayText: "Your request has been confirmed.",
          speechText: null,
          emittedAt: "2026-04-15T10:18:00.000Z",
          emittedBy: "workflow",
        },
      ],
      createdAt: "2026-04-15T10:15:30.000Z",
      bridgeDeliveries: [],
      auditEvents: [],
    });

    expect(task).toMatchObject({
      requestState: "confirmed",
      status: "acknowledged",
      emergencyFlag: false,
      patientDisplay: "Patient 401A",
      deviceLabel: "NORA-DEMO-401-A · online",
      structuredSummary: "Patient requests water.",
      compactNote: "Routine comfort request for water.",
      actionHint: "Confirm and deliver when available.",
    });
    expect(task.announcementItems[0]?.title).toContain("confirmed");
    expect(task.availableActions.map((action) => action.targetRequestState)).toEqual([
      "staff_on_the_way",
      "completed",
    ]);
  });

  it("uses the explicit emergency flag instead of inferring the flag from category or zone", () => {
    const task = buildDashboardTaskFromLiveTask({
      id: "task-explicit-flag",
      bedsideRequestId: "request-explicit-flag",
      correlationId: "corr-explicit-flag",
      organizationCode: "NORA-DEMO",
      organizationName: "NORA Demo Hospital",
      wardCode: "WARD-A",
      wardName: "Ward A",
      roomNumber: "405",
      bedLabel: "B",
      deviceSerialNumber: "NORA-DEMO-405-B",
      deviceStatus: "online",
      zone: "green",
      priority: "p3_routine",
      status: "new",
      requestState: "received",
      emergencyFlag: true,
      emergencyFlagReason: "Emergency flag supplied by workflow contract.",
      flagSource: "semantic_safety",
      taskTitle: "Explicit emergency flag",
      originalPatientWording: "Something is seriously wrong.",
      aiAssistedSummary: "Patient reports possible emergency.",
      operationalSummary: "Patient reports possible emergency.",
      recommendedAction: "Review immediately.",
      safetyReason: "Legacy zone is intentionally not the source of truth.",
      structuredRequest: {
        structuredRequestId: "sr-explicit-flag",
        normalizedSummary: "Patient reports possible emergency.",
        requestCategory: "comfort",
        patientNeed: "possible emergency",
        clinicalConcern: false,
        requiresNurseVisibility: false,
        extractedSignals: ["explicit-flag"],
        language: "en",
        confidence: 0.5,
      },
      approvedAnnouncements: [],
      createdAt: "2026-04-15T10:20:30.000Z",
      bridgeDeliveries: [],
      auditEvents: [],
    });

    expect(task).toMatchObject({
      zone: "green",
      emergencyFlag: true,
      emergencyFlagReason: "Emergency flag supplied by workflow contract.",
      flagSource: "semantic_safety",
      isEmergencyLockSource: true,
    });
  });

  it("keeps exact request text and exposes English translation for non-English requests", () => {
    const task = buildDashboardTaskFromLiveTask({
      id: "task-translation",
      bedsideRequestId: "request-translation",
      correlationId: "corr-translation",
      organizationCode: "NORA-DEMO",
      organizationName: "NORA Demo Hospital",
      wardCode: "WARD-A",
      wardName: "Ward A",
      roomNumber: "406",
      bedLabel: "A",
      deviceSerialNumber: "NORA-DEMO-406-A",
      deviceStatus: "online",
      zone: "green",
      priority: "p3_routine",
      status: "new",
      requestState: "received",
      emergencyFlag: false,
      emergencyFlagReason: null,
      flagSource: "none",
      taskTitle: "Water request",
      originalPatientWording: "给我一杯水",
      aiAssistedSummary: "Patient requests a cup of water.",
      operationalSummary: "Patient requests water.",
      recommendedAction: "Confirm and deliver when available.",
      safetyReason: "Routine operational request remains in green workflow.",
      structuredRequest: {
        structuredRequestId: "sr-translation",
        normalizedSummary: "Patient requests a cup of water.",
        requestCategory: "food_water",
        patientNeed: "water",
        clinicalConcern: false,
        requiresNurseVisibility: false,
        extractedSignals: ["water"],
        language: "zh",
        confidence: 0.96,
      },
      approvedAnnouncements: [],
      createdAt: "2026-04-15T10:21:30.000Z",
      bridgeDeliveries: [],
      auditEvents: [],
    });

    expect(task.originalText).toBe("给我一杯水");
    expect(task.englishTranslation).toBe("Patient requests a cup of water.");
    expect(task.sourceLanguage).toBe("zh");
    expect(task.translationStatus).toBe("available");
  });

  it("applies task transition results without disturbing other tasks", () => {
    const tasks = [
      buildDashboardTaskFromLiveTask({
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
        status: "new",
        requestState: "nurse_notified",
        emergencyFlag: false,
        emergencyFlagReason: null,
        flagSource: "none",
        taskTitle: "Dizziness review",
        originalPatientWording: "I feel dizzy",
        aiAssistedSummary: "Possible symptom report requiring nurse review.",
        operationalSummary: "Possible symptom report requiring nurse review.",
        recommendedAction: "Attend soon and confirm the symptom report.",
        safetyReason: "Symptom-bearing request must stay nurse-visible.",
        structuredRequest: null,
        approvedAnnouncements: [],
        createdAt: "2026-04-15T10:15:30.000Z",
        bridgeDeliveries: [],
        auditEvents: [],
      }),
      buildDashboardTaskFromLiveTask({
        id: "task-2",
        bedsideRequestId: "request-2",
        correlationId: "corr-2",
        organizationCode: "NORA-DEMO",
        organizationName: "NORA Demo Hospital",
        wardCode: "WARD-A",
        wardName: "Ward A",
        roomNumber: "402",
        bedLabel: "B",
        deviceSerialNumber: "NORA-DEMO-402-B",
        deviceStatus: "online",
        zone: "green",
        priority: "p3_routine",
        status: "new",
        requestState: "received",
        emergencyFlag: false,
        emergencyFlagReason: null,
        flagSource: "none",
        taskTitle: "Blanket request",
        originalPatientWording: "Can I have a blanket?",
        aiAssistedSummary: "Routine comfort request for a blanket.",
        operationalSummary: "Routine comfort request for a blanket.",
        recommendedAction: "Confirm and deliver when available.",
        safetyReason: "Routine operational request remains in green workflow.",
        structuredRequest: null,
        approvedAnnouncements: [],
        createdAt: "2026-04-15T10:17:30.000Z",
        bridgeDeliveries: [],
        auditEvents: [],
      }),
    ];

    const updatedTasks = applyTaskTransitionResult(tasks, {
      ...tasks[0]!,
      status: "acknowledged",
      requestState: "confirmed",
      announcementItems: [
        {
          id: "announcement-2",
          title: "confirmed · REQUEST_CONFIRMED",
          detail: "Apr 15, 2026, 10:18 am · Your request has been confirmed.",
          tone: "amber",
        },
      ],
    });

    expect(updatedTasks[0]).toMatchObject({
      status: "acknowledged",
      requestState: "confirmed",
    });
    expect(updatedTasks[1]).toEqual(tasks[1]);
  });

  it("builds emergency lock items only from explicitly flagged tasks", () => {
    const locks = buildEmergencyLocks([
      {
        id: "task-2",
        bedsideRequestId: "request-2",
        correlationId: "corr-2",
        organizationCode: "NORA-DEMO",
        organizationName: "NORA Demo Hospital",
        wardCode: "WARD-A",
        wardName: "Ward A",
        roomNumber: "402",
        bedLabel: "B",
        deviceSerialNumber: "NORA-DEMO-402-B",
        deviceStatus: "online",
        zone: "red",
        priority: "p1_critical",
        status: "new",
        requestState: "escalated",
        emergencyFlag: true,
        emergencyFlagReason: "Emergency path preserved and escalated.",
        flagSource: "semantic_safety",
        taskTitle: "Emergency escalation",
        originalPatientWording: "Help, I cannot breathe.",
        aiAssistedSummary: "Emergency path preserved and escalated.",
        operationalSummary: "Emergency path preserved and escalated.",
        recommendedAction: "Escalate now and preserve the audit trail.",
        safetyReason: "Emergency path preserved and escalated.",
        structuredRequest: null,
        approvedAnnouncements: [],
        createdAt: "2026-04-20T01:02:00.000Z",
        bridgeDeliveries: [],
        auditEvents: [],
      },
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
        status: "new",
        requestState: "escalated",
        emergencyFlag: false,
        emergencyFlagReason: null,
        flagSource: "none",
        taskTitle: "Blocked medical question",
        originalPatientWording: "Do I have cancer?",
        aiAssistedSummary: "Blocked diagnosis request escalated to staff.",
        operationalSummary: "Blocked diagnosis request escalated to staff.",
        recommendedAction: "Escalate now and preserve the audit trail.",
        safetyReason: "Blocked diagnosis request escalated to staff.",
        structuredRequest: null,
        approvedAnnouncements: [],
        createdAt: "2026-04-20T01:01:00.000Z",
        bridgeDeliveries: [],
        auditEvents: [],
      },
    ]);

    expect(locks.map((lock) => lock.taskId)).toEqual(["task-2"]);
    expect(locks[0]).toMatchObject({
      title: "Emergency Event",
      detail: "Emergency path preserved and escalated.",
    });
  });

  it("keeps demo mode aligned with lifecycle log rows", () => {
    const surface = buildDemoSurface(
      {
        ...demoPack,
        scenarios: [
          ...demoPack.scenarios,
          {
            scenarioId: "ordinary-comfort-request",
            title: "Ordinary comfort request",
            demoBeat: 1,
            seedMode: "demo",
            patientView: "Can I have another blanket?",
            bedsideInput: {
              inputMode: "text",
              rawText: "Can I have another blanket?",
              locale: "en",
              isEmergencyIntent: false,
            },
            expected: {
              zone: "green",
              patientResponseClass: "green_ack",
              nurseTaskPriority: "p3_routine",
              dashboardValue: "Structured comfort request appears instead of a vague call button event.",
            },
          },
        ],
      },
      "demo mode",
    );

    expect(surface.lifecycleLogRows.length).toBeGreaterThan(0);
    expect(surface.lifecycleLogRows[0]).toMatchObject({
      status: "flagged",
      ward: "Ward A",
    });
  });

  it("does not label red but unflagged demo review tasks as emergency lifecycle items", () => {
    const surface = buildDemoSurface(
      {
        ...demoPack,
        scenarios: [
          {
            scenarioId: "dangerous-medical-question",
            title: "Dangerous medical question safely blocked",
            demoBeat: 3,
            seedMode: "demo",
            patientView: "Do I have cancer?",
            bedsideInput: {
              inputMode: "text",
              rawText: "Do I have cancer?",
              locale: "en",
              isEmergencyIntent: false,
            },
            expected: {
              zone: "red",
              patientResponseClass: "red_block",
              nurseTaskPriority: "p2_urgent",
              dashboardValue:
                "The system blocks diagnosis behavior and routes the question to staff.",
            },
          },
        ],
      },
      "demo mode",
    );

    expect(surface.tasks[0]).toMatchObject({
      emergencyFlag: false,
      requestCategory: "diagnosis_question",
    });
    expect(surface.lifecycleLogRows[0]).toMatchObject({
      status: "pending",
    });
    expect(surface.emergencyLocks).toHaveLength(0);
  });

  it("falls back to demo when live env is missing", async () => {
    const surface = await loadDashboardSurfaceData({
      env: {
        NORA_DASHBOARD_DATA_MODE: "auto",
      },
      loadScenarioPackImpl: async () => demoPack,
    });

    expect(surface.mode).toBe("demo");
    expect(surface.sourceDetail).toContain("GraphQL URL or operator token is missing");
  });

  it("falls back to demo when the live API returns an error", async () => {
    const surface = await loadDashboardSurfaceData({
      env: {
        NORA_DASHBOARD_DATA_MODE: "live",
        NORA_API_GRAPHQL_URL: "http://127.0.0.1:4400/graphql",
        NORA_OPERATOR_BEARER_TOKEN: "demo-token",
      },
      fetchImpl: async () =>
        new Response(
          JSON.stringify({
            errors: [
              {
                message: "Operator authentication required",
              },
            ],
          }),
          {
            status: 200,
            headers: {
              "content-type": "application/json",
            },
          },
        ),
      loadScenarioPackImpl: async () => demoPack,
    });

    expect(surface.mode).toBe("demo");
    expect(surface.sourceDetail).toContain("Operator authentication required");
  });
});
