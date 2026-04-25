import { describe, expect, it } from "vitest";

import { buildBedsideLogEntry } from "../lib/bedside-session-log";
import type { BedsideSubmissionResult } from "../lib/bedside-types";

function buildResult(
  overrides: Partial<BedsideSubmissionResult>,
): BedsideSubmissionResult {
  return {
    source: "live_api",
    interactionState: "request_received",
    deviceMode: "online",
    responseClass: "REQUEST_RECEIVED",
    templateKey: "request.received.default",
    displayText: "Your request has been received.",
    zone: "green",
    priority: "p3_routine",
    note: "ok",
    correlationId: "corr-123",
    ...overrides,
  };
}

describe("buildBedsideLogEntry", () => {
  it("uses a neutral routine label for green bedside acknowledgements", () => {
    const entry = buildBedsideLogEntry({
      timestamp: "2026-04-19T08:30:00.000Z",
      requestText: "Can I have some water?",
      sourceLanguage: "English",
      result: buildResult({}),
    });

    expect(entry.patientRequest).toBe("Can I have some water?");
    expect(entry.englishTranslation).toBe("Not Applicable");
    expect(entry.category).toBe("unknown");
    expect(entry.needToDo).toBe("general assistance");
    expect(entry.emergencyLevel).toBe("green");
  });

  it("classifies interpreter requests from detected non-english responses as translation support", () => {
    const entry = buildBedsideLogEntry({
      timestamp: "2026-04-19T08:32:00.000Z",
      requestText: "Necesito agua, por favor.",
      sourceLanguage: "Spanish",
      result: buildResult({
        responseClass: "INTERPRETER_REQUESTED",
        displayText: "An interpreter request has been sent.",
      }),
    });

    expect(entry.needToDo).toBe("translation support");
  });

  it("keeps the original patient wording in the visible log even when english translation metadata exists", () => {
    const entry = buildBedsideLogEntry({
      timestamp: "2026-04-19T08:33:00.000Z",
      requestText: "שלום, אני צריך עזרה",
      sourceLanguage: "Hebrew",
      translatedEnglishText: "Hello, I need help.",
      result: buildResult({
        displayText: "Your request has been received.",
      }),
    });

    expect(entry.patientRequest).toBe("שלום, אני צריך עזרה");
    expect(entry.englishTranslation).toBe("Hello, I need help.");
  });

  it("keeps the visible log neutral even when translation metadata is present", () => {
    const entry = buildBedsideLogEntry({
      timestamp: "2026-04-19T08:35:00.000Z",
      requestText: "我想喝水",
      sourceLanguage: "Mandarin Chinese",
      translatedEnglishText: "I want some water.",
      result: buildResult({}),
    });

    expect(entry.patientRequest).toBe("我想喝水");
    expect(entry.englishTranslation).toBe("I want some water.");
    expect(entry.needToDo).toBe("general assistance");
  });

  it("does not infer comfort intent locally from translated text", () => {
    const entry = buildBedsideLogEntry({
      timestamp: "2026-04-19T08:36:00.000Z",
      requestText: "我想要被子",
      sourceLanguage: "Mandarin Chinese",
      translatedEnglishText: "I want a blanket.",
      result: buildResult({}),
    });

    expect(entry.patientRequest).toBe("我想要被子");
    expect(entry.englishTranslation).toBe("I want a blanket.");
    expect(entry.needToDo).toBe("general assistance");
  });

  it("shows unavailable when the input language is non-english but no translation was captured", () => {
    const entry = buildBedsideLogEntry({
      timestamp: "2026-04-19T08:37:00.000Z",
      requestText: "我需要毯子",
      sourceLanguage: "Mandarin Chinese",
      result: buildResult({}),
    });

    expect(entry.englishTranslation).toBe("Unavailable");
  });

  it("uses server-resolved translation metadata when preview translation was unavailable", () => {
    const entry = buildBedsideLogEntry({
      timestamp: "2026-04-19T08:38:00.000Z",
      requestText: "我要吃药",
      sourceLanguage: "Mandarin Chinese",
      result: buildResult({
        requestCategory: "medication_question",
        responseClass: "REDIRECT_TO_STAFF",
        zone: "red",
        displayText: "A clinician should speak with you directly.",
        translatedEnglishText: "I need to take medicine.",
        translationStatus: "ready",
        translationSource: "submit_fallback",
      }),
    });

    expect(entry.englishTranslation).toBe("I need to take medicine.");
    expect(entry.category).toBe("medication_question");
  });

  it("uses clinician review for red staff redirects instead of emergency response", () => {
    const entry = buildBedsideLogEntry({
      timestamp: "2026-04-19T08:39:00.000Z",
      requestText: "我要吃药",
      sourceLanguage: "Mandarin Chinese",
      result: buildResult({
        responseClass: "REDIRECT_TO_STAFF",
        zone: "red",
        displayText: "A clinician should speak with you directly.",
      }),
    });

    expect(entry.needToDo).toBe("clinician review");
    expect(entry.emergencyLevel).toBe("red");
  });

  it("uses nurse follow-up for nurse-notified requests", () => {
    const entry = buildBedsideLogEntry({
      timestamp: "2026-04-19T08:40:00.000Z",
      requestText: "我输液输完了",
      sourceLanguage: "Mandarin Chinese",
      result: buildResult({
        requestCategory: "infusion_attention",
        responseClass: "NURSE_NOTIFIED",
        zone: "amber",
        displayText: "Request received. Nurse notified.",
      }),
    });

    expect(entry.category).toBe("infusion_attention");
    expect(entry.needToDo).toBe("nurse follow-up");
  });

  it("classifies true emergencies as emergency response", () => {
    const entry = buildBedsideLogEntry({
      timestamp: "2026-04-19T08:34:00.000Z",
      requestText: "I cannot breathe.",
      sourceLanguage: "English",
      result: buildResult({
        responseClass: "EMERGENCY_ESCALATED",
        displayText: "Emergency help is on the way.",
        zone: "red",
        priority: "p1_critical",
        interactionState: "emergency_escalated",
        deviceMode: "emergency_local_fallback",
      }),
    });

    expect(entry.needToDo).toBe("emergency response");
    expect(entry.emergencyLevel).toBe("red");
  });
});
