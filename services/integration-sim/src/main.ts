import { createIntegrationSimulatorServer } from "./server.js";

const host =
  process.env.INTEGRATION_SIM_HOST ?? process.env.HOST ?? "0.0.0.0";
const port = Number.parseInt(
  process.env.INTEGRATION_SIM_PORT ?? process.env.PORT ?? "4040",
  10,
);

const app = await createIntegrationSimulatorServer();

try {
  await app.listen({ host, port });
  app.log.info(
    {
      serviceName: "@nora/integration-sim",
      host,
      port,
    },
    "NORA integration simulator started",
  );
} catch (error) {
  app.log.error({ err: error }, "Failed to start integration simulator");
  process.exit(1);
}
