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
  it("classifies a water request as water", () => {
    const entry = buildBedsideLogEntry({
      timestamp: "2026-04-19T08:30:00.000Z",
      requestText: "Can I have some water?",
      result: buildResult({}),
    });

    expect(entry.patientRequest).toBe("Can I have some water?");
    expect(entry.needToDo).toBe("water");
    expect(entry.emergencyLevel).toBe("green");
  });

  it("classifies interpreter requests from detected non-english responses as translation support", () => {
    const entry = buildBedsideLogEntry({
      timestamp: "2026-04-19T08:32:00.000Z",
      requestText: "Necesito agua, por favor.",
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
      translatedEnglishText: "Hello, I need help.",
      result: buildResult({
        displayText: "Your request has been received.",
      }),
    });

    expect(entry.patientRequest).toBe("שלום, אני צריך עזרה");
  });

  it("uses translated english text to classify water requests in the visible log", () => {
    const entry = buildBedsideLogEntry({
      timestamp: "2026-04-19T08:35:00.000Z",
      requestText: "我想喝水",
      translatedEnglishText: "I want some water.",
      result: buildResult({}),
    });

    expect(entry.patientRequest).toBe("我想喝水");
    expect(entry.needToDo).toBe("water");
  });

  it("uses translated english text to classify comfort requests in the visible log", () => {
    const entry = buildBedsideLogEntry({
      timestamp: "2026-04-19T08:36:00.000Z",
      requestText: "我想要被子",
      translatedEnglishText: "I want a blanket.",
      result: buildResult({}),
    });

    expect(entry.patientRequest).toBe("我想要被子");
    expect(entry.needToDo).toBe("comfort");
  });

  it("classifies red requests as emergency response", () => {
    const entry = buildBedsideLogEntry({
      timestamp: "2026-04-19T08:34:00.000Z",
      requestText: "I cannot breathe.",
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
