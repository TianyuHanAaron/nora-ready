import { describe, expect, it } from "vitest";

import {
  buildDemoSurface,
  buildLiveSurface,
  loadDashboardSurfaceData,
} from "../lib/dashboard-data";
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
          correlationId: "corr-1",
          organizationCode: "NORA-DEMO",
          organizationName: "NORA Demo Hospital",
          wardCode: "WARD-A",
          wardName: "Ward A",
          roomNumber: "401",
          bedLabel: "A",
          zone: "amber",
          priority: "p2_urgent",
          status: "new",
          taskTitle: "Symptom review required",
          originalPatientWording: "I feel dizzy",
          aiAssistedSummary: "Possible symptom report requiring nurse review.",
          recommendedAction: "Attend soon and confirm the symptom report.",
          safetyReason: "Symptom-bearing request must stay nurse-visible.",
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
      ],
    });

    expect(surface.mode).toBe("live");
    expect(surface.tasks[0]).toMatchObject({
      zone: "amber",
      location: "Ward A · 401A",
      status: "new",
    });
    expect(surface.tasks[0]?.bridgeItems[0]?.detail).toContain("No bridge delivery event");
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
