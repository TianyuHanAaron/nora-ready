"use client";

import { useEffect, useMemo, useState } from "react";

import type {
  DashboardAnnouncementItem,
  DashboardBridgeItem,
  DashboardSurfaceData,
  DashboardTask,
  DashboardTaskAction,
  ZoneKey,
} from "../lib/dashboard-types";
import { applyTaskTransitionResult } from "../lib/task-state";

type NurseDashboardSurfaceProps = {
  surface: DashboardSurfaceData;
};

function toneClassName(
  tone: "neutral" | "warning" | "critical" | ZoneKey,
): string {
  if (tone === "warning") {
    return "amber";
  }

  if (tone === "critical") {
    return "red";
  }

  if (tone === "neutral") {
    return "neutral";
  }

  return tone;
}

function humanizeStatus(value: string): string {
  return value.replaceAll("_", " ");
}

function renderBridgeItems(items: DashboardBridgeItem[]) {
  return items.map((item) => (
    <div className="audit-item" key={item.id}>
      <h5>
        {item.title}{" "}
        <span className={`pill ${toneClassName(item.tone)}`}>{toneClassName(item.tone)}</span>
      </h5>
      <p>{item.detail}</p>
    </div>
  ));
}

function renderAnnouncementItems(items: DashboardAnnouncementItem[]) {
  return items.map((item) => (
    <div className="audit-item" key={item.id}>
      <h5>
        {item.title}{" "}
        <span className={`pill ${toneClassName(item.tone)}`}>{toneClassName(item.tone)}</span>
      </h5>
      <p>{item.detail}</p>
    </div>
  ));
}

