import { describe, expect, it } from "vitest";

import {
  getDefaultTemplateKey,
  getMessageCatalogEntry,
  resolveMessageTemplate,
  supportedLocales,
  responseClasses,
  templateKeys,
} from "../src/index.js";

describe("message catalog", () => {
  it("provides a default template for every response class", () => {
    for (const responseClass of responseClasses) {
      const templateKey = getDefaultTemplateKey(responseClass);
      const entry = getMessageCatalogEntry({
        templateKey,
        locale: "en-AU",
      });

      expect(entry.responseClass).toBe(responseClass);
      expect(entry.displayText.length).toBeGreaterThan(0);
    }
  });

  it("falls back to en-AU when an unknown locale is requested", () => {
    const entry = getMessageCatalogEntry({
      templateKey: "request.received.default",
      locale: "es-ES",
    });

    expect(entry.locale).toBe("en-AU");
    expect(entry.displayText).toBe("Request received.");
  });

  it("falls back to the response-class default when a mismatched template is supplied", () => {
    const entry = resolveMessageTemplate({
      responseClass: "EMERGENCY_ESCALATED",
      templateKey: "request.received.default",
      locale: "en-AU",
    });

    expect(entry.templateKey).toBe("emergency.escalated.default");
    expect(entry.responseClass).toBe("EMERGENCY_ESCALATED");
  });

  it("keeps every template attached to a known response class", () => {
    for (const locale of supportedLocales) {
      for (const templateKey of templateKeys) {
        const entry = getMessageCatalogEntry({
          templateKey,
          locale,
        });

        expect(responseClasses).toContain(entry.responseClass);
      }
    }
  });
});
