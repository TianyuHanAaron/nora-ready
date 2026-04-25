import { describe, expect, it, vi } from "vitest";

import {
  DEFAULT_BEDSIDE_LANGUAGE,
  POPULAR_BEDSIDE_LANGUAGES,
  buildTranslationPreview,
  normalizeLanguageName,
  prewarmTranslationRuntime,
  resolveSubmissionTranslation,
} from "../lib/translation-preview";

describe("translation preview helpers", () => {
  it("exposes 20 default bedside languages", () => {
    expect(POPULAR_BEDSIDE_LANGUAGES).toHaveLength(20);
    expect(DEFAULT_BEDSIDE_LANGUAGE.label).toBe("English");
  });

  it("normalizes custom language names", () => {
    expect(normalizeLanguageName("  hebrew ")).toBe("Hebrew");
    expect(normalizeLanguageName("MANDARIN CHINESE")).toBe("Mandarin Chinese");
  });

  it("short-circuits english input without calling ollama", async () => {
    const fetchMock = vi.fn();

    const result = await buildTranslationPreview(
      {
        text: "I need water",
        sourceLanguage: "English",
      },
      {
        fetchImpl: fetchMock,
      },
    );

    expect(result.translatedEnglishText).toBe("I need water");
    expect(result.translationStatus).toBe("ready");
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("returns unavailable when the local model runtime is not configured", async () => {
    const result = await buildTranslationPreview(
      {
        text: "שלום, אני צריך עזרה",
        sourceLanguage: "Hebrew",
      },
      {
        environment: {},
      },
    );

    expect(result.translationStatus).toBe("unavailable");
    expect(result.translatedEnglishText).toBe("");
  });

  it("reuses a ready preview translation on submit without calling ollama again", async () => {
    const fetchMock = vi.fn();

    const result = await resolveSubmissionTranslation(
      {
        rawText: "我想喝水",
        sourceLanguage: "Mandarin Chinese",
        translatedEnglishText: "I want some water.",
        translationStatus: "ready",
      },
      {
        fetchImpl: fetchMock,
      },
    );

    expect(result).toMatchObject({
      translatedEnglishText: "I want some water.",
      translationStatus: "ready",
      sourceLanguage: "Mandarin Chinese",
      translationSource: "preview",
    });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("performs a submit-time translation when preview translation is missing", async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({
        response: JSON.stringify({
          translatedEnglishText: "Who is my attending doctor?",
        }),
      }),
    });
    const result = await resolveSubmissionTranslation(
      {
        rawText: "我的主治医师是谁",
        sourceLanguage: "Mandarin Chinese",
        translationStatus: "unavailable",
      },
      {
        environment: {
          NORA_LOCAL_LLM_ENABLED: "true",
          NORA_LOCAL_LLM_BASE_URL: "http://127.0.0.1:11434",
          NORA_LOCAL_LLM_MODEL: "gemma4:e4b",
        },
        fetchImpl: fetchMock,
      },
    );

    expect(result).toMatchObject({
      translatedEnglishText: "Who is my attending doctor?",
      translationStatus: "ready",
      sourceLanguage: "Mandarin Chinese",
      translationSource: "submit_fallback",
    });
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("honors an upstream abort signal for preview translation requests", async () => {
    const fetchMock = vi.fn(
      (_input: RequestInfo | URL, init?: RequestInit) =>
        new Promise<Response>((_resolve, reject) => {
          init?.signal?.addEventListener("abort", () => {
            reject(new DOMException("Aborted", "AbortError"));
          });
        }),
    );
    const controller = new AbortController();
    const promise = buildTranslationPreview(
      {
        text: "我要上厕所",
        sourceLanguage: "Mandarin Chinese",
      },
      {
        environment: {
          NORA_LOCAL_LLM_ENABLED: "true",
          NORA_LOCAL_LLM_BASE_URL: "http://127.0.0.1:11434",
          NORA_LOCAL_LLM_MODEL: "gemma4:e4b",
        },
        fetchImpl: fetchMock,
        purpose: "preview",
        signal: controller.signal,
      },
    );

    controller.abort();
    const result = await promise;

    expect(result).toMatchObject({
      translatedEnglishText: "",
      translationStatus: "unavailable",
      sourceLanguage: "Mandarin Chinese",
      translationSource: "none",
    });
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("skips prewarm when the local model runtime is not configured", async () => {
    const fetchMock = vi.fn();

    const warmed = await prewarmTranslationRuntime("Mandarin Chinese", {
      environment: {},
      fetchImpl: fetchMock,
    });

    expect(warmed).toBe(false);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("prewarms the local translation runtime for non-english languages", async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      text: async () => '{"ready":true}',
    });

    const warmed = await prewarmTranslationRuntime("Mandarin Chinese", {
      environment: {
        NORA_LOCAL_LLM_ENABLED: "true",
        NORA_LOCAL_LLM_BASE_URL: "http://127.0.0.1:11434",
        NORA_LOCAL_LLM_MODEL: "gemma4:e4b",
      },
      fetchImpl: fetchMock,
    });

    expect(warmed).toBe(true);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(fetchMock).toHaveBeenCalledWith(
      "http://127.0.0.1:11434/api/generate",
      expect.objectContaining({
        method: "POST",
        body: expect.stringContaining('"keep_alive":"10m"'),
      }),
    );
  });
});
