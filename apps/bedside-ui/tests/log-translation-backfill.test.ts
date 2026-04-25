import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import {
  resetLogTranslationBackfillStateForTests,
  resolveLogEnglishTranslation,
  shouldBackfillLogEnglishTranslation,
} from "../lib/log-translation-backfill";

describe("log translation backfill", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    resetLogTranslationBackfillStateForTests();
  });

  afterEach(() => {
    vi.useRealTimers();
    resetLogTranslationBackfillStateForTests();
  });

  it("skips backfill for english requests", () => {
    expect(
      shouldBackfillLogEnglishTranslation({
        requestText: "I need water.",
        sourceLanguage: "English",
      }),
    ).toBe(false);
  });

  it("reuses an existing translation without calling the preview endpoint", async () => {
    const fetchMock = vi.fn();

    const result = await resolveLogEnglishTranslation({
      requestText: "给我一杯水",
      sourceLanguage: "Mandarin Chinese",
      translatedEnglishText: "Give me a glass of water.",
      fetchImpl: fetchMock,
    });

    expect(result).toBe("Give me a glass of water.");
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("fetches a missing translation from the preview endpoint", async () => {
    const fetchMock = vi.fn(async () =>
      new Response(
        JSON.stringify({
          translatedEnglishText: "Give me a glass of water.",
          translationStatus: "ready",
        }),
        {
          status: 200,
          headers: {
            "content-type": "application/json",
          },
        },
      ),
    );

    const result = await resolveLogEnglishTranslation({
      requestText: "给我一杯水",
      sourceLanguage: "Mandarin Chinese",
      fetchImpl: fetchMock,
    });

    expect(result).toBe("Give me a glass of water.");
    expect(fetchMock).toHaveBeenCalledWith(
      "/api/translation-preview",
      expect.objectContaining({
        method: "POST",
        body: JSON.stringify({
          text: "给我一杯水",
          sourceLanguage: "Mandarin Chinese",
        }),
      }),
    );
  });

  it("returns null when the preview endpoint cannot provide a translation", async () => {
    const fetchMock = vi.fn(async () =>
      new Response(
        JSON.stringify({
          translatedEnglishText: "",
          translationStatus: "unavailable",
        }),
        {
          status: 200,
          headers: {
            "content-type": "application/json",
          },
        },
      ),
    );

    const resultPromise = resolveLogEnglishTranslation({
      requestText: "给我一杯水",
      sourceLanguage: "Mandarin Chinese",
      fetchImpl: fetchMock,
    });
    await vi.runAllTimersAsync();
    const result = await resultPromise;

    expect(result).toBeNull();
  });

  it("does not start a network backfill when backfill is explicitly disabled", async () => {
    const fetchMock = vi.fn();

    const result = await resolveLogEnglishTranslation({
      requestText: "给我一杯水",
      sourceLanguage: "Mandarin Chinese",
      fetchImpl: fetchMock,
      allowNetworkBackfill: false,
    });

    expect(result).toBeNull();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("retries a temporarily unavailable translation and eventually fills it in", async () => {
    const fetchMock = vi
      .fn()
      .mockImplementationOnce(async () =>
        new Response(
          JSON.stringify({
            translatedEnglishText: "",
            translationStatus: "unavailable",
          }),
          {
            status: 200,
            headers: {
              "content-type": "application/json",
            },
          },
        ),
      )
      .mockImplementationOnce(async () =>
        new Response(
          JSON.stringify({
            translatedEnglishText: "Give me a glass of water.",
            translationStatus: "ready",
          }),
          {
            status: 200,
            headers: {
              "content-type": "application/json",
            },
          },
        ),
      );

    const resultPromise = resolveLogEnglishTranslation({
      requestText: "给我一杯水",
      sourceLanguage: "Mandarin Chinese",
      fetchImpl: fetchMock,
    });

    await vi.runAllTimersAsync();
    const result = await resultPromise;

    expect(result).toBe("Give me a glass of water.");
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it("reuses a resolved translation for repeated identical requests", async () => {
    const fetchMock = vi.fn(async () =>
      new Response(
        JSON.stringify({
          translatedEnglishText: "Give me a glass of water.",
          translationStatus: "ready",
        }),
        {
          status: 200,
          headers: {
            "content-type": "application/json",
          },
        },
      ),
    );

    const firstPromise = resolveLogEnglishTranslation({
      requestText: "给我一杯水",
      sourceLanguage: "Mandarin Chinese",
      fetchImpl: fetchMock,
    });
    await vi.runAllTimersAsync();
    const first = await firstPromise;

    const secondPromise = resolveLogEnglishTranslation({
      requestText: "给我一杯水",
      sourceLanguage: "Mandarin Chinese",
      fetchImpl: fetchMock,
    });
    await vi.runAllTimersAsync();
    const second = await secondPromise;

    expect(first).toBe("Give me a glass of water.");
    expect(second).toBe("Give me a glass of water.");
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });
});
