"use client";

import { useEffect, useMemo, useState } from "react";

import type {
  DashboardBridgeItem,
  DashboardSurfaceData,
  DashboardTask,
  ZoneKey,
} from "../lib/dashboard-types";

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

export function NurseDashboardSurface({
  surface,
}: NurseDashboardSurfaceProps) {
  const [activeZone, setActiveZone] = useState<ZoneKey | "all">("all");
  const [selectedTaskId, setSelectedTaskId] = useState(surface.tasks[0]?.id ?? "");

  useEffect(() => {
    if (!surface.tasks.length) {
      setSelectedTaskId("");
      return;
    }

    if (!surface.tasks.some((task) => task.id === selectedTaskId)) {
      setSelectedTaskId(surface.tasks[0]?.id ?? "");
    }
  }, [selectedTaskId, surface.tasks]);

  const selectedTask =
    surface.tasks.find((task) => task.id === selectedTaskId) ?? surface.tasks[0] ?? null;

  const visibleTasks = useMemo(
    () =>
      surface.tasks.filter(
        (task) => activeZone === "all" || task.zone === activeZone,
      ),
    [activeZone, surface.tasks],
  );

  const groupedTasks = {
    green: visibleTasks.filter((task) => task.zone === "green"),
    amber: visibleTasks.filter((task) => task.zone === "amber"),
    red: visibleTasks.filter((task) => task.zone === "red"),
  };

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
                <h3>Structured nurse tasks with explicit zone separation</h3>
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
                          <div className="task-footer">
                            <span className={`pill ${task.zone}`}>{task.zone}</span>
                            <span className="pill neutral">{humanizeStatus(task.status)}</span>
                            <span className="pill neutral">{task.location}</span>
                            <span className="pill neutral">AI-assisted</span>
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
                        {humanizeStatus(selectedTask.status)} · {selectedTask.priority}
                      </div>
                    </div>
                    <div className="detail-item">
                      <span className="detail-label">Original wording preserved</span>
                      <div className="detail-value">{selectedTask.originalText}</div>
                    </div>
                    <div className="detail-item">
                      <span className="detail-label">AI-assisted summary</span>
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
                </>
              ) : (
                <p className="panel-copy">
                  No task is selected yet. When the queue is empty, the empty operational state is
                  shown instead of backfilling fake alerts.
                </p>
              )}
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
                  <p>The queue stays task-shaped, auditable, and operational rather than conversational.</p>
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
