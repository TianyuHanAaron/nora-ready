import { describe, expect, it } from "vitest";

import { loadBedsidePageModel } from "../lib/bedside-data";
import {
  buildFallbackSubmission,
  buildLiveApiRequest,
  buildUnrecognizedSubmission,
  bedsidePhysicalControls,
  normalizeLiveAcceptedResponse,
  resolveInteractionState,
} from "../lib/bedside-machine";

describe("bedside runtime state helpers", () => {
  it("maps approved response classes into interaction states", () => {
    expect(resolveInteractionState("REQUEST_RECEIVED", "online")).toBe(
      "request_received",
    );
    expect(resolveInteractionState("NURSE_NOTIFIED", "online")).toBe(
      "nurse_notified",
    );
    expect(resolveInteractionState("REQUEST_CONFIRMED", "online")).toBe(
      "confirmed",
    );
    expect(resolveInteractionState("REQUEST_IN_PROGRESS", "online")).toBe(
      "in_progress",
    );
    expect(resolveInteractionState("EMERGENCY_ESCALATED", "online")).toBe(
      "emergency_escalated",
    );
    expect(resolveInteractionState("DEGRADED_MODE", "edge_ai_degraded")).toBe(
      "degraded_mode",
    );
  });

  it("builds a local fallback submission for buffered non-emergency requests", () => {
    const result = buildFallbackSubmission({
      correlationId: "corr-1",
      isEmergencyIntent: false,
      failureMode: "offline_buffering",
      reason: "Transport unavailable.",
    });

    expect(result).toMatchObject({
      source: "local_fallback",
      interactionState: "offline_buffered",
      deviceMode: "offline_buffering",
      responseClass: "DEGRADED_MODE",
      zone: "amber",
    });
  });

  it("normalizes a live accepted API result for bedside rendering", () => {
    const result = normalizeLiveAcceptedResponse({
      bedsideRequestId: "request-1",
      nurseTaskId: "task-1",
      requestCategory: "food_water",
      zone: "green",
      priority: "p3_routine",
      responseClass: "REQUEST_RECEIVED",
      templateKey: "request.received.default",
      displayText: "Request received.",
      correlationId: "corr-1",
    });

    expect(result).toMatchObject({
      source: "live_api",
      interactionState: "request_received",
      deviceMode: "online",
      responseClass: "REQUEST_RECEIVED",
      bedsideRequestId: "request-1",
      nurseTaskId: "task-1",
      requestCategory: "food_water",
    });
  });

  it("builds the live API request envelope with explicit device assignment", () => {
    const envelope = buildLiveApiRequest({
      apiMachineToken: "machine-token",
      apiMachineId: "bedside-ui",
      schemaVersion: "0.1.0",
      correlationId: "corr-1",
      occurredAt: "2026-04-15T10:15:30.000Z",
      assignment: {
        deviceId: "bedside-401a",
        deviceSerialNumber: "NORA-DEMO-401-A",
        wardId: "WARD-A",
        roomId: "401",
        bedId: "A",
      },
      input: {
        rawText: "I need water",
        translatedEnglishText: "I need water",
        sourceLanguage: "English",
        translationStatus: "ready",
        locale: "en-AU",
        inputMode: "text",
        isEmergencyIntent: false,
      },
    });

    expect(envelope.headers["x-nora-machine-token"]).toBe("machine-token");
    expect(envelope.body.payload).toMatchObject({
      deviceSerialNumber: "NORA-DEMO-401-A",
      inputMode: "text",
      rawText: "I need water",
      locale: "en-AU",
      isEmergencyIntent: false,
      metadata: {
        translatedEnglishText: "I need water",
        sourceLanguage: "English",
        translationStatus: "ready",
        deviceAssignment: {
          deviceId: "bedside-401a",
          wardId: "WARD-A",
          roomId: "401",
          bedId: "A",
        },
      },
    });
  });

  it("adds a deterministic emergency utterance when the emergency button has no raw text", () => {
    const envelope = buildLiveApiRequest({
      apiMachineToken: "machine-token",
      apiMachineId: "bedside-ui",
      schemaVersion: "0.1.0",
      correlationId: "corr-emergency-1",
      occurredAt: "2026-04-15T10:15:30.000Z",
      assignment: {
        deviceId: "bedside-401a",
        deviceSerialNumber: "NORA-DEMO-401-A",
        wardId: "WARD-A",
        roomId: "401",
        bedId: "A",
      },
      input: {
        rawText: "",
        locale: "en-AU",
        inputMode: "emergency_button",
        isEmergencyIntent: true,
      },
    });

    expect(envelope.body.payload).toMatchObject({
      deviceSerialNumber: "NORA-DEMO-401-A",
      inputMode: "emergency_button",
      rawText: "Emergency button pressed.",
      locale: "en-AU",
      isEmergencyIntent: true,
    });
    expect(envelope.body.payload.metadata).not.toHaveProperty("translatedEnglishText");
    expect(envelope.body.payload.metadata).not.toHaveProperty("sourceLanguage");
    expect(envelope.body.payload.metadata).not.toHaveProperty("translationStatus");
  });

  it("builds an approved repeat-request fallback for unrecognized input", () => {
    const result = buildUnrecognizedSubmission({
      correlationId: "corr-2",
      reason: "Voice transcript was empty.",
    });

    expect(result).toMatchObject({
      source: "local_fallback",
      interactionState: "listening",
      deviceMode: "online",
      responseClass: "REQUEST_NOT_UNDERSTOOD",
      templateKey: "request.not_understood.default",
    });
  });

  it("records the physical device press model for the future bedside appliance", () => {
    expect(bedsidePhysicalControls).toHaveLength(3);
    expect(bedsidePhysicalControls[0]?.control).toBe("Short press");
    expect(bedsidePhysicalControls[2]?.ledTone).toBe("red flash");
  });
});

describe("bedside page model loading", () => {
  it("uses explicit simulation fallback when live config is missing", async () => {
    const model = await loadBedsidePageModel({
      env: {
        NORA_BEDSIDE_DATA_MODE: "auto",
      },
      loadScenarioPackImpl: async () => ({
        packId: "demo-pack",
        version: "2026.04",
        lastUpdated: "2026-04-15",
        scenarios: [],
      }),
    });

    expect(model.mode).toBe("demo");
    if (model.mode === "demo") {
      expect(model.sourceDetail).toContain("configuration is incomplete");
    }
  });

  it("switches to live mode when the bedside runtime config is complete", async () => {
    const model = await loadBedsidePageModel({
      env: {
        NORA_BEDSIDE_DATA_MODE: "live",
        NORA_API_BASE_URL: "http://127.0.0.1:4400",
        NORA_MACHINE_SHARED_TOKEN: "machine-token",
        NORA_MACHINE_ID: "bedside-ui",
        NORA_DEVICE_ID: "bedside-401a",
        NORA_DEVICE_SERIAL_NUMBER: "NORA-DEMO-401-A",
        NORA_WARD_ID: "WARD-A",
        NORA_ROOM_ID: "401",
        NORA_BED_ID: "A",
        NORA_DEFAULT_LOCALE: "en-AU",
      },
      loadScenarioPackImpl: async () => ({
        packId: "unused",
        version: "unused",
        lastUpdated: "unused",
        scenarios: [],
      }),
    });

    expect(model.mode).toBe("live");
    if (model.mode === "live") {
      expect(model.assignment).toMatchObject({
        deviceId: "bedside-401a",
        deviceSerialNumber: "NORA-DEMO-401-A",
      });
    }
  });
});
