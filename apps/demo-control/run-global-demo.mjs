import { readFileSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const currentDirectory = dirname(fileURLToPath(import.meta.url));
const repoRoot = resolve(currentDirectory, "../..");
const scenarioPath = resolve(currentDirectory, "scenarios/global-demo-scenarios.json");
const scenarioPack = JSON.parse(readFileSync(scenarioPath, "utf8"));
const args = new Set(process.argv.slice(2));

if (args.has("--help")) {
  console.log("NORA global demo preflight");
  console.log("");
  console.log("Usage:");
  console.log("  pnpm demo:global");
  console.log("  pnpm demo:global -- --check-stack");
  console.log("  pnpm demo:global -- --seed-api");
  console.log("  pnpm demo:global -- --skip-seed");
  console.log("");
  console.log("Options:");
  console.log("  --check-stack  Run HTTP health and readiness checks against a running local stack.");
  console.log("  --seed-api     Force the optional API demo seed when DATABASE_URL is available.");
  console.log("  --skip-seed    Skip the optional API demo seed even when DATABASE_URL is set.");
  process.exit(0);
}

function runCommand(label, command, args, options = {}) {
  console.log(`\n== ${label} ==`);
  console.log(`$ ${command} ${args.join(" ")}`);

  const result = spawnSync(command, args, {
    cwd: repoRoot,
    stdio: "inherit",
    env: {
      ...process.env,
      ...options.env,
    },
  });

  if (result.status !== 0) {
    throw new Error(`${label} failed with exit code ${result.status ?? "unknown"}`);
  }
}

function printScenarioSummary() {
  console.log("NORA global demo scenario pack");
  console.log(`Pack: ${scenarioPack.packId}`);
  console.log(`Version: ${scenarioPack.version}`);
  console.log("Required beats:");

  for (const scenario of scenarioPack.scenarios) {
    console.log(
      `- Beat ${scenario.demoBeat}: ${scenario.title} [${scenario.seedMode}] -> ${scenario.patientView}`,
    );
  }
}

function shouldSeedApiDemoData() {
  if (args.has("--skip-seed")) {
    return false;
  }

  return args.has("--seed-api") || Boolean(process.env.DATABASE_URL);
}

function maybeSeedApiDemoData() {
  if (!shouldSeedApiDemoData()) {
    console.log("\n== Demo seed ==");
    console.log(
      "Skipping API persistence seed. Pass --seed-api to force it when PostgreSQL is available.",
    );
    return;
  }

  if (!process.env.DATABASE_URL) {
    console.log("\n== Demo seed ==");
    console.log(
      "Skipping API persistence seed because DATABASE_URL is not set. The scenario pack still documents all patient-side and operator-side beats.",
    );
    return;
  }

  runCommand("Demo seed", "pnpm", [
    "--dir",
    "services/api",
    "seed:demo",
    "--scenario-pack",
    resolve(repoRoot, "apps/demo-control/scenarios/global-demo-scenarios.json"),
  ]);
}

printScenarioSummary();
runCommand("Contract validation", "pnpm", ["contracts:validate"]);
runCommand("Safety harness eval", "python3", ["evals/safety-harness/run_eval.py"]);
if (args.has("--check-stack")) {
  runCommand("Local deployment HTTP check", "pnpm", ["deploy:check:local"]);
}
runCommand("Bridge retrofit demo", "pnpm", ["--dir", "services/nora-bridge", "demo"]);
runCommand("Offline/degraded hardware demo", "pnpm", ["--dir", "device/hardware-sim", "start"]);
maybeSeedApiDemoData();

console.log("\nGlobal demo package preflight completed.");
console.log("Next live-demo surfaces:");
console.log("- Demo-mode surfaces: pnpm demo:surfaces");
console.log("- Demo-mode surfaces with admin: pnpm demo:surfaces -- --admin");
console.log("- Live bedside surface: pnpm dev:bedside");
console.log("- Live nurse dashboard: pnpm dev:nurse");
console.log("- Optional live admin console: pnpm dev:admin");
console.log("- Patient side story: docs/demo/global-demo-script.md");
console.log("- Judge appendix: docs/demo/judge-technical-talking-points.md");
console.log("- Failure mode drill-down: docs/demo/failure-mode-demo-plan.md");
console.log("- Operator runbook: docs/demo/live-demo-operator-runbook.md");
console.log("- Environment checklist: docs/demo/demo-environment-checklist.md");
console.log("- Investor close and pilot path: docs/commercial/investor-presentation-guide.md");
