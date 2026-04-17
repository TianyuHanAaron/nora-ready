import type { DashboardTask } from "./dashboard-types";

export function applyTaskTransitionResult(
  tasks: DashboardTask[],
  updatedTask: DashboardTask,
): DashboardTask[] {
  return tasks.map((task) => (task.id === updatedTask.id ? updatedTask : task));
}
