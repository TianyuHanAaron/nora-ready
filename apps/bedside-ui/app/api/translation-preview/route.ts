import { NextResponse } from "next/server";

import {
  buildTranslationPreview,
  prewarmTranslationRuntime,
} from "../../../lib/translation-preview";

type TranslationPreviewRequest = {
  text?: string;
  sourceLanguage?: string;
  warmup?: boolean;
};

function parseRequest(body: unknown): TranslationPreviewRequest | null {
  if (!body || typeof body !== "object") {
    return null;
  }

  const value = body as Record<string, unknown>;
  const text = typeof value.text === "string" ? value.text : "";
  const sourceLanguage =
    typeof value.sourceLanguage === "string" && value.sourceLanguage.trim().length > 0
      ? value.sourceLanguage
      : "English";

  return {
    text,
    sourceLanguage,
    warmup: value.warmup === true,
  };
}

export async function POST(request: Request) {
  const input = parseRequest(await request.json().catch(() => null));
  if (!input) {
    return NextResponse.json(
      {
        translatedEnglishText: "",
        translationStatus: "unavailable",
        sourceLanguage: "English",
        translationSource: "none",
      },
      { status: 400 },
    );
  }

  if (input.warmup) {
    const warmed = await prewarmTranslationRuntime(input.sourceLanguage ?? "English", {
      signal: request.signal,
    });
    return NextResponse.json({
      warmed,
      sourceLanguage: input.sourceLanguage ?? "English",
    });
  }

  const result = await buildTranslationPreview(
    {
      text: input.text ?? "",
      sourceLanguage: input.sourceLanguage ?? "English",
    },
    {
      purpose: "preview",
      signal: request.signal,
    },
  );

  return NextResponse.json(result);
}
