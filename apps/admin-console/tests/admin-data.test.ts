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
                policyBoundary: null,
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
  });
});
