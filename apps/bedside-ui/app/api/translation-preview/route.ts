import { NextResponse } from "next/server";

import { buildTranslationPreview } from "../../../lib/translation-preview";

type TranslationPreviewRequest = {
  text?: string;
  sourceLanguage?: string;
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
      },
      { status: 400 },
    );
  }

  const result = await buildTranslationPreview({
    text: input.text ?? "",
    sourceLanguage: input.sourceLanguage ?? "English",
  });

  return NextResponse.json(result);
}
