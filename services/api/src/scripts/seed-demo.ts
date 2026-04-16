import { readFileSync } from "node:fs";
import { resolve } from "node:path";

import {
  createSafetyClientForExecutionMode,
  createWorkflowOrchestrator,
} from "@nora/workflow";
import { loadConfig } from "../config.js";
import { createDatabaseGateway } from "../db/client.js";
import type { DeviceBedsideInput } from "../domain/models.js";

type DemoScenarioPack = {
  packId: string;
  version: string;
  scenarios: Array<{
    scenarioId: string;
    seedMode?: string;
    bedsideInput?: {
      eventId: string;
      correlationId: string;
      schemaVersion: string;
      source: string;
      occurredAt: string;
      inputMode: "text" | "audio" | "hardware_button" | "emergency_button";
      rawText?: string;
      locale: string;
      isEmergencyIntent: boolean;
      metadata?: Record<string, unknown> | null;
    };
  }>;
};

function readScenarioPackFromArgs(): DemoScenarioPack | null {
  const scenarioFlagIndex = process.argv.indexOf("--scenario-pack");
  if (scenarioFlagIndex === -1) {
    return null;
  }

  const providedPath = process.argv[scenarioFlagIndex + 1];
  if (!providedPath) {
    throw new Error("--scenario-pack requires a path value.");
  }

  const absolutePath = resolve(process.cwd(), providedPath);
  return JSON.parse(readFileSync(absolutePath, "utf8")) as DemoScenarioPack;
}

function toDeviceBedsideInput(input: {
  eventId: string;
  correlationId: string;
  schemaVersion: string;
  source: string;
  occurredAt: string;
  inputMode: "text" | "audio" | "hardware_button" | "emergency_button";
  rawText?: string;
  locale: string;
  isEmergencyIntent: boolean;
  metadata?: Record<string, unknown> | null;
  deviceSerialNumber: string;
}): DeviceBedsideInput {
  return {
    eventId: input.eventId,
    correlationId: input.correlationId,
    schemaVersion: input.schemaVersion,
    source: input.source,
    occurredAt: input.occurredAt,
    deviceSerialNumber: input.deviceSerialNumber,
    inputMode: input.inputMode === "audio" ? "voice" : input.inputMode,
    rawText: input.rawText ?? null,
    locale: input.locale,
    isEmergencyIntent: input.isEmergencyIntent,
    metadata: input.metadata ?? null,
  };
}

async function main() {
  const config = loadConfig();

  if (!config.databaseUrl) {
    throw new Error("DATABASE_URL is required for demo seed.");
  }

  const database = createDatabaseGateway(config.databaseUrl);
  const workflow = createWorkflowOrchestrator({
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
  const scenarioPack = readScenarioPackFromArgs();

  try {
    const topology = await database.seedDemoTenant();
    const apiSeedScenarios =
      scenarioPack?.scenarios.filter(
        (scenario) => scenario.seedMode === "api" && Boolean(scenario.bedsideInput),
      ) ?? [];

    const fallbackInput = {
      eventId: "11111111-1111-4111-8111-111111111111",
      correlationId: "22222222-2222-4222-8222-222222222222",
      schemaVersion: "0.1.0",
      source: "seed-script",
      occurredAt: new Date().toISOString(),
      inputMode: "text" as const,
      rawText: "I need help adjusting my blanket.",
      locale: "en",
      isEmergencyIntent: false,
      metadata: {
        seeded: true,
        scenarioId: "default-single-scenario",
      },
    };

    const inputsToSeed: DeviceBedsideInput[] =
      apiSeedScenarios.length > 0
        ? apiSeedScenarios.flatMap((scenario) => {
            if (!scenario.bedsideInput) {
              return [];
            }

            return [
              toDeviceBedsideInput({
                eventId: scenario.bedsideInput.eventId,
                correlationId: scenario.bedsideInput.correlationId,
                schemaVersion: scenario.bedsideInput.schemaVersion,
                source: scenario.bedsideInput.source,
                occurredAt: scenario.bedsideInput.occurredAt,
                inputMode: scenario.bedsideInput.inputMode,
                ...(typeof scenario.bedsideInput.rawText === "string"
                  ? { rawText: scenario.bedsideInput.rawText }
                  : {}),
                locale: scenario.bedsideInput.locale,
                isEmergencyIntent: scenario.bedsideInput.isEmergencyIntent,
                metadata: {
                  ...(scenario.bedsideInput.metadata ?? {}),
                  seeded: true,
                  scenarioId: scenario.scenarioId,
                  demoPackId: scenarioPack?.packId ?? null,
                },
                deviceSerialNumber: topology.deviceSerialNumber,
              }),
            ];
          })
        : [
            toDeviceBedsideInput({
              ...fallbackInput,
              deviceSerialNumber: topology.deviceSerialNumber,
            }),
          ];

    const seededResults = [];

    for (const bedsideInput of inputsToSeed) {
      const assessment = await workflow.processBedsideInput(bedsideInput);
      const persisted = await database.persistWorkflowAssessment(
        bedsideInput,
        {
          actorType: "service",
          actorId: "seed-script",
          role: "device_ingest",
          permissions: ["device_ingest"],
        },
        assessment,
      );

      seededResults.push({
        scenarioId: bedsideInput.metadata?.scenarioId ?? "unknown",
        bedsideRequestId: persisted.bedsideRequestId,
        nurseTaskId: persisted.nurseTaskId,
        zone: persisted.zone,
        priority: persisted.priority,
        patientMessage: persisted.patientMessage,
      });
    }

    console.log("NORA demo tenant seeded:");
    console.log(
      JSON.stringify(
        {
          ...topology,
          scenarioPackId: scenarioPack?.packId ?? null,
          seededTaskCount: seededResults.length,
          seededResults,
        },
        null,
        2,
      ),
    );
  } finally {
    await database.close();
  }
}

await main();
