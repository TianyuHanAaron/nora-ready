import { readFile } from "node:fs/promises";
import { resolve } from "node:path";

import {
  parseScenarioPack,
  type DemoScenario,
  type ScenarioPack,
} from "@nora/contracts/demo-scenario-pack";

export type { DemoScenario, ScenarioPack };

export async function loadScenarioPack(options?: {
  scenarioPath?: string;
}): Promise<ScenarioPack> {
  const scenarioPath =
    options?.scenarioPath ??
    resolve(process.cwd(), "../demo-control/scenarios/global-demo-scenarios.json");

  const raw = await readFile(scenarioPath, "utf8");
  return parseScenarioPack(raw);
}
