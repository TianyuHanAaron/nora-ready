import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("../lib/bedside-data", () => ({
  resolveBedsideRuntimeConfig: () => ({
    apiBaseUrl: "http://127.0.0.1:4000",
    machineSharedToken: "machine-token",
    machineId: "bedside-ui",
    schemaVersion: "0.1.0",
    assignment: {
      deviceId: "bedside-clean-901a",
      deviceSerialNumber: "NORA-DEMO-CLEAN-901-A",
      wardId: "WARD-CLEAN",
      roomId: "901",
      bedId: "A",
    },
  }),
}));

vi.mock("../lib/translation-preview", () => ({
  resolveSubmissionTranslation: vi.fn(async (input: { rawText: string; sourceLanguage?: string }) => ({
    translatedEnglishText: "",
    translationStatus: "unavailable",
    sourceLanguage: input.sourceLanguage ?? "English",
    translationSource: "none",
  })),
}));

import { POST } from "../app/api/requests/route";
import {
  LIVE_API_UNTRANSLATED_NON_ENGLISH_REQUEST_TIMEOUT_MS,
} from "../lib/request-timeout";
import { resolveSubmissionTranslation } from "../lib/translation-preview";

describe("bedside request route", () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.useRealTimers();
  });

  it("fails boundedly when the upstream live API call stalls", async () => {
    const fetchMock = vi.fn(
      (_input: RequestInfo | URL, init?: RequestInit) =>
        new Promise<Response>((_resolve, reject) => {
          init?.signal?.addEventListener("abort", () => {
            reject(new DOMException("Aborted", "AbortError"));
          });
        }),
    );
    vi.stubGlobal("fetch", fetchMock);

    const request = new Request("http://127.0.0.1:3100/api/requests", {
      method: "POST",
      headers: {
        "content-type": "application/json",
      },
      body: JSON.stringify({
        rawText: "我需要毯子",
        sourceLanguage: "Mandarin Chinese",
        translationStatus: "unavailable",
        locale: "en-AU",
        inputMode: "text",
        isEmergencyIntent: false,
        metadata: {
          requestSurface: "text",
        },
      }),
    });

    const responsePromise = POST(request);
    await vi.advanceTimersByTimeAsync(
      LIVE_API_UNTRANSLATED_NON_ENGLISH_REQUEST_TIMEOUT_MS + 1,
    );

    const response = await responsePromise;
    const payload = (await response.json()) as Record<string, unknown>;

    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(payload).toMatchObject({
      source: "local_fallback",
      interactionState: "offline_buffered",
      deviceMode: "offline_buffering",
      responseClass: "DEGRADED_MODE",
      zone: "amber",
    });
    expect(payload.note).toContain(
      String(LIVE_API_UNTRANSLATED_NON_ENGLISH_REQUEST_TIMEOUT_MS),
    );
  });

  it("returns preview translation metadata to the bedside client when already available", async () => {
    vi.mocked(resolveSubmissionTranslation).mockResolvedValueOnce({
      translatedEnglishText: "I need to take medicine.",
      translationStatus: "ready",
      sourceLanguage: "Mandarin Chinese",
      translationSource: "preview",
    });

    const fetchMock = vi.fn(async () =>
      new Response(
        JSON.stringify({
          zone: "red",
          priority: "p1_critical",
          responseClass: "REDIRECT_TO_STAFF",
          templateKey: "redirect.staff.default",
          displayText: "A clinician should speak with you directly.",
        }),
        {
          status: 200,
          headers: {
            "content-type": "application/json",
          },
        },
      ),
    );
    vi.stubGlobal("fetch", fetchMock);

    const request = new Request("http://127.0.0.1:3100/api/requests", {
      method: "POST",
      headers: {
        "content-type": "application/json",
      },
      body: JSON.stringify({
        rawText: "我要吃药",
        sourceLanguage: "Mandarin Chinese",
        translationStatus: "unavailable",
        locale: "en-AU",
        inputMode: "text",
        isEmergencyIntent: false,
      }),
    });

    const response = await POST(request);
    const payload = (await response.json()) as Record<string, unknown>;

    expect(payload).toMatchObject({
      responseClass: "REDIRECT_TO_STAFF",
      requestCategory: "unknown",
      priority: "p1_critical",
      translatedEnglishText: "I need to take medicine.",
      sourceLanguage: "Mandarin Chinese",
      translationStatus: "ready",
      translationSource: "preview",
    });
  });

  it("resolves a submit-time translation when preview is unavailable so the log can render it immediately", async () => {
    vi.mocked(resolveSubmissionTranslation).mockResolvedValueOnce({
      translatedEnglishText: "I want to be discharged early.",
      translationStatus: "ready",
      sourceLanguage: "Mandarin Chinese",
      translationSource: "submit_fallback",
    });

    const fetchMock = vi.fn(async (_input: RequestInfo | URL, init?: RequestInit) =>
      new Response(
        JSON.stringify({
          zone: "amber",
          priority: "p2_urgent",
          requestCategory: "discharge_followup_logistics",
          responseClass: "NURSE_NOTIFIED",
          templateKey: "request.nurse_notified.default",
          displayText: "Request received. Nurse notified.",
        }),
        {
          status: 200,
          headers: {
            "content-type": "application/json",
          },
        },
      ),
    );
    vi.stubGlobal("fetch", fetchMock);

    const request = new Request("http://127.0.0.1:3100/api/requests", {
      method: "POST",
      headers: {
        "content-type": "application/json",
      },
      body: JSON.stringify({
        rawText: "我要提前出院",
        sourceLanguage: "Mandarin Chinese",
        translationStatus: "unavailable",
        locale: "en-AU",
        inputMode: "text",
        isEmergencyIntent: false,
      }),
    });

    const response = await POST(request);
    const payload = (await response.json()) as Record<string, unknown>;
    const upstreamBody = JSON.parse(String(fetchMock.mock.calls[0]?.[1]?.body)) as {
      payload?: { metadata?: Record<string, unknown> };
    };

    expect(payload).toMatchObject({
      responseClass: "NURSE_NOTIFIED",
      requestCategory: "discharge_followup_logistics",
      translatedEnglishText: "I want to be discharged early.",
      sourceLanguage: "Mandarin Chinese",
      translationStatus: "ready",
      translationSource: "submit_fallback",
    });
    expect(upstreamBody.payload?.metadata).toMatchObject({
      translatedEnglishText: "I want to be discharged early.",
      sourceLanguage: "Mandarin Chinese",
      translationStatus: "ready",
      translationSource: "submit_fallback",
    });
  });

  it("coerces invalid upstream task priority to a safe bedside default", async () => {
    const fetchMock = vi.fn(async () =>
      new Response(
        JSON.stringify({
          zone: "green",
          priority: "not-a-real-priority",
          responseClass: "REQUEST_RECEIVED",
          templateKey: "request.received.default",
          displayText: "Request received.",
        }),
        {
          status: 200,
          headers: {
            "content-type": "application/json",
          },
        },
      ),
    );
    vi.stubGlobal("fetch", fetchMock);

    const request = new Request("http://127.0.0.1:3100/api/requests", {
      method: "POST",
      headers: {
        "content-type": "application/json",
      },
      body: JSON.stringify({
        rawText: "I need water",
        sourceLanguage: "English",
        translationStatus: "ready",
        locale: "en-AU",
        inputMode: "text",
        isEmergencyIntent: false,
      }),
    });

    const response = await POST(request);
    const payload = (await response.json()) as Record<string, unknown>;

    expect(payload).toMatchObject({
      responseClass: "REQUEST_RECEIVED",
      priority: "p2_urgent",
    });
  });
});
