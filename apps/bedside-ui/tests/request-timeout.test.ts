import { describe, expect, it } from "vitest";

import {
  LIVE_API_REQUEST_TIMEOUT_MS,
  LIVE_API_UNTRANSLATED_NON_ENGLISH_REQUEST_TIMEOUT_MS,
  resolveLiveApiRequestTimeoutMs,
} from "../lib/request-timeout";

describe("live bedside request timeout", () => {
  it("keeps the default timeout for english and translated requests", () => {
    expect(
      resolveLiveApiRequestTimeoutMs({
        sourceLanguage: "English",
        translationStatus: "ready",
        translatedEnglishText: "I need water.",
      }),
    ).toBe(LIVE_API_REQUEST_TIMEOUT_MS);

    expect(
      resolveLiveApiRequestTimeoutMs({
        sourceLanguage: "Mandarin Chinese",
        translationStatus: "ready",
        translatedEnglishText: "I want to be discharged early.",
      }),
    ).toBe(LIVE_API_REQUEST_TIMEOUT_MS);
  });

  it("extends the timeout for untranslated non-english requests", () => {
    expect(
      resolveLiveApiRequestTimeoutMs({
        sourceLanguage: "Mandarin Chinese",
        translationStatus: "unavailable",
      }),
    ).toBe(LIVE_API_UNTRANSLATED_NON_ENGLISH_REQUEST_TIMEOUT_MS);
  });
});
