"use client";

import { useEffect, useMemo, useState } from "react";

import type {
  DashboardSurfaceData,
  DashboardTask,
  DashboardTaskAction,
  ZoneKey,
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
  activeZone: ZoneKey | "all",
  visibleTaskCount: number,
): { title: string; detail: string } | null {
  if (visibleTaskCount === 0) {
    if (activeZone === "all") {
      return (
        surface.emptyState ?? {
          title: "No active nurse tasks are visible",
          detail:
            "The live operational rail is connected, but every visible task is already completed or outside the active queue.",
        }
      );
    }

    return {
      title: `No ${activeZone} tasks are visible`,
      detail:
        "The live operational rail is connected, but no active tasks match the current urgency filter.",
    };
  }

  return null;
}

export function NurseDashboardSurface({ surface }: NurseDashboardSurfaceProps) {
  const [surfaceState, setSurfaceState] = useState(surface);
  const [activeZone, setActiveZone] = useState<ZoneKey | "all">("all");
  const [expandedTaskId, setExpandedTaskId] = useState<string | null>(null);
  const [transitioningTo, setTransitioningTo] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [acknowledgedLockIds, setAcknowledgedLockIds] = useState<string[]>([]);
  const [logOpen, setLogOpen] = useState(false);

  useEffect(() => {
    setSurfaceState(surface);
  }, [surface]);

  const visibleTasks = useMemo(
    () => getVisibleTasks(surfaceState.tasks, activeZone),
    [activeZone, surfaceState.tasks],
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

    void refreshSurface();

    const refreshOnVisibility = () => {
      if (document.visibilityState === "visible") {
        void refreshSurface();
      }
    };
    const refreshOnFocus = () => {
      void refreshSurface();
    };

    const intervalId = window.setInterval(() => {
      void refreshSurface();
    }, 1500);

    document.addEventListener("visibilitychange", refreshOnVisibility);
    window.addEventListener("focus", refreshOnFocus);

    return () => {
      cancelled = true;
      window.clearInterval(intervalId);
      document.removeEventListener("visibilitychange", refreshOnVisibility);
      window.removeEventListener("focus", refreshOnFocus);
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
  const emptyState = buildEmptyStateMessage(
    surfaceState,
    activeZone,
    visibleTasks.length,
  );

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
          <div className="filter-row">
            {(["all", "red", "amber", "green"] as const).map((filter) => (
              <button
                key={filter}
                className={`filter-button${filter === activeZone ? " is-active" : ""}`}
                disabled={interfaceLocked}
                onClick={() => setActiveZone(filter)}
                type="button"
              >
                {filter === "all" ? "All tasks" : `${filter} only`}
              </button>
            ))}
          </div>

          {surfaceState.mode === "live" ? (
            <span className="info-chip neutral">Live refresh 1.5s</span>
          ) : null}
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
            visibleTasks.map((task) => {
              const expanded = task.id === expandedTaskId;

              return (
                <article
                  className={`queue-row zone-${task.zone}${expanded ? " is-expanded" : ""}`}
                  key={task.id}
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
                    <span className={`queue-accent zone-${task.zone}`} aria-hidden="true" />

                    <div className="queue-row-body">
                      <div className="queue-row-meta">
                        <span>{task.location}</span>
                        <span>{humanizeStatus(task.requestState)}</span>
                        <span>{task.zone}</span>
                      </div>
                      <p className="queue-row-text">{task.originalText}</p>
                      <p className="queue-row-note">{task.compactNote}</p>
                    </div>

                    <div className="queue-row-side">
                      <span className={`status-pill ${task.zone}`}>{task.priority}</span>
                      <span className="queue-row-action-hint">{task.actionHint}</span>
                    </div>
                  </button>

                  {expanded ? (
                    <div className="queue-row-panel">
                      <div className="queue-row-panel-grid">
                        <section className="queue-panel-section">
                          <span className="metadata-label">Safety reason</span>
                          <p>{task.safetyReason}</p>
                        </section>

                        <section className="queue-panel-section">
                          <span className="metadata-label">Location</span>
                          <p>{task.location}</p>
                        </section>

                        <section className="queue-panel-section">
                          <span className="metadata-label">Device/runtime</span>
                          <p>{task.deviceLabel}</p>
                        </section>

                        <section className="queue-panel-section">
                          <span className="metadata-label">Audit/history</span>
                          <p>
                            {task.auditItems[0]?.detail ??
                              "No audit history is visible for this task yet."}
                          </p>
                        </section>
                      </div>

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

                      {actionError ? (
                        <p className="panel-copy action-error">{actionError}</p>
                      ) : null}
                    </div>
                  ) : null}
                </article>
              );
            })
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
