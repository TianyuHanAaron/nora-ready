import test from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";

const root = process.cwd();
const packageJson = JSON.parse(readFileSync(join(root, "package.json"), "utf8"));

const expectedScripts = {
  "local:ollama": "bash scripts/local/ollama.sh",
  "local:safety": "bash scripts/local/safety.sh",
  "local:api": "bash scripts/local/api.sh",
  "local:bedside": "bash scripts/local/bedside.sh",
  "local:nurse": "bash scripts/local/nurse-dashboard.sh",
  "local:token:nurse": "bash scripts/local/mint-operator-token.sh nurse",
};

test("root package exposes the expected local startup scripts", () => {
  for (const [name, command] of Object.entries(expectedScripts)) {
    assert.equal(packageJson.scripts[name], command);
  }
});

test("local startup helper files exist", () => {
  for (const scriptPath of [
    "scripts/local/common.sh",
    "scripts/local/ollama.sh",
    "scripts/local/safety.sh",
    "scripts/local/api.sh",
    "scripts/local/bedside.sh",
    "scripts/local/nurse-dashboard.sh",
    "scripts/local/mint-operator-token.sh",
  ]) {
    assert.equal(existsSync(join(root, scriptPath)), true, `${scriptPath} should exist`);
  }
});
