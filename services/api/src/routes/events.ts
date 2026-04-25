import { randomUUID } from "node:crypto";

import type { FastifyInstance } from "fastify";
import { z } from "zod";

import type { AppServices } from "../types.js";
import { requireMachineActor } from "../auth/identity.js";

const baseEventSchema = z
  .object({
    eventId: z.string().uuid().optional(),
    correlationId: z.string().uuid(),
    schemaVersion: z.string().min(1),
    source: z.string().min(1),
    occurredAt: z.string().datetime({ offset: true }),
    payload: z.record(z.string(), z.unknown()),
  })
  .strict();

const deviceEventSchema = baseEventSchema.extend({
  eventType: z.enum(["bedside_input", "device_health", "bedside_ui_status"]),
});
const bedsideInputPayloadSchema = z
  .object({
    deviceSerialNumber: z.string().min(1),
    inputMode: z.enum([
      "touch",
      "text",
      "voice",
      "emergency_button",
      "hardware_button",
    ]),
    rawText: z.string().max(4000).optional(),
    locale: z.string().min(1).default("en"),
    isEmergencyIntent: z.boolean().default(false),
    metadata: z.record(z.string(), z.unknown()).optional(),
  })
  .strict();

const bridgeEventSchema = baseEventSchema.extend({
  eventType: z.enum(["bridge_delivery", "bridge_retry", "bridge_failure"]),
});

const auditIngressSchema = baseEventSchema.extend({
  eventType: z.string().min(1),
  safetyImpact: z.enum(["none", "low", "medium", "high", "critical"]),
});

function buildAcceptedResponse(route: string, eventId: string) {
  return {
    status: "accepted",
    route,
    acceptedEventId: eventId,
    receivedAt: new Date().toISOString(),
  };
}

export function registerEventRoutes(
  app: FastifyInstance,
  services: AppServices,
): void {
  app.post("/device/events", async (request, reply) => {
    const parsed = deviceEventSchema.parse(request.body);
    const eventId = parsed.eventId ?? randomUUID();
    const machineActor = requireMachineActor(
      request.headers,
      services.config,
      "device_ingest",
    );

    if (parsed.eventType === "bedside_input") {
      if (!services.database) {
        reply.code(503);
        return {
          error: "database_unavailable",
          message: "Bedside ingress cannot be accepted without durable storage.",
        };
      }

      const payload = bedsideInputPayloadSchema.parse(parsed.payload);
      const bedsideInput = {
        eventId,
        correlationId: parsed.correlationId,
        schemaVersion: parsed.schemaVersion,
        source: parsed.source,
        occurredAt: parsed.occurredAt,
        deviceSerialNumber: payload.deviceSerialNumber,
        inputMode: payload.inputMode,
        rawText: payload.rawText ?? null,
        locale: payload.locale,
        isEmergencyIntent: payload.isEmergencyIntent,
        metadata: payload.metadata ?? null,
      };
      const assessment = await services.workflow.processBedsideInput(
        bedsideInput,
      );
      const result = await services.database.persistWorkflowAssessment(
        bedsideInput,
        machineActor,
        assessment,
      );

      request.log.info(
        {
          eventId,
          correlationId: parsed.correlationId,
          eventType: parsed.eventType,
          bedsideRequestId: result.bedsideRequestId,
          nurseTaskId: result.nurseTaskId,
          zone: result.zone,
        },
        "Persisted bedside device event",
      );

      reply.code(202);
      return {
        ...buildAcceptedResponse("/device/events", eventId),
        bedsideRequestId: result.bedsideRequestId,
        nurseTaskId: result.nurseTaskId,
        zone: result.zone,
        requestCategory: result.requestCategory,
        priority: result.priority,
        requestState: result.requestState,
        responseClass: result.responseClass,
        templateKey: result.templateKey,
        displayText: result.displayText,
        speechText: result.speechText,
      };
    }

    request.log.info(
      {
        eventId,
        correlationId: parsed.correlationId,
        eventType: parsed.eventType,
      },
      "Accepted device event",
    );

    reply.code(202);
    return buildAcceptedResponse("/device/events", eventId);
  });

  app.post("/bridge/events", async (request, reply) => {
    const parsed = bridgeEventSchema.parse(request.body);
    const eventId = parsed.eventId ?? randomUUID();
    requireMachineActor(request.headers, services.config, "bridge_ingest");

    request.log.info(
      {
        eventId,
        correlationId: parsed.correlationId,
        eventType: parsed.eventType,
      },
      "Accepted bridge event",
    );

    reply.code(202);
    return buildAcceptedResponse("/bridge/events", eventId);
  });

  app.post("/audit/events", async (request, reply) => {
    const parsed = auditIngressSchema.parse(request.body);
    const eventId = parsed.eventId ?? randomUUID();
    const machineActor = requireMachineActor(
      request.headers,
      services.config,
      "audit_ingest",
    );

    if (services.database) {
      await services.database.appendAuditEvent({
        correlationId: parsed.correlationId,
        occurredAt: parsed.occurredAt,
        actorType: machineActor.actorType,
        actorId: machineActor.actorId,
        action: parsed.eventType,
        outcome: "success",
        summary: "Audit ingress event accepted by NORA API.",
        safetyImpact: parsed.safetyImpact,
        resourceType: "external_audit_event",
        resourceId: eventId,
        payload: parsed.payload,
        policyVersion: services.config.policyVersion,
      });
    }

    request.log.info(
      {
        eventId,
        correlationId: parsed.correlationId,
        eventType: parsed.eventType,
        safetyImpact: parsed.safetyImpact,
      },
      "Accepted audit event",
    );

    reply.code(202);
    return buildAcceptedResponse("/audit/events", eventId);
  });

}
