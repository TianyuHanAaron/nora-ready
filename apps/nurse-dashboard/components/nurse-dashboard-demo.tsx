"use client";

import { useEffect, useMemo, useState } from "react";

import type {
  DashboardSurfaceData,
  DashboardTask,
  DashboardTaskAction,
} from "../lib/dashboard-types";
import {
  getActiveEmergencyLock,
  getPendingEmergencyLocks,
  getVisibleTasks,
  reconcileExpandedTaskId,
} from "../lib/dashboard-surface-state";
import { applyTaskTransitionResult } from "../lib/task-state";

type NurseDashboardSurfaceProps = {
  surface: DashboardSurfaceData;
};

function humanizeStatus(value: string): string {
  return value.replaceAll("_", " ");
}

function buildEmptyStateMessage(
  surface: DashboardSurfaceData,
  visibleTaskCount: number,
): { title: string; detail: string } | null {
  if (visibleTaskCount === 0) {
    return (
      surface.emptyState ?? {
        title: "No active nurse tasks are visible",
        detail:
          "The live operational rail is connected, but every visible task is already completed or outside the active queue.",
      }
    );
  }

  return null;
}

function formatReceivedTime(value: string): string {
  if (value.startsWith("Beat ")) {
    return value;
  }

  const date = new Date(value);

  if (Number.isNaN(date.valueOf())) {
    return value;
  }

  const exactTime = new Intl.DateTimeFormat("en-AU", {
    hour: "numeric",
    minute: "2-digit",
  }).format(date);
  const elapsedMinutes = Math.max(
    0,
    Math.floor((Date.now() - date.valueOf()) / 60_000),
  );
  const relative =
    elapsedMinutes < 1
      ? "just now"
      : elapsedMinutes === 1
        ? "1 min ago"
        : `${elapsedMinutes} min ago`;

  return `${exactTime} - ${relative}`;
}

