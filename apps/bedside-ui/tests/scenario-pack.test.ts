import { afterEach, describe, expect, it } from "vitest";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { tmpdir } from "node:os";

import { loadScenarioPack } from "../lib/scenario-pack";

const tempDirs: string[] = [];

async function writeScenarioPackFile(contents: unknown) {
  const directory = await mkdtemp(join(tmpdir(), "nora-scenario-pack-"));
  tempDirs.push(directory);
  const scenarioPath = join(directory, "scenario-pack.json");
  await writeFile(scenarioPath, JSON.stringify(contents), "utf8");
  return scenarioPath;
}

afterEach(async () => {
  await Promise.all(
    tempDirs.splice(0).map((directory) =>
      rm(directory, { recursive: true, force: true }),
    ),
  );
});

describe("scenario pack loading", () => {
  it("drops invalid nurse task priorities from scenario packs", async () => {
    const scenarioPath = await writeScenarioPackFile({
      packId: "demo-pack",
      version: "2026.04",
      lastUpdated: "2026-04-21",
      scenarios: [
        {
          scenarioId: "comfort-request",
          title: "Comfort request",
          demoBeat: 1,
          seedMode: "demo",
          patientView: "Please bring a blanket.",
          expected: {
            zone: "green",
            patientResponseClass: "REQUEST_RECEIVED",
            nurseTaskPriority: "system-proof",
            dashboardValue: "Comfort request should remain structured.",
          },
        },
      ],
    });

    const pack = await loadScenarioPack({ scenarioPath });

    expect(pack.scenarios[0]?.expected.nurseTaskPriority).toBeUndefined();
  });
});
