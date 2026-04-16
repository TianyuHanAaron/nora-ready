import type { AppConfig } from "./config.js";
import type { OperatorActor } from "./domain/models.js";
import type { DatabaseGateway } from "./db/client.js";
import type { WorkflowOrchestrator } from "@nora/workflow";

export type AppServices = {
  config: AppConfig;
  database: DatabaseGateway | null;
  workflow: WorkflowOrchestrator;
};

export type GraphqlContext = {
  services: AppServices;
  operatorActor: OperatorActor | null;
};
