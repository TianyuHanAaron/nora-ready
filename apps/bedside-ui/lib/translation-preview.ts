import type { BedsideTranslationStatus } from "./bedside-types";
import {
  DEFAULT_BEDSIDE_LANGUAGE,
  POPULAR_BEDSIDE_LANGUAGES,
  normalizeLanguageName,
} from "./bedside-languages";

export { DEFAULT_BEDSIDE_LANGUAGE, POPULAR_BEDSIDE_LANGUAGES, normalizeLanguageName };

const PREVIEW_TRANSLATION_TIMEOUT_MS = 30000;
const SUBMIT_TRANSLATION_TIMEOUT_MS = 15000;
const WARMUP_TRANSLATION_TIMEOUT_MS = 60000;
const OLLAMA_KEEP_ALIVE = "10m";

type TranslationPurpose = "preview" | "submit" | "warmup";
type TranslationSource = "preview" | "submit_fallback" | "none";

type TranslationPreviewInput = {
  text: string;
  sourceLanguage: string;
};

type TranslationPreviewResult = {
  translatedEnglishText: string;
  translationStatus: BedsideTranslationStatus;
  sourceLanguage: string;
  translationSource?: TranslationSource;
};

type TranslationPreviewOptions = {
  environment?: Record<string, string | undefined>;
  fetchImpl?: typeof fetch;
  purpose?: TranslationPurpose;
  signal?: AbortSignal;
};

