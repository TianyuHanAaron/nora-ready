import { describe, expect, it } from "vitest";

import { getBedsideUiCopy } from "../lib/bedside-ui-copy";

describe("getBedsideUiCopy", () => {
  it("keeps english as the default bedside chrome language", () => {
    const copy = getBedsideUiCopy("English");

    expect(copy.request).toBe("Request");
    expect(copy.emergency).toBe("Emergency");
    expect(copy.subtitle).toBe("Type request, then tap Request.");
  });

  it("localizes the primary bedside controls for mandarin chinese", () => {
    const copy = getBedsideUiCopy("Mandarin Chinese");

    expect(copy.request).toBe("请求");
    expect(copy.emergency).toBe("紧急事件");
    expect(copy.typeRequest).toBe("输入请求");
    expect(copy.speakRequest).toBe("语音请求");
  });

  it("supports mandarin as a custom language alias", () => {
    const copy = getBedsideUiCopy("Mandarin");

    expect(copy.request).toBe("请求");
    expect(copy.emergency).toBe("紧急事件");
  });

  it("falls back to english for unknown custom languages", () => {
    const copy = getBedsideUiCopy("Klingon");

    expect(copy.request).toBe("Request");
    expect(copy.emergency).toBe("Emergency");
  });
});
