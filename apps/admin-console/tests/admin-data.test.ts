import { describe, expect, it } from "vitest";

import { loadAdminConsoleModel } from "../lib/admin-data";

describe("admin console data loading", () => {
  it("falls back to explicit simulation when runtime config is missing", async () => {
    const model = await loadAdminConsoleModel({
      env: {
        NORA_ADMIN_DATA_MODE: "auto",
      },
    });

    expect(model.mode).toBe("demo");
    expect(model.sourceDetail).toContain("configuration is incomplete");
    expect(model.snapshot.facilities.length).toBeGreaterThan(0);
    expect(model.snapshot.messageCatalog.responseClasses.length).toBeGreaterThan(0);
    expect(model.snapshot.policyBoundary?.enabledLocales).toContain("en-AU");
  });

  it("loads the live admin snapshot when GraphQL config is present", async () => {
    const model = await loadAdminConsoleModel({
      env: {
        NORA_ADMIN_DATA_MODE: "live",
        NORA_API_GRAPHQL_URL: "http://127.0.0.1:4400/graphql",
        NORA_OPERATOR_BEARER_TOKEN: "test-token",
      },
      fetchImpl: async () =>
        new Response(
          JSON.stringify({
            data: {
              viewerAccess: {
                actorId: "ops.demo",
                actorType: "admin",
                role: "ops_admin",
                organizationCode: "NORA-DEMO",
                wardCode: "WARD-A",
                permissions: ["config:read", "config:write"],
              },
              platformStatus: {
                databaseConfigured: true,
                databaseReachable: true,
                workflowExecutionMode: "in_process_stub",
                llmMode: "stub",
                policyVersion: "patient-response-policy@0.1.0",
                brokerVersion: "nora-broker@0.1.0",
              },
              adminConsoleSnapshot: {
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
                    "EMERGENCY_ESCALATED",
                  ],
                  messageCatalogVersion: "nora-message-catalog@0.1.0",
                  responseClassCatalogVersion:
                    "nora-response-class-catalog@0.1.0",
                  escalationMode: "nurse_visible",
                  integrationFallbackMode: "manual_export",
                  policyVersion: "patient-response-policy@0.1.0",
                  brokerVersion: "nora-broker@0.1.0",
                  updatedAt: "2026-04-16T06:10:00.000Z",
                  updatedByActorId: "ops.demo",
                },
                messageCatalog: {
                  messageCatalogVersion: "nora-message-catalog@0.1.0",
                  responseClassCatalogVersion:
                    "nora-response-class-catalog@0.1.0",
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
                roleCapabilities: [],
              },
            },
          }),
          {
            status: 200,
            headers: {
              "content-type": "application/json",
            },
          },
        ),
    });

    expect(model.mode).toBe("live");
    expect(model.viewerAccess?.role).toBe("ops_admin");
    expect(model.platformStatus.databaseReachable).toBe(true);
    expect(model.snapshot.policyBoundary?.messageCatalogVersion).toBe(
      "nora-message-catalog@0.1.0",
    );
    expect(model.snapshot.messageCatalog.templates[0]?.templateKey).toBe(
      "request.received.default",
    );
  });
});
