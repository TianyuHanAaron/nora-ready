import {
  createSafetyClientForExecutionMode,
  createWorkflowOrchestrator,
} from "./index.js";
import { createWorkflowServer } from "./server.js";

const host = process.env.WORKFLOW_HOST ?? "0.0.0.0";
const port = Number(process.env.WORKFLOW_PORT ?? "4010");
const edgeAiSafetyUrl = process.env.NORA_EDGE_AI_SAFETY_URL ?? null;
const executionMode =
  process.env.WORKFLOW_EXECUTION_MODE ??
  (edgeAiSafetyUrl ? "edge_ai_http" : "in_process_stub");
const policyVersion =
  process.env.NORA_POLICY_VERSION ?? "patient-response-policy@0.1.0";
const brokerVersion =
  process.env.NORA_BROKER_VERSION ?? "nora-broker@0.1.0";
const edgeAiSafetyTimeoutMs = Number(
  process.env.NORA_EDGE_AI_SAFETY_TIMEOUT_MS ?? "21000",
);

const orchestrator = createWorkflowOrchestrator({
  safetyClient: createSafetyClientForExecutionMode({
    executionMode,
    policyVersion,
    brokerVersion,
    edgeAiSafetyUrl,
    edgeAiSafetyTimeoutMs,
  }),
  policyVersion,
  brokerVersion,
});

const app = await createWorkflowServer({
  orchestrator,
  host,
  port,
});

try {
  await app.listen({
    host,
    port,
  });

  app.log.info(
    {
      serviceName: "@nora/workflow",
      host,
      port,
    },
    "NORA workflow service started",
  );
} catch (error) {
  app.log.error({ err: error }, "Failed to start workflow service");
  process.exit(1);
}
