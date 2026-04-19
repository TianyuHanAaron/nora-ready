import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

describe("Bedside light theme", () => {
  it("renders the request button text in white", () => {
    const source = readFileSync(resolve(import.meta.dirname, "../app/globals.css"), "utf8");

    expect(source).toContain("--request-ink: #ffffff;");
  });
});
