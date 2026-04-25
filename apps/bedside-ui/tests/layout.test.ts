import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

describe("bedside root layout", () => {
  it("suppresses html hydration warnings caused by external attribute injection", () => {
    const layoutSource = readFileSync(new URL("../app/layout.tsx", import.meta.url), "utf8");

    expect(layoutSource).toContain("suppressHydrationWarning");
  });
});
