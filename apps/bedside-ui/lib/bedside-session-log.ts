import type { BedsideSubmissionResult } from "./bedside-types";

export type BedsideLogEntry = {
  id: string;
  timestamp: string;
  patientRequest: string;
  response: string;
  emergencyLevel: "green" | "amber" | "red";
  needToDo: string;
};

const WATER_TOKENS = ["water", "drink", "thirsty", "agua"];
const COMFORT_TOKENS = ["blanket", "pillow", "cold", "hot", "temperature"];
const TRANSLATION_TOKENS = [
  "interpreter",
  "translate",
  "translation",
  "traducir",
  "hablar",
  "comunicar",
];
const SYMPTOM_TOKENS = [
  "pain",
  "dizzy",
  "dizziness",
  "nausea",
  "sick",
  "fever",
  "weak",
  "mareado",
  "dolor",
];
const HELP_TOKENS = [
  "help",
  "move",
  "moving",
  "stand",
  "transfer",
  "lift",
  "toilet",
  "bathroom",
];

function includesAny(text: string, phrases: string[]) {
  return phrases.some((phrase) => text.includes(phrase));
}

function classifyNeedToDo(
  requestText: string,
  translatedEnglishText: string | undefined,
  result: BedsideSubmissionResult,
): string {
  const normalizedOriginalRequest = requestText.toLowerCase();
  const normalizedRequest =
    translatedEnglishText?.trim().toLowerCase() || normalizedOriginalRequest;

  if (
    result.zone === "red" ||
    result.responseClass === "EMERGENCY_ESCALATED"
  ) {
    return "emergency response";
  }

  if (
    result.responseClass === "INTERPRETER_REQUESTED" ||
    includesAny(normalizedRequest, TRANSLATION_TOKENS) ||
    includesAny(normalizedOriginalRequest, TRANSLATION_TOKENS)
  ) {
    return "translation support";
  }

  if (includesAny(normalizedRequest, WATER_TOKENS)) {
    return "water";
  }

  if (includesAny(normalizedRequest, COMFORT_TOKENS)) {
    return "comfort";
  }

  if (includesAny(normalizedRequest, SYMPTOM_TOKENS)) {
    return "symptom report";
  }

  if (includesAny(normalizedRequest, HELP_TOKENS)) {
    return "help";
  }

  if (result.responseClass === "REQUEST_NOT_UNDERSTOOD") {
    return "repeat request";
  }

  if (result.responseClass === "DEGRADED_MODE") {
    return "manual follow-up";
  }

  return "general assistance";
}

function formatTimestamp(value: string) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) {
    return value;
  }

  return new Intl.DateTimeFormat("en-AU", {
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  }).format(date);
}

export function buildBedsideLogEntry(options: {
  timestamp: string;
  requestText: string;
  translatedEnglishText?: string;
  result: BedsideSubmissionResult;
}): BedsideLogEntry {
  return {
    id: `${options.result.correlationId}:${options.timestamp}`,
    timestamp: formatTimestamp(options.timestamp),
    patientRequest: options.requestText.trim() || "No request text captured",
    response: options.result.displayText,
    emergencyLevel: options.result.zone,
    needToDo: classifyNeedToDo(
      options.requestText,
      options.translatedEnglishText,
      options.result,
    ),
  };
}
