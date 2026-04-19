import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

describe("BedsideExperience kiosk layout", () => {
  it("keeps the simplified kiosk shell and reads visible chrome from bedside ui copy", () => {
    const source = readFileSync(
      resolve(import.meta.dirname, "../components/bedside-experience.tsx"),
      "utf8",
    );

    expect(source).toContain("bedside-kiosk-shell");
    expect(source).toContain("request-launch-button");
    expect(source).toContain("emergency-launch-button");
    expect(source).toContain("getBedsideUiCopy");
    expect(source).toContain("log-toggle-button");
    expect(source).toContain("log-drawer");
    expect(source).toContain("uiCopy.request");
    expect(source).toContain("uiCopy.emergency");
    expect(source).toContain("uiCopy.subtitle");
    expect(source).toContain("uiCopy.englishPreview");
    expect(source).toContain("uiCopy.language");
    expect(source).toContain("uiCopy.darkMode");
    expect(source).not.toContain("Request help fast.");
    expect(source).not.toContain("Live bedside flow");
  });
});
