import { DEFAULT_BEDSIDE_LANGUAGE, normalizeLanguageName } from "./bedside-languages";

type TranslationPreviewPayload = {
  translatedEnglishText?: string;
  translationStatus?: "ready" | "pending" | "unavailable";
};

type ResolveLogEnglishTranslationOptions = {
  requestText: string;
  sourceLanguage?: string | undefined;
  translatedEnglishText?: string | undefined;
  fetchImpl?: typeof fetch | undefined;
  allowNetworkBackfill?: boolean | undefined;
};

const LOG_TRANSLATION_BACKFILL_MAX_ATTEMPTS = 3;
const LOG_TRANSLATION_BACKFILL_RETRY_DELAY_MS = 1500;

const resolvedTranslationCache = new Map<string, string>();
const inflightTranslationCache = new Map<string, Promise<string | null>>();

function buildTranslationCacheKey(requestText: string, sourceLanguage: string) {
  return `${sourceLanguage}::${requestText.trim()}`;
}

function wait(ms: number) {
  return new Promise<void>((resolve) => {
    setTimeout(resolve, ms);
  });
}

export function shouldBackfillLogEnglishTranslation(
  options: ResolveLogEnglishTranslationOptions,
) {
  const sourceLanguage = normalizeLanguageName(
    options.sourceLanguage || DEFAULT_BEDSIDE_LANGUAGE.label,
  );
  if (sourceLanguage === DEFAULT_BEDSIDE_LANGUAGE.label) {
    return false;
  }

  if (!options.requestText.trim()) {
    return false;
  }

  if (options.allowNetworkBackfill === false) {
    return false;
  }

  return !options.translatedEnglishText?.trim();
}

export async function resolveLogEnglishTranslation(
  options: ResolveLogEnglishTranslationOptions,
): Promise<string | null> {
  if (!shouldBackfillLogEnglishTranslation(options)) {
    return options.translatedEnglishText?.trim() || null;
  }

  const sourceLanguage = normalizeLanguageName(
    options.sourceLanguage || DEFAULT_BEDSIDE_LANGUAGE.label,
  );
  const requestText = options.requestText.trim();
  const cacheKey = buildTranslationCacheKey(requestText, sourceLanguage);
  const cachedTranslation = resolvedTranslationCache.get(cacheKey);
  if (cachedTranslation) {
    return cachedTranslation;
  }

  const inflightTranslation = inflightTranslationCache.get(cacheKey);
  if (inflightTranslation) {
    return inflightTranslation;
  }

  const fetchImpl = options.fetchImpl ?? fetch;

  const resolutionPromise = (async () => {
    for (let attempt = 0; attempt < LOG_TRANSLATION_BACKFILL_MAX_ATTEMPTS; attempt += 1) {
      try {
        const response = await fetchImpl("/api/translation-preview", {
          method: "POST",
          headers: {
            "content-type": "application/json",
          },
          body: JSON.stringify({
            text: requestText,
            sourceLanguage,
          }),
        });

        if (response.ok) {
          const payload = (await response.json()) as TranslationPreviewPayload;
          if (
            payload.translationStatus === "ready" &&
            typeof payload.translatedEnglishText === "string"
          ) {
            const translatedEnglishText = payload.translatedEnglishText.trim();
            if (translatedEnglishText) {
              resolvedTranslationCache.set(cacheKey, translatedEnglishText);
              return translatedEnglishText;
            }
          }
        }
      } catch {
        // Retry below with bounded backoff.
      }

      if (attempt < LOG_TRANSLATION_BACKFILL_MAX_ATTEMPTS - 1) {
        await wait(LOG_TRANSLATION_BACKFILL_RETRY_DELAY_MS * (attempt + 1));
      }
    }

    return null;
  })();

  inflightTranslationCache.set(cacheKey, resolutionPromise);
  try {
    return await resolutionPromise;
  } finally {
    inflightTranslationCache.delete(cacheKey);
  }
}

export function resetLogTranslationBackfillStateForTests() {
  resolvedTranslationCache.clear();
  inflightTranslationCache.clear();
}
