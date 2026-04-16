import { readFile } from "node:fs/promises";
import { resolve } from "node:path";

export type DemoScenario = {
  scenarioId: string;
  title: string;
  demoBeat: number;
  seedMode: string;
  patientView: string;
  bedsideInput?: {
    inputMode: "text" | "audio" | "hardware_button" | "emergency_button";
    rawText?: string;
    locale: string;
    isEmergencyIntent: boolean;
  };
  expected: {
    zone: string;
    patientResponseClass: string;
    nurseTaskPriority?: string;
    dashboardValue: string;
  };
};

export type ScenarioPack = {
  packId: string;
  version: string;
  lastUpdated: string;
  scenarios: DemoScenario[];
};

export async function loadScenarioPack(options?: {
  scenarioPath?: string;
}): Promise<ScenarioPack> {
  const scenarioPath =
    options?.scenarioPath ??
    resolve(process.cwd(), "../demo-control/scenarios/global-demo-scenarios.json");

  const raw = await readFile(scenarioPath, "utf8");
  return JSON.parse(raw) as ScenarioPack;
}
