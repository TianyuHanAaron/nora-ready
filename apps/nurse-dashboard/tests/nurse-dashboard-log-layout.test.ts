import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

describe("NurseDashboardSurface task log layout", () => {
  it("renders a bedside-style log toggle and lifecycle table", () => {
    const source = readFileSync(
      resolve(import.meta.dirname, "../components/nurse-dashboard-demo.tsx"),
      "utf8",
    );

    expect(source).toContain("dashboard-log-toggle");
    expect(source).toContain("dashboard-log-drawer");
    expect(source).toContain("lifecycle-log-table");
    expect(source).toContain("Status");
    expect(source).toContain("Nurse ID");
    expect(source).not.toContain("finished-task-region");
  });
});
