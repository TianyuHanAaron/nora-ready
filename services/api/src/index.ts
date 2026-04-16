import { buildApp } from "./app.js";
import { loadConfig } from "./config.js";

const config = loadConfig();
const app = await buildApp({ config });

try {
  await app.listen({
    host: config.host,
    port: config.port,
  });

  app.log.info(
    {
      serviceName: config.serviceName,
      serviceVersion: config.serviceVersion,
      graphqlPath: config.graphqlPath,
      host: config.host,
      port: config.port,
    },
    "NORA API started",
  );
} catch (error) {
  app.log.error({ err: error }, "Failed to start NORA API");
  process.exit(1);
}