export function NurseDashboardSurface({
  surface,
}: NurseDashboardSurfaceProps) {
  const [activeZone, setActiveZone] = useState<ZoneKey | "all">("all");
  const [tasks, setTasks] = useState(surface.tasks);
  const [selectedTaskId, setSelectedTaskId] = useState(surface.tasks[0]?.id ?? "");
  const [transitioningTo, setTransitioningTo] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  useEffect(() => {
    setTasks(surface.tasks);
  }, [surface.tasks]);

  useEffect(() => {
    if (!tasks.length) {
      setSelectedTaskId("");
      return;
    }

    if (!tasks.some((task) => task.id === selectedTaskId)) {
      setSelectedTaskId(tasks[0]?.id ?? "");
    }
  }, [selectedTaskId, tasks]);

  const selectedTask =
    tasks.find((task) => task.id === selectedTaskId) ?? tasks[0] ?? null;

  const visibleTasks = useMemo(
    () =>
      tasks.filter(
        (task) => activeZone === "all" || task.zone === activeZone,
      ),
    [activeZone, tasks],
  );

  const groupedTasks = {
    green: visibleTasks.filter((task) => task.zone === "green"),
    amber: visibleTasks.filter((task) => task.zone === "amber"),
    red: visibleTasks.filter((task) => task.zone === "red"),
  };

  async function runTaskAction(action: DashboardTaskAction) {
    if (!selectedTask) {
      return;
    }

    setTransitioningTo(action.id);
    setActionError(null);

    try {
      const response = await fetch("/api/task-status", {
        method: "POST",
        headers: {
          "content-type": "application/json",
        },
        body: JSON.stringify({
          nurseTaskId: selectedTask.id,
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

      setTasks((current) => applyTaskTransitionResult(current, payload.task!));
      setSelectedTaskId(payload.task.id);
    } catch (error) {
      setActionError(
        `Task transition failed (${error instanceof Error ? error.message : "unknown failure"}).`,
      );
    } finally {
      setTransitioningTo(null);
    }
  }

  return (
    <main className="dashboard-shell">
      <div className="dashboard-frame">
        <header className="dashboard-header">
          <section>
            <p className="eyebrow">NORA Nurse Workflow</p>
            <h1 className="dashboard-title">A dashboard that explains the call before the walk.</h1>
            <p className="dashboard-copy">
              NORA turns vague bedside requests into structured, safety-gated nurse work. This
              surface stays operational, makes red-path handling obvious, and labels every
              AI-assisted summary instead of pretending it is clinician judgment.
            </p>
            <div className="chip-row">
              {surface.metadata.map((chip) => (
                <span
                  className={`chip ${toneClassName(chip.tone ?? "neutral")}`}
                  key={`${chip.label}:${chip.value}`}
                >
                  {chip.label}: {chip.value}
                </span>
              ))}
            </div>
          </section>

          <section className="summary-grid">
            {surface.summaries.map((summary) => (
              <article className="summary-card" key={summary.label}>
                <p className="eyebrow">{summary.label}</p>
                <h2>{summary.value}</h2>
                <p>{summary.detail}</p>
              </article>
            ))}
          </section>
        </header>

        <section className={`source-banner ${toneClassName(surface.bannerTone)}`}>
          <div>
            <p className="eyebrow">{surface.sourceLabel}</p>
            <h3>{surface.sourceTitle}</h3>
          </div>
          <p>{surface.sourceDetail}</p>
        </section>

        <section className="dashboard-body">
          <section className="board">
            <div className="board-topbar">
              <div>
                <p className="eyebrow">Queue Board</p>
                <h3>Structured nurse tasks with explicit workflow state</h3>
              </div>
              <div className="filter-row">
                {(["all", "green", "amber", "red"] as const).map((filter) => (
                  <button
                    key={filter}
                    className={`filter-button${filter === activeZone ? " is-active" : ""}`}
                    onClick={() => setActiveZone(filter)}
                    type="button"
                  >
                    {filter === "all" ? "All zones" : `${filter} only`}
                  </button>
                ))}
              </div>
            </div>

            {surface.emptyState ? (
              <section className="panel empty-state">
                <h4>{surface.emptyState.title}</h4>
                <p>{surface.emptyState.detail}</p>
              </section>
            ) : (
              <div className="lane-grid">
                {(["green", "amber", "red"] as ZoneKey[]).map((zone) => (
                  <section className="lane" key={zone}>
                    <span className={`pill ${zone}`}>{zone}</span>
                    <h4>{zone.toUpperCase()} lane</h4>
                    <p className="lane-copy">
                      {zone === "green"
                        ? "Operational clarity without fake urgency."
                        : zone === "amber"
                          ? "Symptom or ambiguity visible before the walk."
                          : "Immediate escalation or blocked high-risk content."}
                    </p>
                    <div className="task-list">
                      {groupedTasks[zone].map((task) => (
                        <button
                          className={`task-card${
                            task.id === selectedTask?.id ? " is-active" : ""
                          }`}
                          key={task.id}
                          onClick={() => setSelectedTaskId(task.id)}
                          type="button"
                        >
                          <div className="task-top">
                            <div>
                              <p className="task-meta">
                                {task.timestampLabel}: {task.timestampValue}
                              </p>
                              <h5>{task.title}</h5>
                            </div>
                            <span className={`pill ${task.zone}`}>{task.priority}</span>
                          </div>
                          <p className="task-copy">{task.originalText}</p>
                          <p className="task-copy task-copy-secondary">
                            {task.structuredSummary}
                          </p>
                          <div className="task-footer">
                            <span className={`pill ${task.zone}`}>{task.zone}</span>
                            <span className="pill neutral">{humanizeStatus(task.requestState)}</span>
                            <span className="pill neutral">{humanizeStatus(task.status)}</span>
                            <span className="pill neutral">{task.location}</span>
                            <span className="pill neutral">{task.deviceStatus}</span>
                            <span className="pill neutral">{task.aiSummaryLabel}</span>
                          </div>
                        </button>
                      ))}
                    </div>
                  </section>
                ))}
              </div>
            )}
          </section>

          <aside className="inspector">
            <section className="panel">
              <p className="eyebrow">Selected task</p>
              {selectedTask ? (
                <>
                  <h3>{selectedTask.title}</h3>
                  <div className="detail-stack">
                    <div className="detail-item">
                      <span className="detail-label">Location</span>
                      <div className="detail-value">{selectedTask.location}</div>
                    </div>
                    <div className="detail-item">
                      <span className="detail-label">Workflow status</span>
                      <div className="detail-value">
                        {humanizeStatus(selectedTask.requestState)} ·{" "}
                        {humanizeStatus(selectedTask.status)} · {selectedTask.priority}
                      </div>
                    </div>
                    <div className="detail-item">
                      <span className="detail-label">Device and runtime status</span>
                      <div className="detail-value">
                        {selectedTask.deviceLabel}
                      </div>
                    </div>
                    <div className="detail-item">
                      <span className="detail-label">Original wording preserved</span>
                      <div className="detail-value">{selectedTask.originalText}</div>
                    </div>
                    <div className="detail-item">
                      <span className="detail-label">Structured request summary</span>
                      <div className="detail-value">{selectedTask.structuredSummary}</div>
                    </div>
                    <div className="detail-item">
                      <span className="detail-label">Signals extracted for workflow</span>
                      <div className="detail-value">
                        {selectedTask.structuredSignals.length > 0
                          ? selectedTask.structuredSignals.join(", ")
                          : "No extra signals captured."}
                      </div>
                    </div>
                    <div className="detail-item">
                      <span className="detail-label">{selectedTask.aiSummaryLabel}</span>
                      <div className="detail-value">{selectedTask.aiSummary}</div>
                    </div>
                    <div className="detail-item">
                      <span className="detail-label">Safety reason</span>
                      <div className="detail-value">{selectedTask.safetyReason}</div>
                    </div>
                    <div className="detail-item">
                      <span className="detail-label">Recommended nurse action</span>
                      <div className="detail-value">{selectedTask.nextAction}</div>
                    </div>
                  </div>
                  {selectedTask.availableActions.length > 0 ? (
                    <div className="action-row">
                      {selectedTask.availableActions.map((action) => (
                        <button
                          key={action.id}
                          className="workflow-action"
                          disabled={transitioningTo !== null}
                          onClick={() => void runTaskAction(action)}
                          type="button"
                        >
                          {transitioningTo === action.id ? "Updating..." : action.label}
                        </button>
                      ))}
                    </div>
                  ) : null}
                  {actionError ? <p className="panel-copy">{actionError}</p> : null}
                </>
              ) : (
                <p className="panel-copy">
                  No task is selected yet. When the queue is empty, the empty operational state is
                  shown instead of backfilling fake alerts.
                </p>
              )}
            </section>

            <section className="panel">
              <p className="eyebrow">Patient announcement history</p>
              <div className="audit-list">
                {selectedTask ? (
                  renderAnnouncementItems(selectedTask.announcementItems)
                ) : (
                  <p className="panel-copy">
                    Approved bedside announcement history appears here for the selected task.
                  </p>
                )}
              </div>
            </section>

            <section className="panel">
              <p className="eyebrow">Audit timeline</p>
              <div className="audit-list">
                {selectedTask ? (
                  selectedTask.auditItems.map((item) => (
                    <div className="audit-item" key={item.id}>
                      <h5>{item.title}</h5>
                      <p>{item.detail}</p>
                    </div>
                  ))
                ) : (
                  <p className="panel-copy">
                    Audit history will appear here once a structured task is selected.
                  </p>
                )}
              </div>
            </section>

            <section className="panel">
              <p className="eyebrow">Bridge delivery status</p>
              <div className="audit-list">
                {selectedTask ? (
                  renderBridgeItems(selectedTask.bridgeItems)
                ) : (
                  <p className="panel-copy">
                    Bridge telemetry will appear here once a structured task is selected.
                  </p>
                )}
              </div>
            </section>

            <section className="panel">
              <p className="eyebrow">Operational guardrails</p>
              <div className="evidence-stack">
                <div className="evidence-panel">
                  <h4>Human authority preserved</h4>
                  <p>NORA structures the request, but clinician judgment remains primary.</p>
                </div>
                <div className="evidence-panel">
                  <h4>No chat inbox behavior</h4>
                  <p>The queue stays request-state driven, auditable, and operational rather than thread-like or free-form.</p>
                </div>
                <div className="evidence-panel">
                  <h4>Red path stays obvious</h4>
                  <p>Emergency or blocked content remains visually separated and operationally urgent.</p>
                </div>
              </div>
            </section>
          </aside>
        </section>
      </div>
    </main>
  );
}
