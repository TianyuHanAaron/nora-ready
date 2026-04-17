import { mkdir } from "node:fs/promises";
import Fastify from "fastify";
import { ZodError, z } from "zod";

import {
  createBridgeService,
} from "./bridge.js";
import {
  bridgeCommandSchema,
  nurseTaskSchema,
  validateBridgeCommand,
  validateNurseTask,
} from "./contracts.js";
import {
  createDashboardAdapter,
  createHl7FhirPlaceholderAdapter,
  createManualExportAdapter,
  createMockNurseCallAdapter,
  createWebhookAdapter,
} from "./adapters.js";
import type { BridgeService } from "./types.js";

const requestSchema = z
  .object({
    command: bridgeCommandSchema,
    nurseTask: nurseTaskSchema,
  })
  .strict();

export async function createBridgeServer(options?: {
  service?: BridgeService;
  manualExportDirectory?: string;
}) {
  const manualExportDirectory =
    options?.manualExportDirectory ?? "./tmp/nora-bridge-manual-exports";
  const metrics = {
    healthChecksTotal: 0,
    readinessChecksTotal: 0,
    dispatchRequestsTotal: 0,
    validationErrorsTotal: 0,
    internalErrorsTotal: 0,
  };
  const app = Fastify({ logger: true });
  const service =
    options?.service ??
    createBridgeService({
      adapters: {
        dashboard: createDashboardAdapter(),
        webhook: createWebhookAdapter(),
        mock_nurse_call: createMockNurseCallAdapter(),
        hl7_fhir_placeholder: createHl7FhirPlaceholderAdapter(),
        manual_export: createManualExportAdapter({
          directory: manualExportDirectory,
        }),
      },
    });

  app.get("/health", async () => {
    metrics.healthChecksTotal += 1;

    return {
      status: "ok",
      serviceName: "@nora/nora-bridge",
      timestamp: new Date().toISOString(),
    };
  });

  app.get("/ready", async (_request, reply) => {
    metrics.readinessChecksTotal += 1;

    try {
      await mkdir(manualExportDirectory, { recursive: true });
      reply.code(200);

      return {
        status: "ready",
        checks: {
          serviceLoaded: Boolean(service),
          manualExportDirectoryReady: true,
          manualExportDirectory,
        },
        timestamp: new Date().toISOString(),
      };
    } catch (error) {
      reply.code(503);

      return {
        status: "degraded",
        checks: {
          serviceLoaded: Boolean(service),
          manualExportDirectoryReady: false,
          manualExportDirectory,
        },
        error: error instanceof Error ? error.message : "unknown error",
        timestamp: new Date().toISOString(),
      };
    }
  });

  app.get("/metrics", async (_request, reply) => {
    reply.type("text/plain; version=0.0.4");

    return [
      "# HELP nora_bridge_up Whether the bridge process is up.",
      "# TYPE nora_bridge_up gauge",
      "nora_bridge_up 1",
      "# HELP nora_bridge_dispatch_requests_total Number of bridge dispatch requests received.",
      "# TYPE nora_bridge_dispatch_requests_total counter",
      `nora_bridge_dispatch_requests_total ${metrics.dispatchRequestsTotal}`,
      "# HELP nora_bridge_validation_errors_total Number of bridge validation failures.",
      "# TYPE nora_bridge_validation_errors_total counter",
      `nora_bridge_validation_errors_total ${metrics.validationErrorsTotal}`,
      "# HELP nora_bridge_internal_errors_total Number of internal bridge errors.",
      "# TYPE nora_bridge_internal_errors_total counter",
      `nora_bridge_internal_errors_total ${metrics.internalErrorsTotal}`,
      "# HELP nora_bridge_readiness_checks_total Number of readiness checks served.",
      "# TYPE nora_bridge_readiness_checks_total counter",
      `nora_bridge_readiness_checks_total ${metrics.readinessChecksTotal}`,
    ].join("\n");
  });

  app.post("/bridge/dispatch", async (request, reply) => {
    const parsed = requestSchema.parse(request.body);
    metrics.dispatchRequestsTotal += 1;
    const outcome = await service.dispatch({
      command: validateBridgeCommand(parsed.command),
      nurseTask: validateNurseTask(parsed.nurseTask),
    });
    reply.code(200);
    return outcome;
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
    request.log.error({ err: error }, "NORA bridge server error");
    reply.code(500).send({
      error: "internal_server_error",
      message: "Unexpected NORA bridge failure",
    });
  });

  return app;
}
