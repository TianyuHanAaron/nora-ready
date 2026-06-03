import { afterEach, describe, expect, it, vi } from "vitest";

import { POST } from "../app/api/requests/route";

const ORIGINAL_ENV = { ...process.env };

function configureLiveBedsideEnv() {
  process.env.NORA_BEDSIDE_DATA_MODE = "live";
  process.env.NORA_API_BASE_URL = "http://127.0.0.1:4400";
  process.env.NORA_MACHINE_SHARED_TOKEN = "machine-token";
  process.env.NORA_MACHINE_ID = "bedside-ui";
  process.env.NORA_DEVICE_ID = "bedside-401a";
  process.env.NORA_DEVICE_SERIAL_NUMBER = "NORA-DEMO-401-A";
  process.env.NORA_WARD_ID = "WARD-A";
  process.env.NORA_ROOM_ID = "401";
  process.env.NORA_BED_ID = "A";
  process.env.NORA_SCHEMA_VERSION = "0.1.0";
}

function buildRequest(body: Record<string, unknown>) {
  return new Request("http://localhost/api/requests", {
    method: "POST",
    headers: {
      "content-type": "application/json",
    },
    body: JSON.stringify(body),
  });
}

afterEach(() => {
  vi.restoreAllMocks();
  process.env = { ...ORIGINAL_ENV };
});

describe("bedside request route fast paths", () => {
  it("returns explicit emergency requests without waiting for upstream safety classification", async () => {
    configureLiveBedsideEnv();

    const fetchMock = vi.fn(
      () => new Promise<Response>(() => undefined),
    ) as unknown as typeof fetch;
    vi.stubGlobal("fetch", fetchMock);

    const response = await Promise.race([
      POST(
        buildRequest({
          rawText: "",
          locale: "en-AU",
          inputMode: "emergency_button",
          isEmergencyIntent: true,
        }),
      ),
      new Promise<never>((_, reject) => {
        setTimeout(
          () => reject(new Error("route waited for upstream emergency ingest")),
          50,
        );
      }),
    ]);

    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(response.status).toBe(200);
    await expect(response.json()).resolves.toMatchObject({
      source: "local_fallback",
      responseClass: "EMERGENCY_ESCALATED",
      deviceMode: "emergency_local_fallback",
      zone: "red",
      priority: "p1_critical",
    });
  });
});
