import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

describe("NurseDashboardSurface redesign layout", () => {
  it("renders the single-rail queue and removes the old inspector layout", () => {
    const source = readFileSync(
      resolve(import.meta.dirname, "../components/nurse-dashboard-demo.tsx"),
      "utf8",
    );

    expect(source).toContain("single-rail-shell");
    expect(source).toContain("queue-rail");
    expect(source).toContain("queue-row");
    expect(source).toContain("emergency-lock-overlay");
    expect(source).toContain("dashboard-log-toggle");
    expect(source).toContain("dashboard-log-drawer");
    expect(source).toContain("lifecycle-log-table");
    expect(source).toContain("/api/surface");
    expect(source).toContain('void refreshSurface();');
    expect(source).toContain('"visibilitychange"');
    expect(source).toContain('"focus"');
    expect(source).not.toContain("task-focus-panel");
    expect(source).not.toContain("evidence-zone");
    expect(source).not.toContain("finished-task-region");
  });
});
