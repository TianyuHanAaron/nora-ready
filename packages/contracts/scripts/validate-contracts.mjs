import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, basename } from "node:path";

const root = new URL("..", import.meta.url).pathname;
const schemasDir = join(root, "schemas");
const examplesDir = join(root, "examples");

const schemaByExampleKey = {
  bedsideInputEvent: "bedside-input-event.schema.json",
  patientUtterance: "patient-utterance.schema.json",
  structuredRequest: "structured-request.schema.json",
  zoneDecision: "zone-decision.schema.json",
  patientResponseDecision: "patient-response-decision.schema.json",
  nurseTask: "nurse-task.schema.json",
  bridgeCommand: "bridge-command.schema.json",
  bridgeDeliveryResult: "bridge-delivery-result.schema.json",
  deviceHealthEvent: "device-health-event.schema.json",
  auditEvent: "audit-event.schema.json",
  safetyEvaluationCase: "safety-evaluation-case.schema.json"
};

function readJson(path) {
  return JSON.parse(readFileSync(path, "utf8"));
}

function typeName(value) {
  if (Array.isArray(value)) return "array";
  if (value === null) return "null";
  if (Number.isInteger(value)) return "integer";
  return typeof value;
}

function acceptsType(schemaType, value) {
  const actual = typeName(value);
  if (schemaType === "number") return actual === "number" || actual === "integer";
  return actual === schemaType;
}

function validateValue(schema, value, path = "$") {
  const errors = [];

  if (schema.type && !acceptsType(schema.type, value)) {
    return [`${path}: expected ${schema.type}, got ${typeName(value)}`];
  }

  if (schema.enum && !schema.enum.includes(value)) {
    errors.push(`${path}: expected one of ${schema.enum.join(", ")}, got ${JSON.stringify(value)}`);
  }

  if (schema.type === "object") {
    const required = schema.required ?? [];
    for (const key of required) {
      if (!Object.prototype.hasOwnProperty.call(value, key)) {
        errors.push(`${path}.${key}: missing required property`);
      }
    }

    const properties = schema.properties ?? {};
    if (schema.additionalProperties === false) {
      for (const key of Object.keys(value)) {
        if (!Object.prototype.hasOwnProperty.call(properties, key)) {
          errors.push(`${path}.${key}: additional property is not allowed`);
        }
      }
    }

    for (const [key, childSchema] of Object.entries(properties)) {
      if (Object.prototype.hasOwnProperty.call(value, key)) {
        errors.push(...validateValue(childSchema, value[key], `${path}.${key}`));
      }
    }
  }

  if (schema.type === "array" && schema.items) {
    value.forEach((item, index) => {
      errors.push(...validateValue(schema.items, item, `${path}[${index}]`));
    });
  }

  return errors;
}

function walkJsonFiles(dir) {
  const entries = readdirSync(dir).map((entry) => join(dir, entry));
  const files = [];
  for (const entry of entries) {
    if (statSync(entry).isDirectory()) {
      files.push(...walkJsonFiles(entry));
    } else if (entry.endsWith(".json")) {
      files.push(entry);
    }
  }
  return files;
}

const schemas = new Map();
for (const file of readdirSync(schemasDir)) {
  if (file.endsWith(".json")) {
    const schema = readJson(join(schemasDir, file));
    schemas.set(file, schema);
  }
}

const failures = [];

for (const [exampleKey, schemaFile] of Object.entries(schemaByExampleKey)) {
  if (!schemas.has(schemaFile)) {
    failures.push(`Missing schema for ${exampleKey}: ${schemaFile}`);
  }
}

for (const exampleFile of walkJsonFiles(examplesDir)) {
  const example = readJson(exampleFile);
  for (const [exampleKey, schemaFile] of Object.entries(schemaByExampleKey)) {
    if (!Object.prototype.hasOwnProperty.call(example, exampleKey)) {
      failures.push(`${exampleFile}: missing ${exampleKey}`);
      continue;
    }
    const schema = schemas.get(schemaFile);
    const errors = validateValue(schema, example[exampleKey], `${basename(exampleFile)}.${exampleKey}`);
    failures.push(...errors.map((error) => `${exampleFile}: ${error}`));
  }
}

if (failures.length > 0) {
  console.error("Contract validation failed:");
  for (const failure of failures) {
    console.error(`- ${failure}`);
  }
  process.exit(1);
}

console.log(`Contract validation passed for ${schemas.size} schemas and ${walkJsonFiles(examplesDir).length} example flow files.`);

