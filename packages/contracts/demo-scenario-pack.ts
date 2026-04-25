import {
  TASK_PRIORITIES,
  type TaskPriority,
} from "@nora/workflow";

export type DemoScenarioInputMode =
  | "text"
  | "audio"
  | "hardware_button"
  | "emergency_button";

export type DemoScenarioBedsideInput = {
  eventId?: string;
  correlationId?: string;
  schemaVersion?: string;
  source?: string;
  occurredAt?: string;
  inputMode: DemoScenarioInputMode;
  rawText?: string;
  locale: string;
  isEmergencyIntent: boolean;
  metadata?: Record<string, unknown> | null;
};

export type DemoScenarioExpected = {
  zone: string;
  patientResponseClass: string;
  nurseTaskPriority?: TaskPriority;
  dashboardValue: string;
};

export type DemoScenario = {
  scenarioId: string;
  title: string;
  demoBeat: number;
  seedMode: string;
  patientView: string;
  bedsideInput?: DemoScenarioBedsideInput;
  expected: DemoScenarioExpected;
};

export type ScenarioPack = {
  packId: string;
  version: string;
  lastUpdated: string;
  description?: string;
  scenarios: DemoScenario[];
};

const taskPriorities = new Set<TaskPriority>(TASK_PRIORITIES);
const inputModes = new Set<DemoScenarioInputMode>([
  "text",
  "audio",
  "hardware_button",
  "emergency_button",
]);

function asRecord(value: unknown, path: string): Record<string, unknown> {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    throw new Error(`${path} must be an object.`);
  }

  return value as Record<string, unknown>;
}

function readString(
  record: Record<string, unknown>,
  key: string,
  path: string,
): string {
  const value = record[key];
  if (typeof value !== "string" || value.trim() === "") {
    throw new Error(`${path}.${key} must be a non-empty string.`);
  }
  return value;
}

function readOptionalString(
  record: Record<string, unknown>,
  key: string,
): string | undefined {
  const value = record[key];
  if (value === undefined) {
    return undefined;
  }
  if (typeof value !== "string" || value.trim() === "") {
    return undefined;
  }
  return value;
}

function readNumber(
  record: Record<string, unknown>,
  key: string,
  path: string,
): number {
  const value = record[key];
  if (typeof value !== "number" || Number.isNaN(value)) {
    throw new Error(`${path}.${key} must be a number.`);
  }
  return value;
}

function readBoolean(
  record: Record<string, unknown>,
  key: string,
  path: string,
): boolean {
  const value = record[key];
  if (typeof value !== "boolean") {
    throw new Error(`${path}.${key} must be a boolean.`);
  }
  return value;
}

function readOptionalMetadata(
  record: Record<string, unknown>,
  path: string,
): Record<string, unknown> | null | undefined {
  const value = record.metadata;
  if (value === undefined) {
    return undefined;
  }
  if (value === null) {
    return null;
  }
  return asRecord(value, `${path}.metadata`);
}

function normalizeTaskPriority(value: unknown): TaskPriority | undefined {
  return taskPriorities.has(value as TaskPriority)
    ? (value as TaskPriority)
    : undefined;
}

function parseBedsideInput(
  value: unknown,
  path: string,
): DemoScenarioBedsideInput | undefined {
  if (value === undefined) {
    return undefined;
  }

  const record = asRecord(value, path);
  const inputMode = readString(record, "inputMode", path);
  if (!inputModes.has(inputMode as DemoScenarioInputMode)) {
    throw new Error(`${path}.inputMode must be a supported bedside input mode.`);
  }

  const eventId = readOptionalString(record, "eventId");
  const correlationId = readOptionalString(record, "correlationId");
  const schemaVersion = readOptionalString(record, "schemaVersion");
  const source = readOptionalString(record, "source");
  const occurredAt = readOptionalString(record, "occurredAt");
  const rawText = readOptionalString(record, "rawText");
  const metadata = readOptionalMetadata(record, path);

  return {
    ...(eventId ? { eventId } : {}),
    ...(correlationId ? { correlationId } : {}),
    ...(schemaVersion ? { schemaVersion } : {}),
    ...(source ? { source } : {}),
    ...(occurredAt ? { occurredAt } : {}),
    inputMode: inputMode as DemoScenarioInputMode,
    ...(rawText ? { rawText } : {}),
    locale: readString(record, "locale", path),
    isEmergencyIntent: readBoolean(record, "isEmergencyIntent", path),
    ...(metadata !== undefined ? { metadata } : {}),
  };
}

function parseScenario(value: unknown, index: number): DemoScenario {
  const path = `ScenarioPack.scenarios[${index}]`;
  const record = asRecord(value, path);
  const expected = asRecord(record.expected, `${path}.expected`);
  const bedsideInput = parseBedsideInput(record.bedsideInput, `${path}.bedsideInput`);
  const nurseTaskPriority = normalizeTaskPriority(expected.nurseTaskPriority);

  return {
    scenarioId: readString(record, "scenarioId", path),
    title: readString(record, "title", path),
    demoBeat: readNumber(record, "demoBeat", path),
    seedMode: readString(record, "seedMode", path),
    patientView: readString(record, "patientView", path),
    ...(bedsideInput ? { bedsideInput } : {}),
    expected: {
      zone: readString(expected, "zone", `${path}.expected`),
      patientResponseClass: readString(
        expected,
        "patientResponseClass",
        `${path}.expected`,
      ),
      ...(nurseTaskPriority ? { nurseTaskPriority } : {}),
      dashboardValue: readString(expected, "dashboardValue", `${path}.expected`),
    },
  };
}

export function parseScenarioPack(raw: string): ScenarioPack {
  const parsed = JSON.parse(raw) as unknown;
  const record = asRecord(parsed, "ScenarioPack");
  const scenarios = record.scenarios;
  const description = readOptionalString(record, "description");

  if (!Array.isArray(scenarios)) {
    throw new Error("ScenarioPack.scenarios must be an array.");
  }

  return {
    packId: readString(record, "packId", "ScenarioPack"),
    version: readString(record, "version", "ScenarioPack"),
    lastUpdated: readString(record, "lastUpdated", "ScenarioPack"),
    ...(description ? { description } : {}),
    scenarios: scenarios.map((scenario, index) => parseScenario(scenario, index)),
  };
}
