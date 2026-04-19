import type { BedsideTranslationStatus } from "./bedside-types";
import {
  DEFAULT_BEDSIDE_LANGUAGE,
  POPULAR_BEDSIDE_LANGUAGES,
  normalizeLanguageName,
} from "./bedside-languages";

export { DEFAULT_BEDSIDE_LANGUAGE, POPULAR_BEDSIDE_LANGUAGES, normalizeLanguageName };

const TRANSLATION_TIMEOUT_MS = 4000;

type TranslationPreviewInput = {
  text: string;
  sourceLanguage: string;
};

type TranslationPreviewResult = {
  translatedEnglishText: string;
  translationStatus: BedsideTranslationStatus;
  sourceLanguage: string;
};

type TranslationPreviewOptions = {
  environment?: Record<string, string | undefined>;
  fetchImpl?: typeof fetch;
};

function readTranslationRuntimeConfig(environment: Record<string, string | undefined>) {
  const enabled = (environment.NORA_LOCAL_LLM_ENABLED ?? "").trim().toLowerCase() === "true";
  const baseUrl = (environment.NORA_LOCAL_LLM_BASE_URL ?? "").trim();
  const model = (environment.NORA_LOCAL_LLM_MODEL ?? "").trim();
  if (!enabled || !baseUrl || !model) {
    return null;
  }
  return { baseUrl, model };
}

function buildTranslationPrompt(input: TranslationPreviewInput) {
  return [
    "You are a hospital bedside translation helper.",
    "Return only valid JSON with exactly one key: translatedEnglishText.",
    "Translate the patient's message into natural, concise English.",
    "Do not add explanations, diagnoses, or notes.",
    `Input JSON: ${JSON.stringify(input)}`,
  ].join("\n");
}

function unavailableTranslation(sourceLanguage: string): TranslationPreviewResult {
  return {
    translatedEnglishText: "",
    translationStatus: "unavailable",
    sourceLanguage,
  };
}

export async function buildTranslationPreview(
  input: TranslationPreviewInput,
  options: TranslationPreviewOptions = {},
): Promise<TranslationPreviewResult> {
  const sourceLanguage = normalizeLanguageName(input.sourceLanguage || DEFAULT_BEDSIDE_LANGUAGE.label);
  const text = input.text.trim();

  if (!text) {
    return {
      translatedEnglishText: "",
      translationStatus: "ready",
      sourceLanguage,
    };
  }

  if (sourceLanguage === "English") {
    return {
      translatedEnglishText: text,
      translationStatus: "ready",
      sourceLanguage,
    };
  }

  const runtime = readTranslationRuntimeConfig(options.environment ?? process.env);
  if (!runtime) {
    return unavailableTranslation(sourceLanguage);
  }

  const fetchImpl = options.fetchImpl ?? fetch;
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), TRANSLATION_TIMEOUT_MS);

  try {
    const response = await fetchImpl(`${runtime.baseUrl.replace(/\/$/, "")}/api/generate`, {
      method: "POST",
      headers: {
        "content-type": "application/json",
      },
      body: JSON.stringify({
        model: runtime.model,
        stream: false,
        prompt: buildTranslationPrompt({
          text,
          sourceLanguage,
        }),
        options: {
          temperature: 0,
          num_predict: 96,
        },
      }),
      signal: controller.signal,
    });

    if (!response.ok) {
      return unavailableTranslation(sourceLanguage);
    }

    const payload = (await response.json()) as { response?: string };
    if (typeof payload.response !== "string") {
      return unavailableTranslation(sourceLanguage);
    }

    const parsed = JSON.parse(payload.response) as { translatedEnglishText?: string };
    const translatedEnglishText =
      typeof parsed.translatedEnglishText === "string"
        ? parsed.translatedEnglishText.trim()
        : "";

    if (!translatedEnglishText) {
      return unavailableTranslation(sourceLanguage);
    }

    return {
      translatedEnglishText,
      translationStatus: "ready",
      sourceLanguage,
    };
  } catch {
    return unavailableTranslation(sourceLanguage);
  } finally {
    clearTimeout(timeout);
  }
}

export type { TranslationPreviewInput, TranslationPreviewResult };
