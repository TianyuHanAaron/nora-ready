import type { FastifyInstance, FastifyReply } from "fastify";

import type { AppServices } from "../types.js";

function setReadinessStatus(reply: FastifyReply, ready: boolean): void {
  reply.code(ready ? 200 : 503);
}

export function registerOpsRoutes(
  app: FastifyInstance,
  services: AppServices,
): void {
  app.get("/health", async () => ({
    status: "ok",
    serviceName: services.config.serviceName,
    serviceVersion: services.config.serviceVersion,
    environment: services.config.environment,
    graphqlPath: services.config.graphqlPath,
    timestamp: new Date().toISOString(),
  }));

  app.get("/ready", async (_request, reply) => {
    const databaseConfigured = services.database !== null;
    const databaseReachable = databaseConfigured
      ? await services.database!.ping()
      : false;
    const ready = databaseConfigured && databaseReachable;

    setReadinessStatus(reply, ready);

    return {
      status: ready ? "ready" : "degraded",
      checks: {
        databaseConfigured,
        databaseReachable,
      },
      timestamp: new Date().toISOString(),
    };
  });

  app.get("/metrics", async (_request, reply) => {
    const databaseConfigured = services.database !== null;
    const databaseReachable = databaseConfigured
      ? await services.database!.ping()
      : 0;

    reply.type("text/plain; version=0.0.4");

    return [
      "# HELP nora_api_up Whether the NORA API process is up.",
      "# TYPE nora_api_up gauge",
      "nora_api_up 1",
      "# HELP nora_api_database_configured Whether the database URL is configured.",
      "# TYPE nora_api_database_configured gauge",
      `nora_api_database_configured ${databaseConfigured ? 1 : 0}`,
      "# HELP nora_api_database_reachable Whether the database health check succeeds.",
      "# TYPE nora_api_database_reachable gauge",
      `nora_api_database_reachable ${databaseReachable ? 1 : 0}`,
    ].join("\n");
  });
}
