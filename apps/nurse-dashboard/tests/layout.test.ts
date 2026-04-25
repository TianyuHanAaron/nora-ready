import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

describe("nurse dashboard root layout", () => {
  it("suppresses html hydration warnings caused by external attribute injection", () => {
    const layoutSource = readFileSync(new URL("../app/layout.tsx", import.meta.url), "utf8");

    expect(layoutSource).toContain("suppressHydrationWarning");
  });

  it("forces the live page and surface endpoint to stay dynamic", () => {
    const pageSource = readFileSync(new URL("../app/page.tsx", import.meta.url), "utf8");
    const surfaceRouteSource = readFileSync(
      new URL("../app/api/surface/route.ts", import.meta.url),
      "utf8",
    );

    expect(pageSource).toContain('export const dynamic = "force-dynamic"');
    expect(pageSource).toContain("export const revalidate = 0");
    expect(surfaceRouteSource).toContain('export const dynamic = "force-dynamic"');
    expect(surfaceRouteSource).toContain("export const revalidate = 0");
  });
});
