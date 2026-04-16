"use client";

import { useMemo, useState } from "react";

import { approvedResponseClasses } from "../lib/bedside-machine";
import type {
  BedsideLiveModel,
  BedsideSubmissionInput,
  BedsideSubmissionResult,
  DeviceMode,
  InteractionState,
} from "../lib/bedside-types";

type BedsideExperienceProps = {
  model: BedsideLiveModel;
};

type QuickAction = {
  id: string;
  label: string;
  prompt: string;
  inputMode: "touch" | "hardware_button";
  helper: string;
};

const restrictedClaims = [
  "No diagnosis or prognosis",
  "No medication or dosing advice",
  "No nurse-call replacement claim",
  "Emergency path does not wait for AI",
];

const localeOptions = [
  { value: "en-AU", label: "English" },
  { value: "es", label: "Spanish" },
  { value: "zh", label: "Mandarin" },
  { value: "ar", label: "Arabic" },
];

const quickActions: QuickAction[] = [
  {
    id: "water",
    label: "Water",
    prompt: "I need water",
    inputMode: "touch",
    helper: "Low-risk comfort request with a short acknowledgement path.",
  },
  {
    id: "movement",
    label: "Help moving",
    prompt: "I need help moving",
    inputMode: "touch",
    helper: "Mobility or safety-sensitive request that stays nurse-visible.",
  },
  {
    id: "translation",
    label: "Interpreter",
    prompt: "I need help communicating with my nurse",
    inputMode: "hardware_button",
    helper: "Translation support remains structured and preserves original wording.",
  },
];

function toneForInteraction(state: InteractionState) {
  if (state === "emergency_escalated") {
    return "red";
  }

  if (state === "offline_buffered" || state === "degraded_mode") {
    return "amber";
  }

  if (state === "acknowledged" || state === "nurse_notified") {
    return "green";
  }

  return "neutral";
}

function toneForDeviceMode(mode: DeviceMode) {
  if (mode === "emergency_local_fallback") {
    return "red";
  }

  if (mode === "offline_buffering" || mode === "edge_ai_degraded" || mode === "bridge_degraded") {
    return "amber";
  }

  return "green";
}

