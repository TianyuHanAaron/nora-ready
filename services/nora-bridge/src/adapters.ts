import { mkdir, writeFile } from "node:fs/promises";

import type {
  AdapterDeliveryOutcome,
  BridgeAdapter,
  BridgeAdapterContext,
  BridgeCommand,
} from "./types.js";

function deliveryBody(context: BridgeAdapterContext) {
  return {
    bridgeCommandId: context.command.bridgeCommandId,
    bedsideRequestId: context.command.bedsideRequestId,
    correlationId: context.command.correlationId,
    idempotencyKey: context.command.idempotencyKey,
    adapterType: context.command.adapterType,
    commandType: context.command.commandType,
    requestState: context.command.requestState,
    zone: context.command.zone,
    approvedAnnouncement: context.command.approvedAnnouncement,
    nurseTask: context.nurseTask,
    payload: context.command.payload,
  };
}

async function postJson(url: string, body: Record<string, unknown>): Promise<AdapterDeliveryOutcome> {
  try {
    const response = await fetch(url, {
      method: "POST",
      headers: {
        "content-type": "application/json",
      },
      body: JSON.stringify(body),
    });

    if (!response.ok) {
      const responseText = await response.text();
      return {
        ok: false,
        error: {
          code: `HTTP_${response.status}`,
          message: responseText || `HTTP ${response.status}`,
          retryable: response.status >= 500,
        },
      };
    }

    return {
      ok: true,
      metadata: {
        statusCode: response.status,
      },
    };
  } catch (error) {
    return {
      ok: false,
      error: {
        code: "NETWORK_ERROR",
        message: error instanceof Error ? error.message : "Unknown network failure",
        retryable: true,
      },
    };
  }
}

function extractTargetUrl(command: BridgeCommand): string | undefined {
  const target = command.payload.target;
  if (!target || typeof target !== "object") {
    return undefined;
  }

  const url = Reflect.get(target, "url");
  return typeof url === "string" ? url : undefined;
}

function missingTargetError(adapterType: BridgeAdapter["type"]): AdapterDeliveryOutcome {
  return {
    ok: false,
    error: {
      code: "MISSING_TARGET_URL",
      message: `${adapterType} adapter requires payload.target.url`,
      retryable: false,
    },
  };
}

export function createWebhookAdapter(): BridgeAdapter {
  return {
    type: "webhook",
    async deliver(context) {
      const url = extractTargetUrl(context.command);
      if (!url) {
        return missingTargetError("webhook");
      }

      return postJson(url, deliveryBody(context));
    },
  };
}

export function createDashboardAdapter(): BridgeAdapter {
  return {
    type: "dashboard",
    async deliver(context) {
      const url = extractTargetUrl(context.command);
      if (url) {
        return postJson(url, deliveryBody(context));
      }

      return {
        ok: true,
        metadata: {
          mode: "in_memory_dashboard_stub",
        },
      };
    },
  };
}

export function createMockNurseCallAdapter(): BridgeAdapter {
  return {
    type: "mock_nurse_call",
    async deliver(context) {
      const url = extractTargetUrl(context.command);
      if (!url) {
        return missingTargetError("mock_nurse_call");
      }

      return postJson(url, deliveryBody(context));
    },
  };
}

export function createHl7FhirPlaceholderAdapter(): BridgeAdapter {
  return {
    type: "hl7_fhir_placeholder",
    async deliver(context) {
      return {
        ok: true,
        metadata: {
          placeholder: true,
          note: "FHIR/HL7 adapter is a reviewed pilot boundary stub and does not deliver to EHR or live hospital systems.",
          commandType: context.command.commandType,
        },
      };
    },
  };
}

export function createManualExportAdapter(options: { directory: URL | string }): BridgeAdapter {
  return {
    type: "manual_export",
    async deliver(context) {
      const directory = options.directory;
      const folder = typeof directory === "string" ? directory : directory.pathname;
      await mkdir(folder, { recursive: true });
      const outputPath = `${folder.replace(/\/$/, "")}/${context.command.bridgeCommandId}.json`;
      await writeFile(outputPath, JSON.stringify(deliveryBody(context), null, 2));

      return {
        ok: true,
        metadata: {
          outputPath,
        },
      };
    },
  };
}
