"use client";

import { startTransition, useDeferredValue, useEffect, useRef, useState } from "react";

import {
  DEFAULT_BEDSIDE_LANGUAGE,
  normalizeLanguageName,
  type TranslationPreviewResult,
} from "./translation-preview";
import type { BedsideTranslationStatus } from "./bedside-types";

type UseBedsideTranslationPreviewInput = {
  draft: string;
  sourceLanguage: string;
};

type TranslationPreviewState = TranslationPreviewResult & {
  translationStatus: BedsideTranslationStatus;
};

const TRANSLATION_DEBOUNCE_MS = 350;

function buildReadyState(
  translatedEnglishText: string,
  sourceLanguage: string,
): TranslationPreviewState {
  return {
    translatedEnglishText,
    translationStatus: "ready",
    sourceLanguage,
  };
}

function buildUnavailableState(sourceLanguage: string): TranslationPreviewState {
  return {
    translatedEnglishText: "",
    translationStatus: "unavailable",
    sourceLanguage,
  };
}

export function useBedsideTranslationPreview({
  draft,
  sourceLanguage,
}: UseBedsideTranslationPreviewInput) {
  const normalizedSourceLanguage = normalizeLanguageName(
    sourceLanguage || DEFAULT_BEDSIDE_LANGUAGE.label,
  );
  const deferredDraft = useDeferredValue(draft);
  const deferredSourceLanguage = useDeferredValue(normalizedSourceLanguage);
  const [translationPreview, setTranslationPreview] = useState<TranslationPreviewState>(
    buildReadyState("", normalizedSourceLanguage),
  );
  const latestRequestRef = useRef(0);
  const warmedLanguagesRef = useRef<Set<string>>(new Set());

  useEffect(() => {
    if (
      normalizedSourceLanguage === DEFAULT_BEDSIDE_LANGUAGE.label ||
      warmedLanguagesRef.current.has(normalizedSourceLanguage)
    ) {
      return;
    }

    warmedLanguagesRef.current.add(normalizedSourceLanguage);
    void fetch("/api/translation-preview", {
      method: "POST",
      headers: {
        "content-type": "application/json",
      },
      body: JSON.stringify({
        text: "",
        sourceLanguage: normalizedSourceLanguage,
        warmup: true,
      }),
    }).catch(() => undefined);
  }, [normalizedSourceLanguage]);

  useEffect(() => {
    const trimmedDraft = deferredDraft.trim();

    if (!trimmedDraft) {
      startTransition(() => {
        setTranslationPreview(buildReadyState("", deferredSourceLanguage));
      });
      return;
    }

    if (deferredSourceLanguage === DEFAULT_BEDSIDE_LANGUAGE.label) {
      startTransition(() => {
        setTranslationPreview(buildReadyState(trimmedDraft, deferredSourceLanguage));
      });
      return;
    }

    const requestId = latestRequestRef.current + 1;
    latestRequestRef.current = requestId;
    const controller = new AbortController();
    const timeout = window.setTimeout(() => {
      startTransition(() => {
        setTranslationPreview({
          translatedEnglishText: "",
          translationStatus: "pending",
          sourceLanguage: deferredSourceLanguage,
        });
      });

      void fetch("/api/translation-preview", {
        method: "POST",
        headers: {
          "content-type": "application/json",
        },
        body: JSON.stringify({
          text: trimmedDraft,
          sourceLanguage: deferredSourceLanguage,
        }),
        signal: controller.signal,
      })
        .then(async (response) => {
          if (!response.ok) {
            return buildUnavailableState(deferredSourceLanguage);
          }

          const payload = (await response.json()) as Partial<TranslationPreviewResult>;
          const translatedEnglishText =
            typeof payload.translatedEnglishText === "string"
              ? payload.translatedEnglishText.trim()
              : "";
          const sourceLanguageFromPayload =
            typeof payload.sourceLanguage === "string" && payload.sourceLanguage.trim().length > 0
              ? normalizeLanguageName(payload.sourceLanguage)
              : deferredSourceLanguage;
          const translationStatus =
            payload.translationStatus === "ready" ||
            payload.translationStatus === "pending" ||
            payload.translationStatus === "unavailable"
              ? payload.translationStatus
              : "unavailable";

          return {
            translatedEnglishText,
            translationStatus,
            sourceLanguage: sourceLanguageFromPayload,
          } satisfies TranslationPreviewState;
        })
        .catch(() => buildUnavailableState(deferredSourceLanguage))
        .then((nextState) => {
          if (!nextState || latestRequestRef.current !== requestId || controller.signal.aborted) {
            return;
          }

          startTransition(() => {
            setTranslationPreview(nextState);
          });
        });
    }, TRANSLATION_DEBOUNCE_MS);

    return () => {
      controller.abort();
      window.clearTimeout(timeout);
    };
  }, [deferredDraft, deferredSourceLanguage]);

  return translationPreview;
}
