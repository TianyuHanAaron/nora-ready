import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

describe("admin console browser boundaries", () => {
  it("does not pull workflow server runtime through API domain models", () => {
    const source = readFileSync(
      join(process.cwd(), "../../services/api/src/domain/models.ts"),
      "utf8",
    );

    expect(source).not.toMatch(
      /(?:^|\n)\s*(?:import|export)\s+(?!type\b)[^;\n]*from\s+["']@nora\/workflow["']/,
    );
  });
});
