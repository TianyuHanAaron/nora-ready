import { loadScenarioPack } from "./scenario-pack";
import type { BedsideAssignment, BedsidePageModel } from "./bedside-types";

type DataMode = "auto" | "live" | "demo";

type BedsideEnv = {
  dataMode: DataMode;
  apiBaseUrl: string | null;
  machineSharedToken: string | null;
  machineId: string | null;
  schemaVersion: string;
  defaultLocale: string;
  scenarioPath: string | null;
  assignment: BedsideAssignment | null;
};

type LoaderOptions = {
  env?: Record<string, string | undefined>;
  loadScenarioPackImpl?: typeof loadScenarioPack;
};

function resolveEnv(
  env: Record<string, string | undefined> = process.env,
): BedsideEnv {
  const dataMode =
    env.NORA_BEDSIDE_DATA_MODE === "live" ||
    env.NORA_BEDSIDE_DATA_MODE === "demo"
      ? env.NORA_BEDSIDE_DATA_MODE
      : "auto";

  const assignment =
    env.NORA_DEVICE_ID &&
    env.NORA_DEVICE_SERIAL_NUMBER &&
    env.NORA_WARD_ID &&
    env.NORA_ROOM_ID &&
    env.NORA_BED_ID
      ? {
          deviceId: env.NORA_DEVICE_ID,
          deviceSerialNumber: env.NORA_DEVICE_SERIAL_NUMBER,
          wardId: env.NORA_WARD_ID,
          roomId: env.NORA_ROOM_ID,
          bedId: env.NORA_BED_ID,
        }
      : null;

  return {
    dataMode,
    apiBaseUrl: env.NORA_API_BASE_URL?.trim() || null,
    machineSharedToken: env.NORA_MACHINE_SHARED_TOKEN?.trim() || null,
    machineId: env.NORA_MACHINE_ID?.trim() || "bedside-ui",
    schemaVersion: env.NORA_SCHEMA_VERSION?.trim() || "0.1.0",
    defaultLocale: env.NORA_DEFAULT_LOCALE?.trim() || "en-AU",
    scenarioPath: env.NORA_BEDSIDE_SCENARIO_PACK_PATH?.trim() || null,
    assignment,
  };
}

async function loadDemoModel(
  env: BedsideEnv,
  reason: string,
  loadScenarioPackImpl: typeof loadScenarioPack,
): Promise<BedsidePageModel> {
  const pack = env.scenarioPath
    ? await loadScenarioPackImpl({
        scenarioPath: env.scenarioPath,
      })
    : await loadScenarioPackImpl();

  return {
    mode: "demo",
    sourceLabel: "Simulation fallback",
    sourceDetail: reason,
    pack,
  };
}

export async function loadBedsidePageModel(
  options: LoaderOptions = {},
): Promise<BedsidePageModel> {
  const env = resolveEnv(options.env);
  const scenarioLoader = options.loadScenarioPackImpl ?? loadScenarioPack;
  const hasLiveConfig =
    env.apiBaseUrl &&
    env.machineSharedToken &&
    env.machineId &&
    env.assignment;

  if (env.dataMode === "demo") {
    return loadDemoModel(
      env,
      "Bedside simulation is forced by NORA_BEDSIDE_DATA_MODE=demo.",
      scenarioLoader,
    );
  }

  if (!hasLiveConfig) {
    return loadDemoModel(
      env,
      "Live bedside configuration is incomplete, so the UI is showing the explicit simulation fallback instead of pretending it is wired to a device runtime.",
      scenarioLoader,
    );
  }

  return {
    mode: "live",
    sourceLabel: "Live bedside flow",
    sourceDetail:
      "This bedside surface submits through the current NORA device-ingest path and renders only approved, broker-gated patient responses.",
    assignment: env.assignment!,
    defaultLocale: env.defaultLocale,
    runtimeMode: env.dataMode,
  };
}

export function resolveBedsideRuntimeConfig(
  env: Record<string, string | undefined> = process.env,
) {
  const resolved = resolveEnv(env);

  return {
    apiBaseUrl: resolved.apiBaseUrl,
    machineSharedToken: resolved.machineSharedToken,
    machineId: resolved.machineId,
    schemaVersion: resolved.schemaVersion,
    assignment: resolved.assignment,
  };
}
