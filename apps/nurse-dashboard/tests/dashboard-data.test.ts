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
      status: "new",
    });
    expect(surface.emergencyLocks[0]).toMatchObject({
      taskId: "emergency-escalation",
      title: "Emergency Event",
    });
    expect(
      surface.tasks[0]?.availableActions.map((action) => action.targetRequestState),
    ).toEqual(["confirmed", "staff_on_the_way", "completed"]);
  });

  it("normalizes demo fallback values to canonical workflow defaults", () => {
    const surface = buildDemoSurface(
      {
        ...demoPack,
        scenarios: [
          {
            scenarioId: "routine-demo-defaults",
            title: "Routine demo defaults",
            demoBeat: 1,
            seedMode: "demo",
            patientView: "Please help with a blanket",
            expected: {
              zone: "not-a-real-zone",
              patientResponseClass: "REQUEST_RECEIVED",
              dashboardValue: "Routine operational request.",
            },
          },
        ],
      },
      "Demo fallback normalization check",
    );

    expect(surface.tasks[0]).toMatchObject({
      zone: "green",
      priority: "p2_urgent",
      status: "new",
      requestState: "received",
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
              templateKey: "request.nurse_notified.default",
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
              action: "safety_decision_recorded",
              knownAction: "safety_decision_recorded",
              outcome: "success",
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
              knownAction: "nurse_task_status_updated",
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

  it("coerces invalid live workflow metadata to safe defaults", () => {
    const task = buildDashboardTaskFromLiveTask({
      id: "task-invalid",
      bedsideRequestId: "request-invalid",
      correlationId: "corr-invalid",
      organizationCode: "NORA-DEMO",
      organizationName: "NORA Demo Hospital",
      wardCode: "WARD-A",
      wardName: "Ward A",
      roomNumber: "499",
      bedLabel: "B",
      deviceSerialNumber: "NORA-DEMO-499-B",
      deviceStatus: "mystery-status",
      zone: "unexpected-zone",
      priority: "mystery-priority",
      status: "mystery-status",
      requestState: "mystery-state",
      taskTitle: "Unexpected live payload",
      originalPatientWording: "Something odd happened",
      aiAssistedSummary: "Unexpected live payload reached the dashboard.",
      operationalSummary: "Unexpected live payload reached the dashboard.",
      recommendedAction: "Keep the item visible with safe defaults.",
      safetyReason: "Dashboard should degrade gracefully instead of trusting invalid live metadata.",
      structuredRequest: null,
      approvedAnnouncements: [],
      createdAt: "2026-04-15T10:20:30.000Z",
      bridgeDeliveries: [],
      auditEvents: [],
    } as unknown as Parameters<typeof buildDashboardTaskFromLiveTask>[0]);

    expect(task).toMatchObject({
      zone: "green",
      priority: "p2_urgent",
      status: "new",
      requestState: "nurse_notified",
      deviceStatus: "unassigned",
      deviceLabel: "NORA-DEMO-499-B · unassigned",
    });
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

  it("builds emergency lock items from red escalated tasks in created order", () => {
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

    expect(locks.map((lock) => lock.taskId)).toEqual(["task-1", "task-2"]);
    expect(locks[0]).toMatchObject({
      title: "Emergency Event",
      detail: "Blocked diagnosis request escalated to staff.",
    });
  });

  it("keeps lifecycle actions available for red escalated live tasks", () => {
    const task = buildDashboardTaskFromLiveTask({
      id: "task-emergency-1",
      bedsideRequestId: "request-emergency-1",
      correlationId: "corr-emergency-1",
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
      taskTitle: "Emergency escalation",
      originalPatientWording: "Help me now",
      aiAssistedSummary: "Emergency path preserved and escalated.",
      operationalSummary: "Emergency path preserved and escalated.",
      recommendedAction: "Attend immediately and follow the ward emergency escalation protocol.",
      safetyReason: "Emergency path preserved and escalated.",
      structuredRequest: {
        structuredRequestId: "sr-emergency-1",
        normalizedSummary: "Emergency assistance request requires immediate escalation.",
        requestCategory: "emergency",
        patientNeed: "immediate emergency assistance",
        clinicalConcern: true,
        requiresNurseVisibility: true,
        extractedSignals: ["emergency_intent"],
        language: "en",
        confidence: 1,
      },
      approvedAnnouncements: [
        {
          id: "announcement-emergency-1",
          requestState: "escalated",
          responseClass: "EMERGENCY_ESCALATED",
          templateKey: "emergency.escalated.default",
          displayText: "Emergency help is on the way.",
          speechText: "Emergency help is on the way.",
          emittedAt: "2026-04-20T01:01:00.000Z",
          emittedBy: "workflow",
        },
      ],
      createdAt: "2026-04-20T01:00:00.000Z",
      bridgeDeliveries: [],
      auditEvents: [],
    });

    expect(task.availableActions.map((action) => action.targetRequestState)).toEqual([
      "confirmed",
      "staff_on_the_way",
      "completed",
    ]);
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
