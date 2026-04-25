import { describe, expect, it, vi } from "vitest";

vi.mock("../lib/translation-preview", () => ({
  buildTranslationPreview: vi.fn(async () => ({
    translatedEnglishText: "I need water.",
    translationStatus: "ready",
    sourceLanguage: "Mandarin Chinese",
    translationSource: "preview",
  })),
  prewarmTranslationRuntime: vi.fn(async () => true),
}));

import { POST } from "../app/api/translation-preview/route";
import {
  buildTranslationPreview,
  prewarmTranslationRuntime,
} from "../lib/translation-preview";

describe("translation preview route", () => {
  it("passes the request abort signal into live translation generation", async () => {
    const controller = new AbortController();
    const request = new Request("http://127.0.0.1:3100/api/translation-preview", {
      method: "POST",
      headers: {
        "content-type": "application/json",
      },
      body: JSON.stringify({
        text: "给我一杯水",
        sourceLanguage: "Mandarin Chinese",
      }),
      signal: controller.signal,
    });

    const response = await POST(request);
    const payload = await response.json();

    expect(payload).toMatchObject({
      translatedEnglishText: "I need water.",
      translationStatus: "ready",
      sourceLanguage: "Mandarin Chinese",
    });
    expect(buildTranslationPreview).toHaveBeenCalledTimes(1);
    const [, options] = vi.mocked(buildTranslationPreview).mock.calls[0]!;
    expect(options).toMatchObject({
      purpose: "preview",
    });
    expect(options?.signal).toBe(request.signal);
  });

  it("passes the request abort signal into warmup too", async () => {
    const controller = new AbortController();
    const request = new Request("http://127.0.0.1:3100/api/translation-preview", {
      method: "POST",
      headers: {
        "content-type": "application/json",
      },
      body: JSON.stringify({
        sourceLanguage: "Mandarin Chinese",
        warmup: true,
      }),
      signal: controller.signal,
    });

    const response = await POST(request);
    const payload = await response.json();

    expect(payload).toMatchObject({
      warmed: true,
      sourceLanguage: "Mandarin Chinese",
    });
    expect(prewarmTranslationRuntime).toHaveBeenCalledTimes(1);
    const [, options] = vi.mocked(prewarmTranslationRuntime).mock.calls[0]!;
    expect(options?.signal).toBe(request.signal);
  });
});
