import Fastify, { type FastifyInstance, type FastifyReply, type FastifyRequest } from "fastify";
import { z, ZodError } from "zod";

import { createSimulationState } from "./state.js";
import type {
  IntegrationSimulatorServerOptions,
  SimulationChannel,
  SimulationState,
  TimelineEntry,
} from "./types.js";

const approvedAnnouncementSchema = z
  .object({
    responseClass: z.string().min(1),
    templateKey: z.string().min(1),
    displayText: z.string().min(1),
    speechText: z.string().min(1).optional(),
  })
  .strict();

const timelinePayloadSchema = z
  .object({
    bridgeCommandId: z.string().min(1),
    bedsideRequestId: z.string().min(1),
    correlationId: z.string().min(1),
    commandType: z.enum([
      "queue_nurse_task",
      "update_nurse_task_status",
      "trigger_emergency_escalation",
      "complete_nurse_task",
      "record_device_degraded_mode",
    ]),
    requestState: z.enum([
      "received",
      "nurse_notified",
      "confirmed",
      "in_progress",
      "staff_on_the_way",
      "completed",
      "escalated",
      "degraded",
    ]),
    zone: z.enum(["green", "amber", "red"]),
    approvedAnnouncement: approvedAnnouncementSchema.optional(),
    payload: z.record(z.string(), z.unknown()),
  })
  .passthrough();

const failureUpdateSchema = z
  .object({
    channel: z.enum(["webhook", "dashboard", "mock_nurse_call"]),
    remainingFailures: z.number().int().min(0),
    errorCode: z.string().min(1).optional(),
    errorMessage: z.string().min(1).optional(),
    httpStatus: z.number().int().min(400).max(599).optional(),
  })
  .strict();

function maybeFail(
  state: SimulationState,
  channel: SimulationChannel,
): { failed: true; statusCode: number; payload: Record<string, unknown> } | { failed: false } {
  const mode = state.failures[channel];
  if (mode.remainingFailures < 1) {
    return { failed: false };
  }

  mode.remainingFailures -= 1;
  return {
    failed: true,
    statusCode: mode.httpStatus,
    payload: {
      error: mode.errorCode,
      message: mode.errorMessage,
      channel,
    },
  };
}

function recordTimeline(
  state: SimulationState,
  channel: SimulationChannel,
  payload: Record<string, unknown>,
) {
  const entry: TimelineEntry = {
    channel,
    receivedAt: new Date().toISOString(),
    payload,
  };

  if (typeof payload.correlationId === "string") {
    entry.correlationId = payload.correlationId;
  }

  if (typeof payload.bridgeCommandId === "string") {
    entry.bridgeCommandId = payload.bridgeCommandId;
  }

  state.timeline.push(entry);
}

async function registerDeliveryRoute(
  app: FastifyInstance,
  state: SimulationState,
  channel: SimulationChannel,
  url: string,
  recordDeliveryAttempt: () => void,
) {
  app.post(url, async (request: FastifyRequest, reply: FastifyReply) => {
    recordDeliveryAttempt();
    const parsed = timelinePayloadSchema.parse(request.body);
    const failure = maybeFail(state, channel);
    if (failure.failed) {
      reply.code(failure.statusCode);
      return failure.payload;
    }

    recordTimeline(state, channel, parsed);
    reply.code(202);
    return {
      accepted: true,
      channel,
      timelineSize: state.timeline.length,
    };
  });
}

