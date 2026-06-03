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
    expect(source).toContain("Clinical detail mode");
    expect(source).toContain("Assigned To");
    expect(source).toContain("Flag");
    expect(source).toContain('value.startsWith("Beat ")');
    expect(source).toContain("emergency-lock-overlay");
    expect(source).toContain("dashboard-log-toggle");
    expect(source).toContain("dashboard-log-drawer");
    expect(source).toContain("lifecycle-log-table");
    expect(source).toContain("/api/surface");
    expect(source).not.toContain("task-focus-panel");
    expect(source).not.toContain("evidence-zone");
    expect(source).not.toContain("finished-task-region");
    expect(source).not.toContain("red only");
    expect(source).not.toContain("amber only");
    expect(source).not.toContain("green only");
  });
});
