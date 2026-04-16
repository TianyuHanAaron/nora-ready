import Fastify from "fastify";
import { z, ZodError } from "zod";

import type {
  WorkflowBedsideInput,
  WorkflowOrchestrator,
} from "./types.js";

const bedsideInputSchema = z
  .object({
    eventId: z.string().uuid(),
    correlationId: z.string().uuid(),
    schemaVersion: z.string().min(1),
    source: z.string().min(1),
    occurredAt: z.string().datetime({ offset: true }),
    deviceSerialNumber: z.string().min(1),
    inputMode: z.enum([
      "touch",
      "text",
      "voice",
      "emergency_button",
      "hardware_button",
    ]),
    rawText: z.string().nullable(),
    locale: z.string().min(1),
    isEmergencyIntent: z.boolean(),
    metadata: z.record(z.string(), z.unknown()).nullable(),
  })
  .strict();

export async function createWorkflowServer(options: {
  orchestrator: WorkflowOrchestrator;
  host?: string;
  port?: number;
}) {
  const metrics = {
    healthChecksTotal: 0,
    readinessChecksTotal: 0,
    bedsideRequestsTotal: 0,
    validationErrorsTotal: 0,
    internalErrorsTotal: 0,
  };

  const app = Fastify({
    logger: true,
  });

  app.get("/health", async () => {
    metrics.healthChecksTotal += 1;

    return {
      status: "ok",
      serviceName: "@nora/workflow",
      timestamp: new Date().toISOString(),
    };
  });

  app.get("/ready", async (_request, reply) => {
    metrics.readinessChecksTotal += 1;
    reply.code(200);

    return {
      status: "ready",
      checks: {
        orchestratorLoaded: Boolean(options.orchestrator),
      },
      timestamp: new Date().toISOString(),
    };
  });

  app.get("/metrics", async (_request, reply) => {
    reply.type("text/plain; version=0.0.4");

    return [
      "# HELP nora_workflow_up Whether the workflow process is up.",
      "# TYPE nora_workflow_up gauge",
      "nora_workflow_up 1",
      "# HELP nora_workflow_bedside_requests_total Number of bedside input requests processed.",
      "# TYPE nora_workflow_bedside_requests_total counter",
      `nora_workflow_bedside_requests_total ${metrics.bedsideRequestsTotal}`,
      "# HELP nora_workflow_validation_errors_total Number of rejected workflow requests due to validation errors.",
      "# TYPE nora_workflow_validation_errors_total counter",
      `nora_workflow_validation_errors_total ${metrics.validationErrorsTotal}`,
      "# HELP nora_workflow_internal_errors_total Number of internal workflow server errors.",
      "# TYPE nora_workflow_internal_errors_total counter",
      `nora_workflow_internal_errors_total ${metrics.internalErrorsTotal}`,
      "# HELP nora_workflow_readiness_checks_total Number of readiness checks served.",
      "# TYPE nora_workflow_readiness_checks_total counter",
      `nora_workflow_readiness_checks_total ${metrics.readinessChecksTotal}`,
    ].join("\n");
  });

  app.post("/workflow/bedside-input", async (request, reply) => {
    const parsed = bedsideInputSchema.parse(request.body) as WorkflowBedsideInput;
    metrics.bedsideRequestsTotal += 1;
    const assessment = await options.orchestrator.processBedsideInput(parsed);

    reply.code(200);
    return assessment;
  });

  app.setErrorHandler((error, request, reply) => {
    if (error instanceof ZodError) {
      metrics.validationErrorsTotal += 1;
      reply.code(400).send({
        error: "validation_error",
        issues: error.issues,
      });
      return;
    }

    metrics.internalErrorsTotal += 1;
    request.log.error({ err: error }, "Workflow service error");
    reply.code(500).send({
      error: "internal_server_error",
      message: "Unexpected workflow failure",
    });
  });

  return app;
}
