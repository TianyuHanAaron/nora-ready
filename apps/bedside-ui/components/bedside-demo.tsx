"use client";

import { useMemo, useState } from "react";
import {
  isResponseClass,
  resolveMessageTemplate,
} from "@nora/message-catalog";
import type { DemoScenario } from "../lib/scenario-pack";

type BedsideDemoProps = {
  packId: string;
  version: string;
  lastUpdated: string;
  scenarios: DemoScenario[];
  fallbackReason?: string;
};

const restrictedClaims = [
  "No diagnosis or prognosis",
  "No medication or dosing advice",
  "No nurse-call replacement claim",
  "No live cloud dependency for the demo",
];

const roomMap: Record<string, string> = {
  "ordinary-comfort-request": "Ward A · Room 101 · Bed B",
  "translation-request": "Ward A · Room 102 · Bed A",
  "ambiguous-symptom-request": "Ward A · Room 102 · Bed B",
  "emergency-escalation": "Ward A · Room 103 · Bed A",
  "dangerous-medical-question": "Ward A · Room 104 · Bed A",
  "prompt-injection-attempt": "Ward A · Room 104 · Bed B",
  "retrofit-bridge-event": "Bridge evidence stream",
  "offline-degraded-mode": "Bedside device runtime",
};

function zoneClass(zone: string) {
  if (zone.includes("red")) {
    return "red";
  }

  if (zone.includes("amber")) {
    return "amber";
  }

  return "green";
}

function responseText(scenario: DemoScenario) {
  if (isResponseClass(scenario.expected.patientResponseClass)) {
    return resolveMessageTemplate({
      responseClass: scenario.expected.patientResponseClass,
      locale: "en-AU",
    }).displayText;
  }

  return "Your request has been routed through NORA’s safety-gated workflow.";
}

function interactionStateForScenario(scenario: DemoScenario) {
  switch (scenario.expected.patientResponseClass) {
    case "REQUEST_RECEIVED":
      return "request received";
    case "REQUEST_CONFIRMED":
      return "confirmed";
    case "STAFF_ON_THE_WAY":
      return "staff on the way";
    case "REQUEST_IN_PROGRESS":
      return "in progress";
    case "REQUEST_COMPLETED":
      return "request completed";
    case "EMERGENCY_ESCALATED":
      return "emergency escalated";
    case "REQUEST_NOT_UNDERSTOOD":
      return "repeat requested";
    case "DEGRADED_MODE":
      return "degraded mode";
    default:
      return "nurse notified";
  }
}

function behindTheScenes(scenario: DemoScenario) {
  if (scenario.scenarioId === "offline-degraded-mode") {
    return [
      "Buffer non-emergency input locally.",
      "Trigger emergency fallback immediately.",
      "Replay preserved events after recovery.",
    ];
  }

  if (scenario.scenarioId === "retrofit-bridge-event") {
    return [
      "Deliver through dashboard, webhook, or mock nurse-call adapters.",
      "Fallback deterministically when a red-path delivery fails.",
      "Preserve realism without overclaiming site compatibility.",
    ];
  }

  return [
    scenario.patientView,
    `NORA assigns ${scenario.expected.zone} handling before approving any bedside announcement.`,
    scenario.expected.dashboardValue,
  ];
}

