"use client";

import { startTransition, useEffect, useRef, useState } from "react";
import { resolveMessageTemplate } from "@nora/message-catalog";

import { buildBedsideLogEntry, type BedsideLogEntry } from "../lib/bedside-session-log";
import { resolveLogEnglishTranslation } from "../lib/log-translation-backfill";
import {
  DEFAULT_BEDSIDE_LANGUAGE,
  POPULAR_BEDSIDE_LANGUAGES,
  findBedsideLanguageOption,
  normalizeLanguageName,
} from "../lib/bedside-languages";
import { getBedsideUiCopy } from "../lib/bedside-ui-copy";
import { useBedsideTranslationPreview } from "../lib/use-bedside-translation-preview";
import type {
  BedsideLiveModel,
  BedsideSubmissionInput,
  BedsideSubmissionResult,
} from "../lib/bedside-types";

type BedsideExperienceProps = {
  model: BedsideLiveModel;
};

type BrowserSpeechAlternative = {
  transcript?: string;
};

type BrowserSpeechResult = ArrayLike<BrowserSpeechAlternative>;

type BrowserSpeechEvent = {
  results: ArrayLike<BrowserSpeechResult>;
};

type BrowserSpeechRecognition = {
  continuous: boolean;
  interimResults: boolean;
  lang: string;
  onend: (() => void) | null;
  onerror: (() => void) | null;
  onresult: ((event: BrowserSpeechEvent) => void) | null;
  start: () => void;
  stop: () => void;
  abort: () => void;
};

type BrowserSpeechConstructor = new () => BrowserSpeechRecognition;

const REQUEST_HOLD_EMERGENCY_MS = 5000;
const MAX_LOG_ROWS = 16;

function resolveSpeechRecognitionConstructor(): BrowserSpeechConstructor | null {
  if (typeof window === "undefined") {
    return null;
  }

  const speechWindow = window as Window & {
    SpeechRecognition?: BrowserSpeechConstructor;
    webkitSpeechRecognition?: BrowserSpeechConstructor;
  };

  return speechWindow.SpeechRecognition ?? speechWindow.webkitSpeechRecognition ?? null;
}

function defaultRequestText(input: BedsideSubmissionInput) {
  if (input.rawText.trim().length > 0) {
    return input.rawText.trim();
  }

  if (input.isEmergencyIntent) {
    return "Emergency assistance requested";
  }

  return "Bedside assistance requested";
}

function clampLog(entries: BedsideLogEntry[]) {
  return entries.slice(0, MAX_LOG_ROWS);
}

function resolvePreviewCopy(options: {
  draft: string;
  sourceLanguage: string;
  translatedEnglishText: string;
  translationStatus: "ready" | "pending" | "unavailable";
}) {
  if (!options.draft.trim()) {
    return "English preview will appear here while the patient types.";
  }

  if (options.translationStatus === "pending") {
    return `Translating from ${options.sourceLanguage}...`;
  }

  if (options.translationStatus === "unavailable") {
    return "English preview unavailable right now. Request will still send.";
  }

  return options.translatedEnglishText || "English preview unavailable right now. Request will still send.";
}

