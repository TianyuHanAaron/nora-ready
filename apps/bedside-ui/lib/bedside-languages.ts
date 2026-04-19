export type BedsideLanguageOption = {
  label: string;
  speechLocale: string;
};

export const POPULAR_BEDSIDE_LANGUAGES: BedsideLanguageOption[] = [
  { label: "English", speechLocale: "en-AU" },
  { label: "Mandarin Chinese", speechLocale: "zh-CN" },
  { label: "Hindi", speechLocale: "hi-IN" },
  { label: "Spanish", speechLocale: "es-ES" },
  { label: "French", speechLocale: "fr-FR" },
  { label: "Arabic", speechLocale: "ar-SA" },
  { label: "Bengali", speechLocale: "bn-BD" },
  { label: "Portuguese", speechLocale: "pt-BR" },
  { label: "Russian", speechLocale: "ru-RU" },
  { label: "Urdu", speechLocale: "ur-PK" },
  { label: "Indonesian", speechLocale: "id-ID" },
  { label: "German", speechLocale: "de-DE" },
  { label: "Japanese", speechLocale: "ja-JP" },
  { label: "Nigerian Pidgin", speechLocale: "en-NG" },
  { label: "Marathi", speechLocale: "mr-IN" },
  { label: "Telugu", speechLocale: "te-IN" },
  { label: "Turkish", speechLocale: "tr-TR" },
  { label: "Tamil", speechLocale: "ta-IN" },
  { label: "Yue Chinese (Cantonese)", speechLocale: "yue-HK" },
  { label: "Vietnamese", speechLocale: "vi-VN" },
];

export const DEFAULT_BEDSIDE_LANGUAGE = POPULAR_BEDSIDE_LANGUAGES[0]!;

export function normalizeLanguageName(value: string) {
  return value
    .trim()
    .replace(/\s+/g, " ")
    .toLowerCase()
    .replace(/\b\w/g, (character) => character.toUpperCase());
}

export function findBedsideLanguageOption(value: string) {
  const normalized = normalizeLanguageName(value);
  return POPULAR_BEDSIDE_LANGUAGES.find((option) => option.label === normalized) ?? null;
}
