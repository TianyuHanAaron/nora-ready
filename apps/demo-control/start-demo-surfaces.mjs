import { spawn } from "node:child_process";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const currentDirectory = dirname(fileURLToPath(import.meta.url));
const repoRoot = resolve(currentDirectory, "../..");
const scenarioPath = resolve(currentDirectory, "scenarios/global-demo-scenarios.json");
const args = new Set(process.argv.slice(2));

if (args.has("--help")) {
  console.log("NORA demo surfaces");
  console.log("");
  console.log("Usage:");
  console.log("  pnpm demo:surfaces");
  console.log("  pnpm demo:surfaces -- --admin");
  console.log("");
  console.log("Options:");
  console.log("  --admin   Start the admin console alongside bedside and nurse surfaces.");
  process.exit(0);
}

const sharedEnv = {
  ...process.env,
  NORA_BEDSIDE_DATA_MODE: process.env.NORA_BEDSIDE_DATA_MODE ?? "demo",
  NORA_DASHBOARD_DATA_MODE: process.env.NORA_DASHBOARD_DATA_MODE ?? "demo",
  NORA_ADMIN_DATA_MODE: process.env.NORA_ADMIN_DATA_MODE ?? "demo",
  NORA_BEDSIDE_SCENARIO_PACK_PATH:
    process.env.NORA_BEDSIDE_SCENARIO_PACK_PATH ?? scenarioPath,
  NORA_DASHBOARD_SCENARIO_PACK_PATH:
    process.env.NORA_DASHBOARD_SCENARIO_PACK_PATH ?? scenarioPath,
};

function startSurface(label, args) {
  const child = spawn("pnpm", args, {
    cwd: repoRoot,
    env: sharedEnv,
    stdio: "inherit",
  });

  child.on("exit", (code, signal) => {
    if (signal) {
      console.log(`\n[${label}] stopped by signal ${signal}`);
      return;
    }

    if (code !== 0) {
      console.error(`\n[${label}] exited with code ${code}`);
      shutdown(code ?? 1);
    }
  });

  child.on("error", (error) => {
    console.error(`\n[${label}] failed to start: ${error.message}`);
    shutdown(1);
  });

  return child;
}

const children = [
  startSurface("bedside-ui", ["--dir", "apps/bedside-ui", "dev"]),
  startSurface("nurse-dashboard", ["--dir", "apps/nurse-dashboard", "dev"]),
];

if (args.has("--admin")) {
  children.push(startSurface("admin-console", ["--dir", "apps/admin-console", "dev"]));
}

let stopping = false;

function shutdown(exitCode = 0) {
  if (stopping) {
    return;
  }

  stopping = true;
  for (const child of children) {
    if (!child.killed) {
      child.kill("SIGINT");
    }
  }

  setTimeout(() => {
    for (const child of children) {
      if (!child.killed) {
        child.kill("SIGTERM");
      }
    }
    process.exit(exitCode);
  }, 250);
}

process.on("SIGINT", () => shutdown(0));
process.on("SIGTERM", () => shutdown(0));

console.log("NORA demo surfaces starting in forced demo mode.");
console.log(`Scenario pack: ${scenarioPath}`);
console.log("Bedside UI: http://127.0.0.1:3000");
console.log("Nurse dashboard: http://127.0.0.1:3001");
if (args.has("--admin")) {
  console.log("Admin console: http://127.0.0.1:3002");
}
console.log("Operator runbook: docs/demo/live-demo-operator-runbook.md");
console.log("Environment checklist: docs/demo/demo-environment-checklist.md");
console.log("Press Ctrl+C to stop the demo surfaces.");