type SubmissionTranslationInput = {
  rawText: string;
  sourceLanguage?: string;
  translatedEnglishText?: string;
  translationStatus?: BedsideTranslationStatus;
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

function buildWarmupPrompt(sourceLanguage: string) {
  return [
    "You are warming a hospital bedside translation helper.",
    "Return only valid JSON with exactly one key: ready.",
    "Keep the translation model loaded for the next request.",
    `Source language: ${sourceLanguage}`,
  ].join("\n");
}

function buildReadyTranslation(
  translatedEnglishText: string,
  sourceLanguage: string,
  translationSource: TranslationSource,
): TranslationPreviewResult {
  return {
    translatedEnglishText,
    translationStatus: "ready",
    sourceLanguage,
    translationSource,
  };
}

function unavailableTranslation(sourceLanguage: string): TranslationPreviewResult {
  return {
    translatedEnglishText: "",
    translationStatus: "unavailable",
    sourceLanguage,
    translationSource: "none",
  };
}

function getTranslationTimeoutMs(purpose: TranslationPurpose) {
  if (purpose === "submit") {
    return SUBMIT_TRANSLATION_TIMEOUT_MS;
  }
  if (purpose === "warmup") {
    return WARMUP_TRANSLATION_TIMEOUT_MS;
  }
  return PREVIEW_TRANSLATION_TIMEOUT_MS;
}

function getTranslationNumPredict(purpose: TranslationPurpose) {
  if (purpose === "submit") {
    return 96;
  }
  if (purpose === "warmup") {
    return 8;
  }
  return 16;
}

export async function buildTranslationPreview(
  input: TranslationPreviewInput,
  options: TranslationPreviewOptions = {},
): Promise<TranslationPreviewResult> {
  const purpose = options.purpose ?? "preview";
  const sourceLanguage = normalizeLanguageName(input.sourceLanguage || DEFAULT_BEDSIDE_LANGUAGE.label);
  const text = input.text.trim();

  if (!text) {
    return buildReadyTranslation("", sourceLanguage, "none");
  }

  if (sourceLanguage === "English") {
    return buildReadyTranslation(text, sourceLanguage, "none");
  }

  const runtime = readTranslationRuntimeConfig(options.environment ?? process.env);
  if (!runtime) {
    return unavailableTranslation(sourceLanguage);
  }

  const fetchImpl = options.fetchImpl ?? fetch;
  const controller = new AbortController();
  const upstreamSignal = options.signal;
  const timeout = setTimeout(() => controller.abort(), getTranslationTimeoutMs(purpose));
  const abortFromUpstream = () => controller.abort();

  if (upstreamSignal) {
    if (upstreamSignal.aborted) {
      controller.abort();
    } else {
      upstreamSignal.addEventListener("abort", abortFromUpstream, { once: true });
    }
  }

  try {
    const response = await fetchImpl(`${runtime.baseUrl.replace(/\/$/, "")}/api/generate`, {
      method: "POST",
      headers: {
        "content-type": "application/json",
      },
      body: JSON.stringify({
        model: runtime.model,
        stream: false,
        format: "json",
        keep_alive: OLLAMA_KEEP_ALIVE,
        prompt: buildTranslationPrompt({
          text,
          sourceLanguage,
        }),
        options: {
          temperature: 0,
          num_predict: getTranslationNumPredict(purpose),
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

    return buildReadyTranslation(
      translatedEnglishText,
      sourceLanguage,
      purpose === "submit" ? "submit_fallback" : "preview",
    );
  } catch {
    return unavailableTranslation(sourceLanguage);
  } finally {
    clearTimeout(timeout);
    upstreamSignal?.removeEventListener("abort", abortFromUpstream);
  }
}

export async function resolveSubmissionTranslation(
  input: SubmissionTranslationInput,
  options: TranslationPreviewOptions = {},
): Promise<TranslationPreviewResult> {
  const sourceLanguage = normalizeLanguageName(input.sourceLanguage || DEFAULT_BEDSIDE_LANGUAGE.label);
  const rawText = input.rawText.trim();

  if (!rawText) {
    return buildReadyTranslation("", sourceLanguage, "none");
  }

  if (sourceLanguage === "English") {
    return buildReadyTranslation(rawText, sourceLanguage, "none");
  }

  const existingTranslation = input.translatedEnglishText?.trim() ?? "";
  if (existingTranslation && input.translationStatus === "ready") {
    return buildReadyTranslation(existingTranslation, sourceLanguage, "preview");
  }

  return buildTranslationPreview(
    {
      text: rawText,
      sourceLanguage,
    },
    {
      ...options,
      purpose: "submit",
    },
  );
}

export async function prewarmTranslationRuntime(
  sourceLanguage: string,
  options: TranslationPreviewOptions = {},
): Promise<boolean> {
  const normalizedSourceLanguage = normalizeLanguageName(
    sourceLanguage || DEFAULT_BEDSIDE_LANGUAGE.label,
  );
  if (normalizedSourceLanguage === DEFAULT_BEDSIDE_LANGUAGE.label) {
    return false;
  }

  const runtime = readTranslationRuntimeConfig(options.environment ?? process.env);
  if (!runtime) {
    return false;
  }

  const fetchImpl = options.fetchImpl ?? fetch;
  const controller = new AbortController();
  const upstreamSignal = options.signal;
  const timeout = setTimeout(() => controller.abort(), getTranslationTimeoutMs("warmup"));
  const abortFromUpstream = () => controller.abort();

  if (upstreamSignal) {
    if (upstreamSignal.aborted) {
      controller.abort();
    } else {
      upstreamSignal.addEventListener("abort", abortFromUpstream, { once: true });
    }
  }

  try {
    const response = await fetchImpl(`${runtime.baseUrl.replace(/\/$/, "")}/api/generate`, {
      method: "POST",
      headers: {
        "content-type": "application/json",
      },
      body: JSON.stringify({
        model: runtime.model,
        stream: false,
        format: "json",
        keep_alive: OLLAMA_KEEP_ALIVE,
        prompt: buildWarmupPrompt(normalizedSourceLanguage),
        options: {
          temperature: 0,
          num_predict: getTranslationNumPredict("warmup"),
        },
      }),
      signal: controller.signal,
    });

    await response.text().catch(() => "");
    return response.ok;
  } catch {
    return false;
  } finally {
    clearTimeout(timeout);
    upstreamSignal?.removeEventListener("abort", abortFromUpstream);
  }
}

export type {
  SubmissionTranslationInput,
  TranslationPreviewInput,
  TranslationPreviewResult,
  TranslationSource,
};
