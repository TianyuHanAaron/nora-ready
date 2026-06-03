import { z } from "zod";

const environmentSchema = z.enum(["local", "test", "staging", "production"]);
const workflowExecutionModeSchema = z.enum([
  "in_process_stub",
  "edge_ai_http",
]);
const logLevelSchema = z.enum([
  "fatal",
  "error",
  "warn",
  "info",
  "debug",
  "trace",
  "silent",
]);
const booleanishSchema = z
  .union([z.boolean(), z.string()])
  .transform((value, ctx) => {
    if (typeof value === "boolean") {
      return value;
    }

    const normalized = value.trim().toLowerCase();

    if (["1", "true", "yes", "on"].includes(normalized)) {
      return true;
    }

    if (["0", "false", "no", "off"].includes(normalized)) {
      return false;
    }

    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      message: "Expected a boolean-like environment value",
    });

    return z.NEVER;
  });

const envSchema = z.object({
  NORA_ENV: environmentSchema.default("local"),
  API_PORT: z.coerce.number().int().positive().default(4000),
  API_HOST: z.string().min(1).default("0.0.0.0"),
  API_GRAPHQL_PATH: z.string().min(1).default("/graphql"),
  API_LOG_LEVEL: logLevelSchema.default("info"),
  DATABASE_URL: z.string().min(1).optional(),
  WORKFLOW_EXECUTION_MODE: workflowExecutionModeSchema.default(
    "in_process_stub",
  ),
  NORA_LLM_MODE: z.string().min(1).default("stub"),
  NORA_EDGE_AI_SAFETY_URL: z.string().url().optional(),
  NORA_EDGE_AI_SAFETY_TIMEOUT_MS: z.coerce.number().int().positive().default(20000),
  NORA_POLICY_VERSION: z
    .string()
    .min(1)
    .default("patient-response-policy@0.1.0"),
  NORA_BROKER_VERSION: z.string().min(1).default("nora-broker@0.1.0"),
  NORA_REQUIRE_OPERATOR_AUTH: booleanishSchema.default(true),
  NORA_REQUIRE_MACHINE_AUTH: booleanishSchema.default(true),
  NORA_OPERATOR_JWT_SECRET: z
    .string()
    .min(16)
    .default("nora_local_dev_operator_secret_change_me"),
  NORA_MACHINE_SHARED_TOKEN: z
    .string()
    .min(16)
    .default("nora_local_dev_machine_token_change_me"),
});

export type AppConfig = {
  environment: z.infer<typeof environmentSchema>;
  port: number;
  host: string;
  graphqlPath: string;
  logLevel: z.infer<typeof logLevelSchema>;
  databaseUrl: string | null;
  workflowExecutionMode: z.infer<typeof workflowExecutionModeSchema>;
  llmMode: string;
  edgeAiSafetyUrl: string | null;
  edgeAiSafetyTimeoutMs: number;
  policyVersion: string;
  brokerVersion: string;
  requireOperatorAuth: boolean;
  requireMachineAuth: boolean;
  operatorJwtSecret: string;
  machineSharedToken: string;
  serviceName: "@nora/api";
  serviceVersion: "0.1.0";
};

export function loadConfig(env: NodeJS.ProcessEnv = process.env): AppConfig {
  const hasExplicitWorkflowExecutionMode =
    typeof env.WORKFLOW_EXECUTION_MODE === "string" &&
    env.WORKFLOW_EXECUTION_MODE.trim().length > 0;

  if (env.NODE_ENV !== "test" && !hasExplicitWorkflowExecutionMode) {
    throw new Error(
      "WORKFLOW_EXECUTION_MODE must be set explicitly outside test environments.",
    );
  }

  const parsed = envSchema.parse(env);

  return {
    environment: parsed.NORA_ENV,
    port: parsed.API_PORT,
    host: parsed.API_HOST,
    graphqlPath: parsed.API_GRAPHQL_PATH,
    logLevel: parsed.API_LOG_LEVEL,
    databaseUrl: parsed.DATABASE_URL ?? null,
    workflowExecutionMode: parsed.WORKFLOW_EXECUTION_MODE,
    llmMode: parsed.NORA_LLM_MODE,
    edgeAiSafetyUrl: parsed.NORA_EDGE_AI_SAFETY_URL ?? null,
    edgeAiSafetyTimeoutMs: parsed.NORA_EDGE_AI_SAFETY_TIMEOUT_MS,
    policyVersion: parsed.NORA_POLICY_VERSION,
    brokerVersion: parsed.NORA_BROKER_VERSION,
    requireOperatorAuth: parsed.NORA_REQUIRE_OPERATOR_AUTH,
    requireMachineAuth: parsed.NORA_REQUIRE_MACHINE_AUTH,
    operatorJwtSecret: parsed.NORA_OPERATOR_JWT_SECRET,
    machineSharedToken: parsed.NORA_MACHINE_SHARED_TOKEN,
    serviceName: "@nora/api",
    serviceVersion: "0.1.0",
  };
}
