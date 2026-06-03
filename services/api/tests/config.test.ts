import { describe, expect, it } from "vitest";

import { loadConfig } from "../src/config.js";

describe("API config", () => {
  it("requires an explicit workflow execution mode outside test environments", () => {
    expect(() =>
      loadConfig({
        NORA_ENV: "local",
        API_PORT: "4000",
        API_HOST: "127.0.0.1",
        API_GRAPHQL_PATH: "/graphql",
        API_LOG_LEVEL: "info",
        NORA_LLM_MODE: "edge_ai_service",
        NORA_POLICY_VERSION: "patient-response-policy@0.1.0",
        NORA_BROKER_VERSION: "nora-broker@0.1.0",
        NORA_REQUIRE_OPERATOR_AUTH: "true",
        NORA_REQUIRE_MACHINE_AUTH: "true",
        NORA_OPERATOR_JWT_SECRET: "nora_local_dev_operator_secret_change_me",
        NORA_MACHINE_SHARED_TOKEN: "nora_local_dev_machine_token_change_me",
      }),
    ).toThrow(/WORKFLOW_EXECUTION_MODE must be set explicitly/i);
  });

  it("allows an explicit local edge-ai workflow mode", () => {
    const config = loadConfig({
      NORA_ENV: "local",
      API_PORT: "4000",
      API_HOST: "127.0.0.1",
      API_GRAPHQL_PATH: "/graphql",
      API_LOG_LEVEL: "info",
      WORKFLOW_EXECUTION_MODE: "edge_ai_http",
      NORA_EDGE_AI_SAFETY_URL: "http://127.0.0.1:4020",
      NORA_LLM_MODE: "edge_ai_service",
      NORA_POLICY_VERSION: "patient-response-policy@0.1.0",
      NORA_BROKER_VERSION: "nora-broker@0.1.0",
      NORA_REQUIRE_OPERATOR_AUTH: "true",
      NORA_REQUIRE_MACHINE_AUTH: "true",
      NORA_OPERATOR_JWT_SECRET: "nora_local_dev_operator_secret_change_me",
      NORA_MACHINE_SHARED_TOKEN: "nora_local_dev_machine_token_change_me",
    });

    expect(config.workflowExecutionMode).toBe("edge_ai_http");
    expect(config.edgeAiSafetyUrl).toBe("http://127.0.0.1:4020");
  });
});
