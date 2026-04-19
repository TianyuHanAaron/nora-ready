import { describe, expect, it, vi } from "vitest";

import {
  DEFAULT_BEDSIDE_LANGUAGE,
  POPULAR_BEDSIDE_LANGUAGES,
  buildTranslationPreview,
  normalizeLanguageName,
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
});
