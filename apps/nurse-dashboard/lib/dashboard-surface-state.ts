import type {
  DashboardEmergencyLock,
  DashboardTask,
  ZoneKey,
} from "./dashboard-types";

export function getVisibleTasks(
  tasks: DashboardTask[],
  activeZone: ZoneKey | "all" = "all",
): DashboardTask[] {
  return tasks.filter(
    (task) =>
      task.requestState !== "completed" &&
      (activeZone === "all" || task.zone === activeZone),
  );
}

export function getPendingEmergencyLocks(
  locks: DashboardEmergencyLock[],
  acknowledgedLockIds: string[],
): DashboardEmergencyLock[] {
  return locks.filter((lock) => !acknowledgedLockIds.includes(lock.id));
}

export function getActiveEmergencyLock(
  locks: DashboardEmergencyLock[],
  acknowledgedLockIds: string[],
): DashboardEmergencyLock | null {
  return getPendingEmergencyLocks(locks, acknowledgedLockIds)[0] ?? null;
}

export function reconcileExpandedTaskId(
  expandedTaskId: string | null,
  tasks: DashboardTask[],
): string | null {
  if (!expandedTaskId) {
    return null;
  }

  return tasks.some((task) => task.id === expandedTaskId) ? expandedTaskId : null;
}