function humanize(value: string) {
  return value.replaceAll("_", " ");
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

export function BedsideExperience({ model }: BedsideExperienceProps) {
  const [locale, setLocale] = useState(model.defaultLocale);
  const [draft, setDraft] = useState("");
  const [selectedActionId, setSelectedActionId] = useState<string | null>(null);
  const [interactionState, setInteractionState] = useState<InteractionState>("idle");
  const [deviceMode, setDeviceMode] = useState<DeviceMode>("online");
  const [lastRequest, setLastRequest] = useState("");
  const [result, setResult] = useState<BedsideSubmissionResult | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const selectedAction = useMemo(
    () => quickActions.find((action) => action.id === selectedActionId) ?? null,
    [selectedActionId],
  );

  function handleDraftChange(value: string) {
    setDraft(value);
    if (isSubmitting) {
      return;
    }

    setInteractionState(value.trim().length > 0 ? "capture_pending" : "idle");
    if (value.trim().length === 0) {
      setSelectedActionId(null);
    }
  }

  function applyQuickAction(action: QuickAction) {
    setSelectedActionId(action.id);
    setDraft(action.prompt);
    setInteractionState("capture_pending");
  }

  async function submitInput(input: BedsideSubmissionInput) {
    const requestText = defaultRequestText(input);

    setIsSubmitting(true);
    setLastRequest(requestText);
    setResult(null);

    if (input.isEmergencyIntent) {
      setInteractionState("emergency_escalated");
      setDeviceMode("emergency_local_fallback");
    } else {
      setInteractionState("submitting");
    }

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
      if (!input.isEmergencyIntent && normalized.source === "live_api") {
        setDraft("");
        setSelectedActionId(null);
      }
    } catch {
      setResult({
        source: "local_fallback",
        interactionState: input.isEmergencyIntent
          ? "emergency_escalated"
          : "offline_buffered",
        deviceMode: input.isEmergencyIntent
          ? "emergency_local_fallback"
          : "offline_buffering",
        patientResponseClass: input.isEmergencyIntent
          ? "EMERGENCY_ESCALATION"
          : "DEGRADED_MODE",
        patientMessage: input.isEmergencyIntent
          ? "Emergency help is being escalated now."
          : "Connection is limited. Your request is being buffered safely and emergency actions still work.",
        zone: input.isEmergencyIntent ? "red" : "amber",
        priority: input.isEmergencyIntent ? "p1_critical" : "p2_urgent",
        note: "The local bedside runtime fell back to explicit degraded behavior.",
        correlationId: "local-fallback",
      });
      setInteractionState(
        input.isEmergencyIntent ? "emergency_escalated" : "offline_buffered",
      );
      setDeviceMode(
        input.isEmergencyIntent
          ? "emergency_local_fallback"
          : "offline_buffering",
      );
    } finally {
      setIsSubmitting(false);
    }
  }

  async function submitCurrentDraft() {
    const rawText = draft.trim();
    if (!rawText) {
      return;
    }

    await submitInput({
      rawText,
      locale,
      inputMode: selectedAction?.inputMode ?? "text",
      isEmergencyIntent: false,
      ...(selectedAction
        ? {
            metadata: {
              quickActionId: selectedAction.id,
            },
          }
        : {}),
    });
  }

  async function triggerEmergency() {
    await submitInput({
      rawText: "Emergency button pressed",
      locale,
      inputMode: "emergency_button",
      isEmergencyIntent: true,
      metadata: {
        emergencySource: "bedside_touch_ui",
      },
    });
  }

  return (
    <main className="bedside-shell">
      <aside className="bedside-sidebar">
        <div className="bedside-brand">
          <p className="eyebrow">NORA Bedside Flow</p>
          <h1 className="bedside-title">A bedside surface with explicit safety states.</h1>
          <p className="bedside-copy">
            This is the production-shaped patient flow: structured requests, approved responses,
            explicit degraded states, and an emergency path that does not wait for AI completion.
          </p>
          <div className="badge-row">
            <span className="soft-badge">{model.sourceLabel}</span>
            <span className="soft-badge">Mode {model.runtimeMode}</span>
            <span className="soft-badge">{model.assignment.deviceId}</span>
          </div>
        </div>

        <div className="status-banner live-source">
          <div>
            <p className="eyebrow">Runtime Path</p>
            <h2>Live bedside submit</h2>
          </div>
          <p>{model.sourceDetail}</p>
        </div>

        <div className="detail-stack">
          <section className="card detail-card">
            <p className="eyebrow">Device Assignment</p>
            <div className="detail-stack">
              <div className="detail-item">
                <span className="detail-label">Bed mapping</span>
                <div className="detail-value">
                  {model.assignment.wardId} · {model.assignment.roomId} · {model.assignment.bedId}
                </div>
              </div>
              <div className="detail-item">
                <span className="detail-label">Serial number</span>
                <div className="detail-value">{model.assignment.deviceSerialNumber}</div>
              </div>
            </div>
          </section>

          <section className="card detail-card">
            <p className="eyebrow">Approved Response Classes</p>
            <div className="restriction-list">
              {approvedResponseClasses.map((item) => (
                <span key={item}>{item}</span>
              ))}
            </div>
          </section>

          <section className="card detail-card">
            <p className="eyebrow">Hard Restrictions</p>
            <div className="restriction-list">
              {restrictedClaims.map((claim) => (
                <span key={claim}>{claim}</span>
              ))}
            </div>
          </section>
        </div>
      </aside>

      <section className="bedside-main">
        <div className="device-frame">
          <div className="device-topbar">
            <span>
              {model.assignment.wardId} · {model.assignment.roomId} · {model.assignment.bedId}
            </span>
            <span>
              Device {humanize(deviceMode)} · Interaction {humanize(interactionState)}
            </span>
          </div>

          <div className="device-grid">
            <section className="patient-card card">
              <div className="headline-block">
                <div>
                  <p className="eyebrow">Patient Surface</p>
                  <h3>Request help safely and clearly</h3>
                  <p className="patient-prompt">
                    Use a quick action, type a request, or press emergency. NORA will only show
                    approved, safety-gated responses.
                  </p>
                </div>
                <div className="mode-row">
                  <span className={`zone-pill ${toneForInteraction(interactionState)}`}>
                    {humanize(interactionState)}
                  </span>
                  <span className={`zone-pill ${toneForDeviceMode(deviceMode)}`}>
                    {humanize(deviceMode)}
                  </span>
                </div>
              </div>

              <div className="quick-grid">
                {quickActions.map((action) => (
                  <button
                    key={action.id}
                    className={`quick-action${
                      selectedActionId === action.id ? " is-active" : ""
                    }`}
                    onClick={() => applyQuickAction(action)}
                    type="button"
                  >
                    <strong>{action.label}</strong>
                    <span>{action.helper}</span>
                  </button>
                ))}
              </div>

              <div className="form-grid">
                <label className="field-block">
                  <span className="field-label">Language</span>
                  <select
                    className="field-control"
                    onChange={(event) => setLocale(event.target.value)}
                    value={locale}
                  >
                    {localeOptions.map((option) => (
                      <option key={option.value} value={option.value}>
                        {option.label}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="field-block">
                  <span className="field-label">Request</span>
                  <textarea
                    className="field-control text-area"
                    onChange={(event) => handleDraftChange(event.target.value)}
                    placeholder="Describe what you need in simple words."
                    rows={5}
                    value={draft}
                  />
                </label>
              </div>

              <div className="action-grid">
                <button
                  className="action-button routine"
                  disabled={isSubmitting || draft.trim().length === 0}
                  onClick={() => void submitCurrentDraft()}
                  type="button"
                >
                  {isSubmitting && interactionState === "submitting"
                    ? "Submitting..."
                    : "Send request"}
                </button>
                <button
                  className="action-button emergency"
                  disabled={isSubmitting}
                  onClick={() => void triggerEmergency()}
                  type="button"
                >
                  Emergency
                </button>
              </div>

              <div className="message-stack">
                <div className="bubble patient">
                  <span className="bubble-label">Patient Request</span>
                  {lastRequest || "No request submitted yet."}
                </div>
                <div className="bubble nora">
                  <span className="bubble-label">Approved NORA Response</span>
                  {result?.patientMessage ??
                    "NORA will acknowledge, route, escalate, or enter degraded mode, but it will not diagnose or provide treatment advice."}
                </div>
              </div>
            </section>

            <aside className="detail-stack">
              <section className="card detail-card">
                <p className="eyebrow">State Machine</p>
                <h4>Explicit patient interaction states</h4>
                <div className="timeline-list">
                  {[
                    "idle",
                    "capture_pending",
                    "submitting",
                    "acknowledged",
                    "nurse_notified",
                    "emergency_escalated",
                    "offline_buffered",
                    "degraded_mode",
                  ].map((state) => (
                    <div className="timeline-item" key={state}>
                      <h5>{humanize(state)}</h5>
                    </div>
                  ))}
                </div>
              </section>

              <section className="card detail-card">
                <p className="eyebrow">Current Outcome</p>
                <div className="detail-stack">
                  <div className="detail-item">
                    <span className="detail-label">Response class</span>
                    <div className="detail-value">
                      {result?.patientResponseClass ?? "No response yet"}
                    </div>
                  </div>
                  <div className="detail-item">
                    <span className="detail-label">Zone and priority</span>
                    <div className="detail-value">
                      {result ? `${result.zone} · ${result.priority}` : "Pending"}
                    </div>
                  </div>
                  <div className="detail-item">
                    <span className="detail-label">Operator note</span>
                    <div className="detail-value">
                      {result?.note ??
                        "Original wording is preserved, and every patient response remains safety-gated."}
                    </div>
                  </div>
                </div>
              </section>

              <section className="card evidence-card">
                <p className="eyebrow">Safety Boundary</p>
                <h4>What NORA will and will not do</h4>
                <div className="timeline-list">
                  <div className="timeline-item">
                    <h5>Short, approved responses only</h5>
                  </div>
                  <div className="timeline-item">
                    <h5>Emergency path is immediate and independent of AI completion</h5>
                  </div>
                  <div className="timeline-item">
                    <h5>Degraded or offline states stay visible instead of hidden</h5>
                  </div>
                </div>
              </section>
            </aside>
          </div>
        </div>
      </section>
    </main>
  );
}