export function NurseDashboardSurface({ surface }: NurseDashboardSurfaceProps) {
  const [surfaceState, setSurfaceState] = useState(surface);
  const [expandedTaskId, setExpandedTaskId] = useState<string | null>(null);
  const [detailMode, setDetailMode] = useState(false);
  const [transitioningTo, setTransitioningTo] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [acknowledgedLockIds, setAcknowledgedLockIds] = useState<string[]>([]);
  const [logOpen, setLogOpen] = useState(false);

  useEffect(() => {
    setSurfaceState(surface);
  }, [surface]);

  const visibleTasks = useMemo(
    () => getVisibleTasks(surfaceState.tasks),
    [surfaceState.tasks],
  );

  useEffect(() => {
    setExpandedTaskId((current) => reconcileExpandedTaskId(current, visibleTasks));
  }, [visibleTasks]);

  const activeEmergencyLock = useMemo(
    () => getActiveEmergencyLock(surfaceState.emergencyLocks, acknowledgedLockIds),
    [acknowledgedLockIds, surfaceState.emergencyLocks],
  );
  const pendingEmergencyLocks = useMemo(
    () => getPendingEmergencyLocks(surfaceState.emergencyLocks, acknowledgedLockIds),
    [acknowledgedLockIds, surfaceState.emergencyLocks],
  );

  const interfaceLocked = activeEmergencyLock !== null;

  useEffect(() => {
    if (surfaceState.mode !== "live") {
      return;
    }

    let cancelled = false;

    async function refreshSurface() {
      try {
        const response = await fetch("/api/surface", {
          cache: "no-store",
        });

        if (!response.ok) {
          throw new Error(`HTTP ${response.status}`);
        }

        const nextSurface = (await response.json()) as DashboardSurfaceData;

        if (cancelled) {
          return;
        }

        setSurfaceState({
          ...nextSurface,
          staleReason: null,
        });
      } catch (error) {
        if (cancelled) {
          return;
        }

        setSurfaceState((current) => ({
          ...current,
          staleReason: `Showing last live state because refresh failed (${error instanceof Error ? error.message : "unknown failure"}).`,
        }));
      }
    }

    const intervalId = window.setInterval(() => {
      void refreshSurface();
    }, 1500);

    return () => {
      cancelled = true;
      window.clearInterval(intervalId);
    };
  }, [surfaceState.mode]);

  async function runTaskAction(task: DashboardTask, action: DashboardTaskAction) {
    setTransitioningTo(action.id);
    setActionError(null);

    try {
      const response = await fetch("/api/task-status", {
        method: "POST",
        headers: {
          "content-type": "application/json",
        },
        body: JSON.stringify({
          nurseTaskId: task.id,
          targetRequestState: action.targetRequestState,
        }),
      });

      const payload = (await response.json()) as {
        task?: DashboardTask;
        error?: string;
        message?: string;
      };

      if (!response.ok || !payload.task) {
        setActionError(
          payload.message ??
            "Task transition failed. The dashboard is keeping the previous workflow state visible.",
        );
        return;
      }

      setSurfaceState((current) => ({
        ...current,
        tasks: applyTaskTransitionResult(current.tasks, payload.task!),
      }));
      setExpandedTaskId(payload.task.id);
    } catch (error) {
      setActionError(
        `Task transition failed (${error instanceof Error ? error.message : "unknown failure"}).`,
      );
    } finally {
      setTransitioningTo(null);
    }
  }

  function acceptEmergencyLock() {
    if (!activeEmergencyLock) {
      return;
    }

    setAcknowledgedLockIds((current) =>
      current.includes(activeEmergencyLock.id)
        ? current
        : [...current, activeEmergencyLock.id],
    );
  }

  const topChip =
    surfaceState.metadata.find((chip) => chip.label === "Ward") ??
    surfaceState.metadata[0] ??
    null;
  const emptyState = buildEmptyStateMessage(surfaceState, visibleTasks.length);

  return (
    <main className="single-rail-shell">
      <div className={`single-rail-frame${interfaceLocked ? " is-frozen" : ""}`}>
        <header className="single-rail-header">
          <div>
            <p className="eyebrow">NORA nurse</p>
            <h1>Queue board</h1>
          </div>

          {topChip ? (
            <span className="info-chip neutral">
              {topChip.label}: {topChip.value}
            </span>
          ) : null}
        </header>

        <section className="single-rail-toolbar">
          <div className="live-sync-copy">
            Live bedside requests appear in received order.
          </div>

          <div className="toolbar-actions">
            <button
              aria-pressed={detailMode}
              className={`dashboard-log-toggle${detailMode ? " is-active" : ""}`}
              disabled={interfaceLocked}
              onClick={() => setDetailMode((current) => !current)}
              type="button"
            >
              Clinical detail mode
            </button>

            {surfaceState.mode === "live" ? (
              <span className="info-chip neutral">Live refresh 1.5s</span>
            ) : null}
          </div>
        </section>

        {surfaceState.staleReason ? (
          <section className="surface-status" role="status">
            <span className="status-pill amber">stale</span>
            <p>{surfaceState.staleReason}</p>
          </section>
        ) : null}

        <section className="queue-rail">
          {emptyState ? (
            <section className="single-rail-empty">
              <h2>{emptyState.title}</h2>
              <p>{emptyState.detail}</p>
            </section>
          ) : (
            <div className="queue-table" role="table" aria-label="Bedside requests">
              <div className="queue-table-header" role="row">
                <span role="columnheader">Location</span>
                <span role="columnheader">Patient</span>
                <span role="columnheader">Request</span>
                <span role="columnheader">Received</span>
                <span role="columnheader">Status</span>
                <span role="columnheader">Assigned To</span>
                <span role="columnheader">Flag</span>
              </div>

              {visibleTasks.map((task) => {
                const expanded = task.id === expandedTaskId;

                return (
                  <article
                    className={`queue-row${task.emergencyFlag ? " is-flagged" : ""}${expanded ? " is-expanded" : ""}`}
                    key={task.id}
                    role="row"
                  >
                    <button
                      className="queue-row-trigger"
                      disabled={interfaceLocked}
                      onClick={() => {
                        setActionError(null);
                        setExpandedTaskId((current) =>
                          current === task.id ? null : task.id,
                        );
                      }}
                      type="button"
                    >
                      <span className="queue-location">{task.location}</span>
                      <span className="queue-patient">{task.patientDisplay}</span>

                      <span className="queue-request">
                        <span className="queue-row-text">{task.originalText}</span>
                        {task.englishTranslation ? (
                          <span className="queue-translation">
                            {task.englishTranslation}
                          </span>
                        ) : null}
                        {task.englishTranslation ? (
                          <span className="translation-badge">
                            Translated from {task.sourceLanguage}
                          </span>
                        ) : null}
                      </span>

                      <span className="queue-received">
                        {formatReceivedTime(task.receivedAt)}
                      </span>
                      <span className="queue-status">{task.workflowStatus}</span>
                      <span className="queue-assigned">{task.assignedTo}</span>
                      <span className="queue-flag">
                        {task.emergencyFlag ? (
                          <span className="status-pill red">Flagged</span>
                        ) : (
                          <span className="flag-empty" aria-label="Not flagged">
                            -
                          </span>
                        )}
                      </span>
                    </button>

                    {expanded ? (
                      <div className="queue-row-panel">
                        {task.availableActions.length > 0 ? (
                          <div className="workflow-action-row">
                            {task.availableActions.map((action) => (
                              <button
                                key={action.id}
                                className="workflow-action"
                                disabled={interfaceLocked || transitioningTo !== null}
                                onClick={() => void runTaskAction(task, action)}
                                type="button"
                              >
                                {transitioningTo === action.id
                                  ? "Updating..."
                                  : action.label}
                              </button>
                            ))}
                          </div>
                        ) : null}

                        {detailMode ? (
                          <div className="queue-row-panel-grid">
                            <section className="queue-panel-section">
                              <span className="metadata-label">Category</span>
                              <p>{task.requestCategory}</p>
                            </section>

                            <section className="queue-panel-section">
                              <span className="metadata-label">Internal urgency zone</span>
                              <p>{task.zone}</p>
                            </section>

                            <section className="queue-panel-section">
                              <span className="metadata-label">Recommended action</span>
                              <p>{task.nextAction}</p>
                            </section>

                            <section className="queue-panel-section">
                              <span className="metadata-label">
                                Safety / escalation reason
                              </span>
                              <p>
                                {task.emergencyFlagReason ??
                                  task.safetyReason ??
                                  "No safety reason recorded."}
                              </p>
                            </section>

                            <section className="queue-panel-section">
                              <span className="metadata-label">
                                Emergency decision source
                              </span>
                              <p>{task.flagSource}</p>
                            </section>

                            <section className="queue-panel-section">
                              <span className="metadata-label">Translation status</span>
                              <p>
                                {task.translationStatus} · {task.sourceLanguage}
                              </p>
                            </section>

                            <section className="queue-panel-section">
                              <span className="metadata-label">
                                Normalized English summary
                              </span>
                              <p>{task.structuredSummary}</p>
                            </section>

                            <section className="queue-panel-section">
                              <span className="metadata-label">
                                Extracted clinical signals
                              </span>
                              <p>
                                {task.structuredSignals.length > 0
                                  ? task.structuredSignals.join(", ")
                                  : "No extracted signals recorded."}
                              </p>
                            </section>

                            <section className="queue-panel-section">
                              <span className="metadata-label">Device/runtime</span>
                              <p>{task.deviceLabel}</p>
                            </section>

                            <section className="queue-panel-section">
                              <span className="metadata-label">Request ID</span>
                              <p>{task.bedsideRequestId}</p>
                            </section>

                            <section className="queue-panel-section">
                              <span className="metadata-label">Latest audit event</span>
                              <p>
                                {task.auditItems[0]?.detail ??
                                  "No audit history is visible for this task yet."}
                              </p>
                            </section>

                            <section className="queue-panel-section">
                              <span className="metadata-label">Broker / bridge action</span>
                              <p>
                                {task.bridgeItems[0]?.detail ??
                                  task.announcementItems[0]?.detail ??
                                  "No broker or bridge detail recorded."}
                              </p>
                            </section>
                          </div>
                        ) : null}

                        {actionError ? (
                          <p className="panel-copy action-error">{actionError}</p>
                        ) : null}
                      </div>
                    ) : null}
                  </article>
                );
              })}
            </div>
          )}
        </section>

        <div className="dashboard-log-controls">
          <button
            className="dashboard-log-toggle"
            disabled={interfaceLocked}
            onClick={() => setLogOpen((current) => !current)}
            type="button"
          >
            {logOpen ? "Close log" : "Log"}
          </button>
        </div>

        <section
          className={`dashboard-log-drawer${logOpen ? " is-open" : ""}`}
          aria-hidden={!logOpen}
        >
          <div className="dashboard-log-header">
            <div>
              <p className="eyebrow">Operational history</p>
              <h2>Task lifecycle log</h2>
            </div>
          </div>

          <div className="dashboard-log-table-wrap">
            <table className="lifecycle-log-table">
              <thead>
                <tr>
                  <th>Status</th>
                  <th>Time</th>
                  <th>Nurse ID</th>
                  <th>Nurse Name</th>
                  <th>Ward</th>
                  <th>Bed</th>
                  <th>Patient Request</th>
                </tr>
              </thead>
              <tbody>
                {surfaceState.lifecycleLogRows.map((row) => (
                  <tr key={row.id}>
                    <td>{humanizeStatus(row.status)}</td>
                    <td>{row.time}</td>
                    <td>{row.nurseId}</td>
                    <td>{row.nurseName}</td>
                    <td>{row.ward}</td>
                    <td>{row.bed}</td>
                    <td>{row.patientRequest}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      </div>

      {activeEmergencyLock ? (
        <div
          className="emergency-lock-overlay"
          role="alertdialog"
          aria-modal="true"
          aria-labelledby="emergency-lock-title"
        >
          <div className="emergency-lock-card">
            <p className="eyebrow emergency">Critical alert</p>
            <h2 id="emergency-lock-title">Emergency Event</h2>
            <p className="emergency-lock-detail">{activeEmergencyLock.detail}</p>
            <p className="emergency-lock-queue">
              Pending acknowledgments: {pendingEmergencyLocks.length}
            </p>
            <button
              className="emergency-lock-accept"
              onClick={acceptEmergencyLock}
              type="button"
            >
              Accept
            </button>
          </div>
        </div>
      ) : null}
    </main>
  );
}
