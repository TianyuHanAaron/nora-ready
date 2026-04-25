import type {
  BedsideRequestCategory,
  BedsideSubmissionResult,
} from "./bedside-types";

export type BedsideLogEntry = {
  id: string;
  timestamp: string;
  patientRequest: string;
  englishTranslation: string;
  category: BedsideRequestCategory;
  response: string;
  emergencyLevel: "green" | "amber" | "red";
  needToDo: string;
};

function classifyNeedToDo(
  result: BedsideSubmissionResult,
): string {
  switch (result.responseClass) {
    case "EMERGENCY_ESCALATED":
      return "emergency response";
    case "REDIRECT_TO_STAFF":
      return "clinician review";
    case "NURSE_NOTIFIED":
    case "STAFF_ON_THE_WAY":
    case "REQUEST_IN_PROGRESS":
      return "nurse follow-up";
    case "INTERPRETER_REQUESTED":
      return "translation support";
    case "REQUEST_NOT_UNDERSTOOD":
      return "repeat request";
    case "DEGRADED_MODE":
      return "manual follow-up";
    default:
      return "general assistance";
  }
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
  sourceLanguage?: string;
  translatedEnglishText?: string;
  result: BedsideSubmissionResult;
}): BedsideLogEntry {
  const sourceLanguage =
    options.sourceLanguage?.trim() ||
    options.result.sourceLanguage?.trim() ||
    "English";
  const translatedEnglishText =
    options.translatedEnglishText?.trim() ||
    options.result.translatedEnglishText?.trim() ||
    "";
  const englishTranslation =
    sourceLanguage.toLowerCase() === "english"
      ? "Not Applicable"
      : translatedEnglishText || "Unavailable";
  return {
    id: `${options.result.correlationId}:${options.timestamp}`,
    timestamp: formatTimestamp(options.timestamp),
    patientRequest: options.requestText.trim() || "No request text captured",
    englishTranslation,
    category: options.result.requestCategory ?? "unknown",
    response: options.result.displayText,
    emergencyLevel: options.result.zone,
    needToDo: classifyNeedToDo(options.result),
  };
}
