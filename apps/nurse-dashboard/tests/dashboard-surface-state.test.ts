import { describe, expect, it } from "vitest";

import type {
  DashboardEmergencyLock,
  DashboardTask,
  ZoneKey,
} from "../lib/dashboard-types";
import {
  getActiveEmergencyLock,
  getPendingEmergencyLocks,
  getVisibleTasks,
  reconcileExpandedTaskId,
} from "../lib/dashboard-surface-state";

function buildTask(overrides: Partial<DashboardTask> = {}): DashboardTask {
  return {
    id: overrides.id ?? "task-1",
    bedsideRequestId: overrides.bedsideRequestId ?? "request-1",
    correlationId: overrides.correlationId ?? "corr-1",
    title: overrides.title ?? "Blanket request",
    zone: overrides.zone ?? "green",
    priority: overrides.priority ?? "p3_routine",
    status: overrides.status ?? "new",
    requestState: overrides.requestState ?? "received",
    workflowStatus: overrides.workflowStatus ?? "New",
    assignedTo: overrides.assignedTo ?? "Unassigned",
    patientDisplay: overrides.patientDisplay ?? "Patient 401A",
    emergencyFlag: overrides.emergencyFlag ?? false,
    emergencyFlagReason: overrides.emergencyFlagReason ?? null,
    flagSource: overrides.flagSource ?? "none",
    location: overrides.location ?? "Ward A · 401A",
    deviceLabel: overrides.deviceLabel ?? "NORA-DEMO-401-A · online",
    deviceStatus: overrides.deviceStatus ?? "online",
    originalText: overrides.originalText ?? "Can I have another blanket?",
    englishTranslation: overrides.englishTranslation ?? null,
    sourceLanguage: overrides.sourceLanguage ?? "en",
    translationStatus: overrides.translationStatus ?? "not_applicable",
    requestCategory: overrides.requestCategory ?? "comfort",
    structuredSummary: overrides.structuredSummary ?? "Patient requests another blanket.",
    structuredSignals: overrides.structuredSignals ?? ["comfort"],
    aiSummaryLabel: overrides.aiSummaryLabel ?? "AI-assisted structured summary",
    aiSummary: overrides.aiSummary ?? "Routine comfort request for a blanket.",
    safetyReason:
      overrides.safetyReason ?? "Routine operational request remains in green workflow.",
    nextAction: overrides.nextAction ?? "Bring blanket",
    compactNote: overrides.compactNote ?? "Routine comfort request for a blanket.",
    actionHint: overrides.actionHint ?? "Bring blanket",
    isEmergencyLockSource: overrides.isEmergencyLockSource ?? false,
    timestampLabel: overrides.timestampLabel ?? "Created",
    timestampValue: overrides.timestampValue ?? "Apr 20, 2026, 1:00 am",
    receivedAt: overrides.receivedAt ?? "2026-04-20T01:00:00.000Z",
    auditItems: overrides.auditItems ?? [],
    announcementItems: overrides.announcementItems ?? [],
    bridgeItems: overrides.bridgeItems ?? [],
    availableActions: overrides.availableActions ?? [],
  };
}

function buildEmergencyLock(
  id: string,
  taskId: string,
  detail: string,
  zone: ZoneKey = "red",
): DashboardEmergencyLock {
  return {
    id,
    taskId,
    title: "Emergency Event",
    detail,
    zone,
    occurredAt: "2026-04-20T01:00:00.000Z",
  };
}

describe("dashboard surface state helpers", () => {
  it("filters visible tasks by active zone", () => {
    const tasks = [
      buildTask({ id: "green-task", zone: "green" }),
      buildTask({
        id: "completed-task",
        zone: "green",
        requestState: "completed",
        status: "completed",
      }),
      buildTask({
        id: "amber-task",
        zone: "amber",
        title: "Dizziness review",
      }),
      buildTask({
        id: "red-task",
        zone: "red",
        title: "Emergency escalation",
      }),
    ];

    expect(getVisibleTasks(tasks, "all")).toHaveLength(3);
    expect(getVisibleTasks(tasks, "all").map((task) => task.id)).not.toContain(
      "completed-task",
    );
    expect(getVisibleTasks(tasks, "amber").map((task) => task.id)).toEqual([
      "amber-task",
    ]);
  });

  it("returns pending emergency locks in order and selects the first active one", () => {
    const locks = [
      buildEmergencyLock("lock-1", "task-1", "Help, I cannot breathe."),
      buildEmergencyLock("lock-2", "task-2", "Blocked diagnosis question escalated."),
    ];

    const pending = getPendingEmergencyLocks(locks, ["lock-1"]);

    expect(pending.map((lock) => lock.id)).toEqual(["lock-2"]);
    expect(getActiveEmergencyLock(locks, ["lock-1"])).toMatchObject({
      id: "lock-2",
      detail: "Blocked diagnosis question escalated.",
    });
  });

  it("clears an expanded row when the task disappears from refreshed data", () => {
    const tasks = [buildTask({ id: "task-1" }), buildTask({ id: "task-2" })];

    expect(reconcileExpandedTaskId("task-2", tasks)).toBe("task-2");
    expect(reconcileExpandedTaskId("task-3", tasks)).toBeNull();
  });
});
