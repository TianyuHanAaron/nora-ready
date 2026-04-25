import type { BedsideSubmissionInput } from "./bedside-types";

export const LIVE_API_REQUEST_TIMEOUT_MS = 22_000;
export const LIVE_API_UNTRANSLATED_NON_ENGLISH_REQUEST_TIMEOUT_MS = 35_000;

type LiveApiTimeoutInput = Pick<
  BedsideSubmissionInput,
  "sourceLanguage" | "translationStatus" | "translatedEnglishText"
>;

function hasReadyEnglishTranslation(input: LiveApiTimeoutInput): boolean {
  if (
    typeof input.translatedEnglishText === "string" &&
    input.translatedEnglishText.trim().length > 0
  ) {
    return true;
  }

  return input.translationStatus === "ready";
}

function isUntranslatedNonEnglishRequest(input: LiveApiTimeoutInput): boolean {
  const normalizedSourceLanguage = (input.sourceLanguage ?? "English").trim().toLowerCase();
  if (!normalizedSourceLanguage || normalizedSourceLanguage === "english") {
    return false;
  }

  return !hasReadyEnglishTranslation(input);
}

export function resolveLiveApiRequestTimeoutMs(
  input: LiveApiTimeoutInput,
): number {
  if (isUntranslatedNonEnglishRequest(input)) {
    return LIVE_API_UNTRANSLATED_NON_ENGLISH_REQUEST_TIMEOUT_MS;
  }

  return LIVE_API_REQUEST_TIMEOUT_MS;
}

function isAbortError(error: unknown): boolean {
  return (
    (error instanceof DOMException && error.name === "AbortError") ||
    (error instanceof Error && error.name === "AbortError")
  );
}

export async function fetchWithTimeout(
  input: RequestInfo | URL,
  init: RequestInit,
  options: {
    fetchImpl?: typeof fetch;
    timeoutMs?: number;
  } = {},
) {
  const fetchImpl = options.fetchImpl ?? fetch;
  const timeoutMs = options.timeoutMs ?? LIVE_API_REQUEST_TIMEOUT_MS;
  const controller = new AbortController();
  const timeoutHandle = setTimeout(() => controller.abort(), timeoutMs);

  try {
    return await fetchImpl(input, {
      ...init,
      signal: controller.signal,
    });
  } catch (error) {
    if (isAbortError(error)) {
      throw new Error(`Live bedside submission timed out after ${timeoutMs}ms.`);
    }
    throw error;
  } finally {
    clearTimeout(timeoutHandle);
  }
}