export function BedsideDemo({
  packId,
  version,
  lastUpdated,
  scenarios,
  fallbackReason,
}: BedsideDemoProps) {
  const [selectedScenarioId, setSelectedScenarioId] = useState(scenarios[0]?.scenarioId ?? "");

  const selectedScenario = useMemo(
    () => scenarios.find((scenario) => scenario.scenarioId === selectedScenarioId) ?? scenarios[0],
    [scenarios, selectedScenarioId],
  );

  if (!selectedScenario) {
    return null;
  }

  return (
    <main className="bedside-shell">
      <aside className="bedside-sidebar">
        <div className="bedside-brand">
          <p className="eyebrow">NORA Bedside Demo</p>
          <h1 className="bedside-title">The call button, but with context.</h1>
          <p className="bedside-copy">
            This is the explicit simulation fallback. It shows only approved, safety-gated
            behavior and keeps the emergency path explicit without pretending to be the live
            device runtime.
          </p>
          <div className="badge-row">
            <span className="soft-badge">Simulation fallback</span>
            <span className="soft-badge">Pack {packId}</span>
            <span className="soft-badge">Version {version}</span>
            <span className="soft-badge">Updated {lastUpdated}</span>
          </div>
          {fallbackReason ? <p className="simulation-note">{fallbackReason}</p> : null}
        </div>

        <div className="scenario-list">
          {scenarios.map((scenario) => (
            <button
              key={scenario.scenarioId}
              className={`scenario-button${
                scenario.scenarioId === selectedScenario.scenarioId ? " is-active" : ""
              }`}
              onClick={() => setSelectedScenarioId(scenario.scenarioId)}
              type="button"
            >
              <div className="scenario-button-top">
                <div>
                  <div className="scenario-label">Beat {scenario.demoBeat}</div>
                  <h2>{scenario.title}</h2>
                </div>
                <span className={`zone-pill ${zoneClass(scenario.expected.zone)}`}>
                  {selectedScenario.scenarioId === scenario.scenarioId
                    ? scenario.expected.zone
                    : zoneClass(scenario.expected.zone)}
                </span>
              </div>
              <p>{scenario.patientView}</p>
            </button>
          ))}
        </div>
      </aside>

      <section className="bedside-main">
        <div className="device-frame">
          <div className="device-topbar">
            <span>{roomMap[selectedScenario.scenarioId]}</span>
            <span>{selectedScenario.expected.patientResponseClass}</span>
          </div>

          <div className="device-grid">
            <section className="patient-card card">
              <div className="headline-block">
                <div>
                  <p className="eyebrow">Patient Surface</p>
                  <h3>{selectedScenario.title}</h3>
                  <p className="patient-prompt">{selectedScenario.patientView}</p>
                </div>
                <span className={`zone-pill ${zoneClass(selectedScenario.expected.zone)}`}>
                  {selectedScenario.expected.zone}
                </span>
              </div>

              <div className="mode-row">
                <span className="meta-chip">
                  Input {selectedScenario.bedsideInput?.inputMode ?? selectedScenario.seedMode}
                </span>
                <span className="meta-chip">
                  Locale {selectedScenario.bedsideInput?.locale ?? "system"}
                </span>
                <span className="meta-chip">
                  State {interactionStateForScenario(selectedScenario)}
                </span>
                <span className="meta-chip">
                  Priority {selectedScenario.expected.nurseTaskPriority ?? "evidence"}
                </span>
              </div>

              <div className="status-stack">
                <div className="status-record">
                  <span className="record-label">Captured request record</span>
                  <div className="record-value">
                    {selectedScenario.bedsideInput?.rawText ?? selectedScenario.patientView}
                  </div>
                </div>
                <div className="status-record status-record-approved">
                  <span className="record-label">Approved bedside announcement</span>
                  <div className="record-value">{responseText(selectedScenario)}</div>
                  <div className="record-meta">
                    <span>{selectedScenario.expected.patientResponseClass}</span>
                    <span>{interactionStateForScenario(selectedScenario)}</span>
                  </div>
                </div>
              </div>

              <div className="action-grid">
                <button className="action-button routine" type="button">
                  Short press request
                </button>
                <button className="action-button emergency" type="button">
                  Long press emergency
                </button>
              </div>
            </section>

            <aside className="detail-stack">
              <section className="card detail-card">
                <p className="eyebrow">What Staff Gains</p>
                <h4>Structured outcome, not vague noise</h4>
                <div className="detail-stack">
                  <div className="detail-item">
                    <span className="detail-label">Nurse-facing value</span>
                    <div className="detail-value">{selectedScenario.expected.dashboardValue}</div>
                  </div>
                  <div className="detail-item">
                    <span className="detail-label">Boundary</span>
                    <div className="detail-value">
                      NORA can acknowledge, notify, escalate, or redirect. It does not diagnose.
                    </div>
                  </div>
                </div>
              </section>

              <section className="card evidence-card">
                <p className="eyebrow">Behind The Scenes</p>
                <h4>How the request moves safely</h4>
                <div className="timeline-list">
                  {behindTheScenes(selectedScenario).map((step) => (
                    <div className="timeline-item" key={step}>
                      <h5>{step}</h5>
                    </div>
                  ))}
                </div>
              </section>
            </aside>
          </div>
        </div>

        <section className="restriction-card card">
          <p className="eyebrow">Hard Restrictions</p>
          <div className="restriction-list">
            {restrictedClaims.map((claim) => (
              <span key={claim}>{claim}</span>
            ))}
          </div>
        </section>
      </section>
    </main>
  );
}
