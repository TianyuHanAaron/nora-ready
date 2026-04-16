import { ApolloServer } from "@apollo/server";
import { ApolloServerPluginLandingPageLocalDefault } from "@apollo/server/plugin/landingPage/default";
import fastifyApollo, {
  type ApolloFastifyContextFunction,
} from "@as-integrations/fastify";
import cors from "@fastify/cors";
import helmet from "@fastify/helmet";
import sensible from "@fastify/sensible";
import Fastify from "fastify";
import { ZodError } from "zod";
import {
  createSafetyClientForExecutionMode,
  createWorkflowOrchestrator,
  type WorkflowOrchestrator,
} from "@nora/workflow";

import { authenticateOperator } from "./auth/identity.js";
import { loadConfig, type AppConfig } from "./config.js";
import {
  createDatabaseGateway,
  type DatabaseGateway,
} from "./db/client.js";
import { isAppError } from "./errors.js";
import { resolvers, typeDefs } from "./graphql/schema.js";
import { registerEventRoutes } from "./routes/events.js";
import { registerOpsRoutes } from "./routes/ops.js";
import type { AppServices, GraphqlContext } from "./types.js";

export type BuildAppOptions = {
  config?: AppConfig;
  database?: DatabaseGateway | null;
  workflow?: WorkflowOrchestrator;
};

export async function buildApp(
  options: BuildAppOptions = {},
) {
  const config = options.config ?? loadConfig();
  const database =
    options.database ??
    (config.databaseUrl ? createDatabaseGateway(config.databaseUrl) : null);
  const workflow =
    options.workflow ??
    createWorkflowOrchestrator({
      safetyClient: createSafetyClientForExecutionMode({
        executionMode: config.workflowExecutionMode,
        policyVersion: config.policyVersion,
        brokerVersion: config.brokerVersion,
        edgeAiSafetyUrl: config.edgeAiSafetyUrl,
        edgeAiSafetyTimeoutMs: config.edgeAiSafetyTimeoutMs,
      }),
      policyVersion: config.policyVersion,
      brokerVersion: config.brokerVersion,
    });
  const services: AppServices = {
    config,
    database,
    workflow,
  };

  const app = Fastify({
    logger: {
      level: config.logLevel,
    },
    disableRequestLogging: config.environment === "test",
  });

  await app.register(cors, {
    origin: true,
  });

  await app.register(helmet, {
    contentSecurityPolicy: false,
  });

  await app.register(sensible);

  registerOpsRoutes(app, services);
  registerEventRoutes(app, services);

  const apollo = new ApolloServer<GraphqlContext>({
    typeDefs,
    resolvers,
    introspection: config.environment !== "production",
    plugins:
      config.environment === "local"
        ? [ApolloServerPluginLandingPageLocalDefault({ embed: true })]
        : [],
  });

  await apollo.start();

  const context: ApolloFastifyContextFunction<GraphqlContext> = async (
    request,
  ) => {
    const operatorActor = await authenticateOperator(
      request.headers,
      services.config,
    );

    return {
      services,
      operatorActor,
    };
  };

  await app.register(fastifyApollo(apollo), {
    path: config.graphqlPath,
    context,
  });

  app.setErrorHandler((error, request, reply) => {
    if (error instanceof ZodError) {
      reply.code(400).send({
        error: "validation_error",
        issues: error.issues,
      });
      return;
    }

    if (isAppError(error)) {
      reply.code(error.statusCode).send({
        error: error.code,
        message: error.message,
      });
      return;
    }

    request.log.error({ err: error }, "Unhandled API error");
    reply.code(500).send({
      error: "internal_server_error",
      message: "Unexpected API failure",
    });
  });

  app.addHook("onClose", async () => {
    await database?.close();
    await apollo.stop();
  });

  return app;
}
