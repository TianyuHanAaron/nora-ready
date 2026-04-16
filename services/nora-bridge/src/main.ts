import { createBridgeServer } from "./server.js";

const host = process.env.NORA_BRIDGE_HOST ?? process.env.HOST ?? "0.0.0.0";
const port = Number.parseInt(process.env.NORA_BRIDGE_PORT ?? process.env.PORT ?? "4030", 10);
const manualExportDirectory =
  process.env.NORA_BRIDGE_MANUAL_EXPORT_DIR ?? "./tmp/nora-bridge-manual-exports";

const app = await createBridgeServer({ manualExportDirectory });

try {
  await app.listen({ host, port });
  app.log.info(
    {
      serviceName: "@nora/nora-bridge",
      host,
      port,
      manualExportDirectory,
    },
    "NORA bridge service started",
  );
} catch (error) {
  app.log.error({ err: error }, "Failed to start NORA bridge service");
  process.exit(1);
}
