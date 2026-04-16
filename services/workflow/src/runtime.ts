import { createHttpSafetyClient } from "./http-safety-client.js";
import { createStubSafetyClient } from "./stub-safety-client.js";
import type { SafetyClient } from "./types.js";

export type WorkflowExecutionMode = "in_process_stub" | "edge_ai_http";

export function coerceWorkflowExecutionMode(
  value: string | null | undefined,
): WorkflowExecutionMode {
  return value === "edge_ai_http" ? "edge_ai_http" : "in_process_stub";
}

export function createSafetyClientForExecutionMode(options: {
  executionMode: string | null | undefined;
  policyVersion: string;
  brokerVersion: string;
  edgeAiSafetyUrl?: string | null;
  edgeAiSafetyTimeoutMs?: number;
  fetchImpl?: typeof fetch;
}): SafetyClient {
  const mode = coerceWorkflowExecutionMode(options.executionMode);

  if (mode === "edge_ai_http") {
    if (!options.edgeAiSafetyUrl) {
      throw new Error(
        "NORA_EDGE_AI_SAFETY_URL is required when WORKFLOW_EXECUTION_MODE=edge_ai_http.",
      );
    }

    return createHttpSafetyClient({
      baseUrl: options.edgeAiSafetyUrl,
      policyVersion: options.policyVersion,
      brokerVersion: options.brokerVersion,
      ...(typeof options.edgeAiSafetyTimeoutMs === "number"
        ? { timeoutMs: options.edgeAiSafetyTimeoutMs }
        : {}),
      ...(options.fetchImpl ? { fetchImpl: options.fetchImpl } : {}),
    });
  }

  return createStubSafetyClient({
    policyVersion: options.policyVersion,
    brokerVersion: options.brokerVersion,
  });
}