export async function createIntegrationSimulatorServer(
  options: IntegrationSimulatorServerOptions = {},
) {
  const state = options.state ?? createSimulationState();
  const metrics = {
    healthChecksTotal: 0,
    readinessChecksTotal: 0,
    deliveryAttemptsTotal: 0,
    failureUpdatesTotal: 0,
    resetRequestsTotal: 0,
    validationErrorsTotal: 0,
    internalErrorsTotal: 0,
  };
  const app = Fastify({ logger: true });

  app.get("/health", async () => {
    metrics.healthChecksTotal += 1;

    return {
      status: "ok",
      serviceName: "@nora/integration-sim",
      timestamp: new Date().toISOString(),
    };
  });

  app.get("/ready", async (_request, reply) => {
    metrics.readinessChecksTotal += 1;
    reply.code(200);

    return {
      status: "ready",
      checks: {
        stateLoaded: Boolean(state),
      },
      timestamp: new Date().toISOString(),
    };
  });

  app.get("/metrics", async (_request, reply) => {
    reply.type("text/plain; version=0.0.4");

    return [
      "# HELP nora_integration_sim_up Whether the integration simulator process is up.",
      "# TYPE nora_integration_sim_up gauge",
      "nora_integration_sim_up 1",
      "# HELP nora_integration_sim_delivery_attempts_total Number of simulated delivery attempts.",
      "# TYPE nora_integration_sim_delivery_attempts_total counter",
      `nora_integration_sim_delivery_attempts_total ${metrics.deliveryAttemptsTotal}`,
      "# HELP nora_integration_sim_failure_updates_total Number of simulator failure-mode updates.",
      "# TYPE nora_integration_sim_failure_updates_total counter",
      `nora_integration_sim_failure_updates_total ${metrics.failureUpdatesTotal}`,
      "# HELP nora_integration_sim_reset_requests_total Number of simulator reset requests.",
      "# TYPE nora_integration_sim_reset_requests_total counter",
      `nora_integration_sim_reset_requests_total ${metrics.resetRequestsTotal}`,
      "# HELP nora_integration_sim_timeline_entries Current number of timeline entries.",
      "# TYPE nora_integration_sim_timeline_entries gauge",
      `nora_integration_sim_timeline_entries ${state.timeline.length}`,
      "# HELP nora_integration_sim_validation_errors_total Number of simulator validation failures.",
      "# TYPE nora_integration_sim_validation_errors_total counter",
      `nora_integration_sim_validation_errors_total ${metrics.validationErrorsTotal}`,
      "# HELP nora_integration_sim_internal_errors_total Number of simulator internal errors.",
      "# TYPE nora_integration_sim_internal_errors_total counter",
      `nora_integration_sim_internal_errors_total ${metrics.internalErrorsTotal}`,
    ].join("\n");
  });

  await registerDeliveryRoute(app, state, "webhook", "/sim/webhook", () => {
    metrics.deliveryAttemptsTotal += 1;
  });
  await registerDeliveryRoute(app, state, "dashboard", "/sim/dashboard", () => {
    metrics.deliveryAttemptsTotal += 1;
  });
  await registerDeliveryRoute(app, state, "mock_nurse_call", "/sim/mock-nurse-call", () => {
    metrics.deliveryAttemptsTotal += 1;
  });

  app.get("/sim/timeline", async () => ({
    timeline: state.timeline,
    failures: state.failures,
  }));

  app.post("/sim/failures", async (request, reply) => {
    const parsed = failureUpdateSchema.parse(request.body);
    metrics.failureUpdatesTotal += 1;
    const current = state.failures[parsed.channel];

    state.failures[parsed.channel] = {
      remainingFailures: parsed.remainingFailures,
      errorCode: parsed.errorCode ?? current.errorCode,
      errorMessage: parsed.errorMessage ?? current.errorMessage,
      httpStatus: parsed.httpStatus ?? current.httpStatus,
    };

    reply.code(200);
    return {
      updated: true,
      failures: state.failures,
    };
  });

  app.post("/sim/reset", async () => {
    metrics.resetRequestsTotal += 1;
    state.timeline.splice(0, state.timeline.length);
    const fresh = createSimulationState();
    state.failures = fresh.failures;

    return {
      reset: true,
      failures: state.failures,
    };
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
    request.log.error({ err: error }, "Integration simulator error");
    reply.code(500).send({
      error: "internal_server_error",
      message: "Unexpected integration simulator failure",
    });
  });

  return app;
}