export function BedsideExperience({ model }: BedsideExperienceProps) {
  const [draft, setDraft] = useState("");
  const [requestMode, setRequestMode] = useState<"text" | "voice">("text");
  const [interactionState, setInteractionState] = useState("idle");
  const [deviceMode, setDeviceMode] = useState("online");
  const [result, setResult] = useState<BedsideSubmissionResult | null>(null);
  const [lastRequest, setLastRequest] = useState("");
  const [composeStatus, setComposeStatus] = useState("Type request, then tap Request.");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isListening, setIsListening] = useState(false);
  const [isArmingEmergency, setIsArmingEmergency] = useState(false);
  const [holdCountdown, setHoldCountdown] = useState<number | null>(null);
  const [logOpen, setLogOpen] = useState(false);
  const [sessionLog, setSessionLog] = useState<BedsideLogEntry[]>([]);
  const [themeMode, setThemeMode] = useState<"light" | "dark">("light");
  const [languageMenuOpen, setLanguageMenuOpen] = useState(false);
  const [selectedLanguage, setSelectedLanguage] = useState(DEFAULT_BEDSIDE_LANGUAGE.label);
  const [customLanguageQuery, setCustomLanguageQuery] = useState("");

  const textAreaRef = useRef<HTMLTextAreaElement | null>(null);
  const languageMenuRef = useRef<HTMLDivElement | null>(null);
  const speechRecognitionRef = useRef<BrowserSpeechRecognition | null>(null);
  const holdTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const holdIntervalRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const emergencyTriggeredRef = useRef(false);

  const effectiveSourceLanguage =
    customLanguageQuery.trim().length > 0
      ? normalizeLanguageName(customLanguageQuery)
      : selectedLanguage;
  const speechLocale =
    findBedsideLanguageOption(effectiveSourceLanguage)?.speechLocale ?? model.defaultLocale;
  const uiCopy = getBedsideUiCopy(effectiveSourceLanguage);
  const translationPreview = useBedsideTranslationPreview({
    draft,
    sourceLanguage: effectiveSourceLanguage,
  });

  useEffect(() => {
    return () => {
      if (holdTimeoutRef.current) {
        clearTimeout(holdTimeoutRef.current);
      }
      if (holdIntervalRef.current) {
        clearInterval(holdIntervalRef.current);
      }
      speechRecognitionRef.current?.abort();
    };
  }, []);

  useEffect(() => {
    if (!languageMenuOpen) {
      return;
    }

    function handlePointerDown(event: MouseEvent) {
      if (
        languageMenuRef.current &&
        event.target instanceof Node &&
        !languageMenuRef.current.contains(event.target)
      ) {
        setLanguageMenuOpen(false);
      }
    }

    document.addEventListener("mousedown", handlePointerDown);
    return () => {
      document.removeEventListener("mousedown", handlePointerDown);
    };
  }, [languageMenuOpen]);

  useEffect(() => {
    if (
      result === null &&
      lastRequest.length === 0 &&
      draft.trim().length === 0 &&
      !isListening &&
      !isArmingEmergency &&
      !isSubmitting
    ) {
      setComposeStatus(uiCopy.subtitle);
    }
  }, [
    draft,
    isArmingEmergency,
    isListening,
    isSubmitting,
    lastRequest,
    result,
    uiCopy.subtitle,
  ]);

  function resetHoldTracking() {
    if (holdTimeoutRef.current) {
      clearTimeout(holdTimeoutRef.current);
      holdTimeoutRef.current = null;
    }
    if (holdIntervalRef.current) {
      clearInterval(holdIntervalRef.current);
      holdIntervalRef.current = null;
    }
    setIsArmingEmergency(false);
    setHoldCountdown(null);
  }

  function appendLogEntry(
    requestText: string,
    nextResult: BedsideSubmissionResult,
    sourceLanguage?: string,
    translatedEnglishText?: string,
  ) {
    const entry = buildBedsideLogEntry({
      timestamp: new Date().toISOString(),
      requestText,
      ...(sourceLanguage ? { sourceLanguage } : {}),
      ...(translatedEnglishText ? { translatedEnglishText } : {}),
      result: nextResult,
    });
    setSessionLog((current) => clampLog([entry, ...current]));
    return entry.id;
  }

  function updateLogEntryTranslation(entryId: string, translatedEnglishText: string) {
    startTransition(() => {
      setSessionLog((current) =>
        current.map((entry) =>
          entry.id === entryId
            ? {
                ...entry,
                englishTranslation: translatedEnglishText,
              }
            : entry,
        ),
      );
    });
  }

  function backfillLogEntryTranslation(options: {
    entryId: string;
    requestText: string;
    sourceLanguage?: string | undefined;
    translatedEnglishText?: string | undefined;
    allowNetworkBackfill?: boolean | undefined;
  }) {
    void resolveLogEnglishTranslation({
      requestText: options.requestText,
      sourceLanguage: options.sourceLanguage,
      translatedEnglishText: options.translatedEnglishText,
      allowNetworkBackfill: options.allowNetworkBackfill,
    }).then((resolvedTranslation) => {
      if (!resolvedTranslation) {
        return;
      }
      updateLogEntryTranslation(options.entryId, resolvedTranslation);
    });
  }

  async function submitInput(input: BedsideSubmissionInput) {
    const requestText = defaultRequestText(input);

    setIsSubmitting(true);
    setLastRequest(requestText);
    setResult(null);
    setComposeStatus(
      input.isEmergencyIntent
        ? "Emergency request is being sent now."
        : "Request is being sent now.",
    );
    setInteractionState(input.isEmergencyIntent ? "emergency_escalated" : "submitting");
    setDeviceMode(input.isEmergencyIntent ? "emergency_local_fallback" : "online");

    try {
      const response = await fetch("/api/requests", {
        method: "POST",
        headers: {
          "content-type": "application/json",
        },
        body: JSON.stringify(input),
      });
      const normalized = (await response.json()) as BedsideSubmissionResult;

      setResult(normalized);
      setDeviceMode(normalized.deviceMode);
      setInteractionState(normalized.interactionState);
      setComposeStatus(
        input.isEmergencyIntent
          ? "Emergency submitted automatically."
          : "Request submitted successfully.",
      );
      const entryId = appendLogEntry(
        requestText,
        normalized,
        input.sourceLanguage,
        input.translatedEnglishText,
      );
      backfillLogEntryTranslation({
        entryId,
        requestText,
        sourceLanguage: input.sourceLanguage,
        translatedEnglishText:
          input.translatedEnglishText || normalized.translatedEnglishText,
        allowNetworkBackfill:
          normalized.source === "live_api" && normalized.responseClass !== "DEGRADED_MODE",
      });
      if (!input.isEmergencyIntent && normalized.source === "live_api") {
        setDraft("");
        setRequestMode("text");
      }
    } catch {
      const fallbackMessage = resolveMessageTemplate({
        responseClass: input.isEmergencyIntent ? "EMERGENCY_ESCALATED" : "DEGRADED_MODE",
        templateKey: input.isEmergencyIntent
          ? "emergency.escalated.default"
          : "system.degraded.buffering",
        locale: model.defaultLocale,
      });
      const fallbackResult: BedsideSubmissionResult = {
        source: "local_fallback",
        interactionState: input.isEmergencyIntent ? "emergency_escalated" : "offline_buffered",
        deviceMode: input.isEmergencyIntent ? "emergency_local_fallback" : "offline_buffering",
        responseClass: input.isEmergencyIntent ? "EMERGENCY_ESCALATED" : "DEGRADED_MODE",
        templateKey: fallbackMessage.templateKey,
        displayText: fallbackMessage.displayText,
        speechText: fallbackMessage.speechText ?? null,
        zone: input.isEmergencyIntent ? "red" : "amber",
        priority: input.isEmergencyIntent ? "p1_critical" : "p2_urgent",
        note: "The local bedside runtime fell back to explicit degraded behavior.",
        correlationId: "local-fallback",
      };

      setResult(fallbackResult);
      setInteractionState(fallbackResult.interactionState);
      setDeviceMode(fallbackResult.deviceMode);
      setComposeStatus(
        input.isEmergencyIntent
          ? "Emergency request used the local fallback path."
          : "Request used the local fallback path.",
      );
      const entryId = appendLogEntry(
        requestText,
        fallbackResult,
        input.sourceLanguage,
        input.translatedEnglishText,
      );
      backfillLogEntryTranslation({
        entryId,
        requestText,
        sourceLanguage: input.sourceLanguage,
        translatedEnglishText: input.translatedEnglishText,
        allowNetworkBackfill: false,
      });
    } finally {
      setIsSubmitting(false);
    }
  }

  async function submitCurrentDraft() {
    const rawText = draft.trim();
    if (!rawText) {
      setComposeStatus("Write or speak the patient request before sending.");
      textAreaRef.current?.focus();
      return;
    }

    await submitInput({
      rawText,
      ...(translationPreview.translatedEnglishText.trim().length > 0
        ? {
            translatedEnglishText: translationPreview.translatedEnglishText.trim(),
          }
        : {}),
      sourceLanguage: effectiveSourceLanguage,
      translationStatus: translationPreview.translationStatus,
      locale: model.defaultLocale,
      inputMode: requestMode,
      isEmergencyIntent: false,
      metadata: {
        requestSurface: requestMode,
      },
    });
  }

  async function triggerEmergency(source: "emergency_button" | "request_hold") {
    await submitInput({
      rawText:
        source === "request_hold"
          ? "Emergency triggered by long press on the request button"
          : "Emergency button pressed",
      locale: model.defaultLocale,
      inputMode: "emergency_button",
      isEmergencyIntent: true,
      metadata: {
        emergencySource:
          source === "request_hold" ? "request_button_hold" : "bedside_touch_ui",
      },
    });
  }

  function armRequestEmergency() {
    if (isSubmitting) {
      return;
    }

    emergencyTriggeredRef.current = false;
    setIsArmingEmergency(true);
    setHoldCountdown(Math.ceil(REQUEST_HOLD_EMERGENCY_MS / 1000));
    setComposeStatus("Keep holding Request to automatically trigger emergency.");

    const startedAt = Date.now();
    holdIntervalRef.current = setInterval(() => {
      const remainingMs = REQUEST_HOLD_EMERGENCY_MS - (Date.now() - startedAt);
      if (remainingMs > 0) {
        setHoldCountdown(Math.ceil(remainingMs / 1000));
      }
    }, 100);

    holdTimeoutRef.current = setTimeout(() => {
      emergencyTriggeredRef.current = true;
      resetHoldTracking();
      void triggerEmergency("request_hold");
    }, REQUEST_HOLD_EMERGENCY_MS);
  }

  function releaseRequestEmergency() {
    if (emergencyTriggeredRef.current) {
      emergencyTriggeredRef.current = false;
      return;
    }

    if (!isArmingEmergency) {
      return;
    }

    resetHoldTracking();
    setComposeStatus("Request hold cancelled. Tap Request to send normally.");
  }

  function handleRequestClick() {
    if (emergencyTriggeredRef.current || isSubmitting) {
      emergencyTriggeredRef.current = false;
      return;
    }

    void submitCurrentDraft();
  }

  function activateTextRequest() {
    if (isListening) {
      speechRecognitionRef.current?.stop();
    }
    setRequestMode("text");
    setComposeStatus("Type request, then tap Request.");
    textAreaRef.current?.focus();
  }

  function toggleVoiceRequest() {
    const SpeechRecognition = resolveSpeechRecognitionConstructor();
    if (!SpeechRecognition) {
      setRequestMode("text");
      setComposeStatus("Voice input is unavailable in this browser. Use Type request.");
      return;
    }

    if (isListening) {
      speechRecognitionRef.current?.stop();
      return;
    }

    const recognition = new SpeechRecognition();
    recognition.continuous = false;
    recognition.interimResults = true;
    recognition.lang = speechLocale;

    recognition.onresult = (event) => {
      const transcript = Array.from(event.results)
        .map((resultSet) => resultSet[0]?.transcript ?? "")
        .join(" ")
        .trim();

      if (transcript.length > 0) {
        setDraft(transcript);
        setInteractionState("listening");
        setComposeStatus("Voice captured. Tap Request to send.");
      }
    };

    recognition.onerror = () => {
      setComposeStatus("Voice input stopped. Type the request if needed.");
      setIsListening(false);
      speechRecognitionRef.current = null;
    };

    recognition.onend = () => {
      setIsListening(false);
      speechRecognitionRef.current = null;
    };

    speechRecognitionRef.current = recognition;
    setRequestMode("voice");
    setIsListening(true);
    setComposeStatus(`Listening in ${effectiveSourceLanguage}. Say what the patient needs.`);
    recognition.start();
  }

  return (
    <main className="bedside-kiosk-shell" data-theme={themeMode}>
      <section className="bedside-kiosk-frame">
        <header className="bedside-kiosk-header">
          <div className="kiosk-heading-copy">
            <h1 className="kiosk-title">{uiCopy.title}</h1>
            <p className="kiosk-subtitle">{uiCopy.subtitle}</p>
          </div>

          <div className="bedside-utility-controls">
            <div className="utility-menu" ref={languageMenuRef}>
              <button
                aria-expanded={languageMenuOpen}
                aria-haspopup="dialog"
                className="utility-button"
                onClick={() => setLanguageMenuOpen((current) => !current)}
                type="button"
              >
                <span className="utility-label">{uiCopy.language}</span>
                <span className="utility-value">{effectiveSourceLanguage}</span>
              </button>

              {languageMenuOpen ? (
                <div className="utility-popover language-popover">
                  <div className="language-popover-header">
                    <strong>{uiCopy.selectLanguage}</strong>
                    <span>{uiCopy.mostSpokenLanguages}</span>
                  </div>

                  <div className="language-list">
                    {POPULAR_BEDSIDE_LANGUAGES.map((language) => (
                      <button
                        className={`language-option${
                          customLanguageQuery.trim().length === 0 &&
                          selectedLanguage === language.label
                            ? " is-selected"
                            : ""
                        }`}
                        key={language.label}
                        onClick={() => {
                          setSelectedLanguage(language.label);
                          setCustomLanguageQuery("");
                          setLanguageMenuOpen(false);
                          setComposeStatus(`Language set to ${language.label}.`);
                        }}
                        type="button"
                      >
                        {language.label}
                      </button>
                    ))}
                  </div>

                  <label className="language-custom-field">
                    <span>{uiCopy.typeLanguageName}</span>
                    <input
                      className="language-custom-input"
                      onChange={(event) => {
                        setCustomLanguageQuery(event.target.value);
                        setComposeStatus("Translation will follow the language you type here.");
                      }}
                      placeholder="Hebrew"
                      type="text"
                      value={customLanguageQuery}
                    />
                  </label>
                </div>
              ) : null}
            </div>

            <button
              className="utility-button utility-toggle"
              onClick={() =>
                setThemeMode((current) => (current === "light" ? "dark" : "light"))
              }
              type="button"
            >
              {themeMode === "light" ? uiCopy.darkMode : uiCopy.lightMode}
            </button>
          </div>
        </header>

        <section className="kiosk-action-stack">
          <section className="request-command-panel">
            <button
              className={`request-launch-button${isArmingEmergency ? " is-arming" : ""}`}
              disabled={isSubmitting}
              onClick={handleRequestClick}
              onPointerCancel={releaseRequestEmergency}
              onPointerDown={armRequestEmergency}
              onPointerLeave={releaseRequestEmergency}
              onPointerUp={releaseRequestEmergency}
              type="button"
            >
              <span className="launch-label">
                {isSubmitting
                  ? uiCopy.request
                  : isArmingEmergency
                    ? `${uiCopy.emergency} ${holdCountdown ?? 5}s`
                    : uiCopy.request}
              </span>
              <span className="launch-copy">
                {isArmingEmergency
                  ? "Keep holding to automatically submit emergency."
                  : uiCopy.requestAction}
              </span>
              <span className="launch-note">{uiCopy.pressAndHold}</span>
            </button>

            <div className="request-composer-panel">
              <div className="request-mode-row">
                <button
                  className={`request-mode-button${requestMode === "text" ? " is-selected" : ""}`}
                  onClick={activateTextRequest}
                  type="button"
                >
                  {uiCopy.typeRequest}
                </button>
                <button
                  className={`request-mode-button${requestMode === "voice" ? " is-selected" : ""}`}
                  onClick={toggleVoiceRequest}
                  type="button"
                >
                  {isListening ? uiCopy.stopSpeaking : uiCopy.speakRequest}
                </button>
              </div>

              <textarea
                ref={textAreaRef}
                className="request-text-area"
                onChange={(event) => {
                  setDraft(event.target.value);
                  if (requestMode !== "text") {
                    setRequestMode("text");
                  }
                }}
                placeholder={uiCopy.requestPlaceholder}
                rows={5}
                value={draft}
              />

              <div
                className={`translation-preview translation-preview--${translationPreview.translationStatus}`}
              >
                <span className="translation-preview-label">{uiCopy.englishPreview}</span>
                <strong className="translation-preview-copy">
                  {resolvePreviewCopy({
                    draft,
                    sourceLanguage: effectiveSourceLanguage,
                    translatedEnglishText: translationPreview.translatedEnglishText,
                    translationStatus: translationPreview.translationStatus,
                  })}
                </strong>
                <span className="translation-preview-meta">
                  {uiCopy.sourceLanguage}: {effectiveSourceLanguage}
                </span>
              </div>

              <p className="request-helper-copy">{composeStatus}</p>

              <div className="latest-response-strip">
                <span className="latest-response-label">{uiCopy.noraResponse}</span>
                <strong>{result?.displayText ?? "No response yet."}</strong>
                <span className="latest-response-meta">
                  {lastRequest ? `You asked: ${lastRequest}` : "No request submitted yet."}
                </span>
                <span className="latest-response-state">
                  {result
                    ? `${result.zone} · ${interactionState.replaceAll("_", " ")} · ${deviceMode.replaceAll("_", " ")}`
                    : "Ready"}
                </span>
              </div>
            </div>
          </section>

          <button
            className="emergency-launch-button"
            disabled={isSubmitting}
            onClick={() => void triggerEmergency("emergency_button")}
            type="button"
          >
            <span className="launch-label">{uiCopy.emergency}</span>
            <span className="launch-copy">{uiCopy.immediateEscalation}</span>
          </button>
        </section>

        <section className="log-section">
          <button
            aria-expanded={logOpen}
            className="log-toggle-button"
            onClick={() => setLogOpen((current) => !current)}
            type="button"
          >
            {logOpen ? uiCopy.hideLog : uiCopy.log}
          </button>

          <div className={`log-drawer${logOpen ? " is-open" : ""}`}>
            <div className="log-table-scroll">
              <table className="log-table">
                <thead>
                  <tr>
                    <th>{uiCopy.time}</th>
                    <th>{uiCopy.patientRequest}</th>
                    <th>{uiCopy.englishTranslation}</th>
                    <th>{uiCopy.category}</th>
                    <th>{uiCopy.response}</th>
                    <th>{uiCopy.emergencyLevel}</th>
                    <th>{uiCopy.needToDo}</th>
                  </tr>
                </thead>
                <tbody>
                  {sessionLog.length === 0 ? (
                    <tr>
                      <td className="log-empty" colSpan={7}>
                        {uiCopy.noLogEntries}
                      </td>
                    </tr>
                  ) : (
                    sessionLog.map((entry) => (
                      <tr key={entry.id}>
                        <td>{entry.timestamp}</td>
                        <td>{entry.patientRequest}</td>
                        <td>{entry.englishTranslation}</td>
                        <td>{entry.category}</td>
                        <td>{entry.response}</td>
                        <td>
                          <span className={`log-level-pill ${entry.emergencyLevel}`}>
                            {entry.emergencyLevel}
                          </span>
                        </td>
                        <td>{entry.needToDo}</td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </section>
      </section>
    </main>
  );
}
