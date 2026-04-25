import { randomUUID } from "node:crypto";
import { NextResponse } from "next/server";

import { isResponseClass, isTemplateKey } from "@nora/message-catalog";
import {
  REQUEST_CATEGORIES,
  TASK_PRIORITIES,
} from "../../../../../services/workflow/src/types";
import {
  buildFallbackSubmission,
  buildUnrecognizedSubmission,
  buildLiveApiRequest,
  normalizeLiveAcceptedResponse,
} from "../../../lib/bedside-machine";
import { resolveBedsideRuntimeConfig } from "../../../lib/bedside-data";
import {
  fetchWithTimeout,
  resolveLiveApiRequestTimeoutMs,
} from "../../../lib/request-timeout";
import { resolveSubmissionTranslation } from "../../../lib/translation-preview";
import type {
  ApprovedResponseClass,
  BedsideRequestCategory,
  BedsideSubmissionInput,
  ZoneKey,
} from "../../../lib/bedside-types";
import type { TaskPriority } from "../../../../../services/workflow/src/types";

type AcceptedApiJson = {
  bedsideRequestId?: string;
  nurseTaskId?: string;
  zone?: string;
  requestCategory?: string;
  priority?: string;
  responseClass?: string;
  templateKey?: string;
  displayText?: string;
  speechText?: string | null;
};

const allowedInputModes = new Set([
  "touch",
  "text",
  "voice",
  "hardware_button",
  "emergency_button",
]);
const bedsideRequestCategories = new Set<BedsideRequestCategory>(REQUEST_CATEGORIES);
const taskPriorities = new Set<TaskPriority>(TASK_PRIORITIES);

function parseSubmissionInput(body: unknown): BedsideSubmissionInput | null {
  if (!body || typeof body !== "object") {
    return null;
  }

  const input = body as Record<string, unknown>;
  const rawText =
    typeof input.rawText === "string" ? input.rawText.trim().slice(0, 4000) : "";
  const locale =
    typeof input.locale === "string" && input.locale.trim().length > 0
      ? input.locale.trim()
      : "en-AU";
  const translatedEnglishText =
    typeof input.translatedEnglishText === "string" &&
    input.translatedEnglishText.trim().length > 0
      ? input.translatedEnglishText.trim().slice(0, 4000)
      : undefined;
  const sourceLanguage =
    typeof input.sourceLanguage === "string" && input.sourceLanguage.trim().length > 0
      ? input.sourceLanguage.trim()
      : undefined;
  const translationStatus =
    input.translationStatus === "ready" ||
    input.translationStatus === "pending" ||
    input.translationStatus === "unavailable"
      ? input.translationStatus
      : undefined;
  const inputMode =
    typeof input.inputMode === "string" && allowedInputModes.has(input.inputMode)
      ? (input.inputMode as BedsideSubmissionInput["inputMode"])
      : "text";
  const isEmergencyIntent = Boolean(input.isEmergencyIntent);
  const metadata =
    input.metadata && typeof input.metadata === "object"
      ? (input.metadata as Record<string, unknown>)
      : undefined;

  if (!rawText && inputMode !== "emergency_button") {
    return null;
  }

  return {
    rawText,
    ...(translatedEnglishText ? { translatedEnglishText } : {}),
    ...(sourceLanguage ? { sourceLanguage } : {}),
    ...(translationStatus ? { translationStatus } : {}),
    locale,
    inputMode,
    isEmergencyIntent,
    ...(metadata ? { metadata } : {}),
  };
}

function isApprovedResponseClass(
  value: string | undefined,
): value is ApprovedResponseClass {
  return typeof value === "string" && isResponseClass(value);
}

function isZoneKey(value: string | undefined): value is ZoneKey {
  return value === "green" || value === "amber" || value === "red";
}

function coerceRequestCategory(
  value: string | undefined,
): BedsideRequestCategory {
  return bedsideRequestCategories.has(value as BedsideRequestCategory)
    ? (value as BedsideRequestCategory)
    : "unknown";
}

function coerceTaskPriority(value: string | undefined): TaskPriority {
  return taskPriorities.has(value as TaskPriority)
    ? (value as TaskPriority)
    : "p2_urgent";
}

function translationResponseFields(input: BedsideSubmissionInput) {
  return {
    ...(input.translatedEnglishText
      ? {
          translatedEnglishText: input.translatedEnglishText,
        }
      : {}),
    ...(input.sourceLanguage
      ? {
          sourceLanguage: input.sourceLanguage,
        }
      : {}),
    ...(input.translationStatus
      ? {
          translationStatus: input.translationStatus,
        }
      : {}),
    ...(input.translationSource
      ? {
          translationSource: input.translationSource,
        }
      : {}),
  };
}

async function buildSubmissionInputWithResolvedTranslation(
  input: BedsideSubmissionInput,
  options: {
    signal?: AbortSignal;
  } = {},
): Promise<BedsideSubmissionInput> {
  if (
    input.isEmergencyIntent ||
    input.inputMode === "emergency_button" ||
    input.inputMode === "hardware_button"
  ) {
    return input;
  }

  const resolvedTranslation = await resolveSubmissionTranslation({
    rawText: input.rawText,
    ...(input.sourceLanguage ? { sourceLanguage: input.sourceLanguage } : {}),
    ...(input.translatedEnglishText
      ? { translatedEnglishText: input.translatedEnglishText }
      : {}),
    ...(input.translationStatus ? { translationStatus: input.translationStatus } : {}),
  }, {
    ...(options.signal
      ? {
          signal: options.signal,
        }
      : {}),
  });

  return {
    rawText: input.rawText,
    ...(resolvedTranslation.translatedEnglishText.trim().length > 0
      ? {
          translatedEnglishText: resolvedTranslation.translatedEnglishText.trim(),
        }
      : {}),
    sourceLanguage: resolvedTranslation.sourceLanguage,
    translationStatus: resolvedTranslation.translationStatus,
    translationSource: resolvedTranslation.translationSource ?? "none",
    locale: input.locale,
    inputMode: input.inputMode,
    isEmergencyIntent: input.isEmergencyIntent,
    metadata: {
      ...(input.metadata ?? {}),
      translationSource: resolvedTranslation.translationSource ?? "none",
    },
  };
}

export async function POST(request: Request) {
  const input = parseSubmissionInput(await request.json().catch(() => null));
  const correlationId = randomUUID();

  if (!input) {
    return NextResponse.json(
      buildUnrecognizedSubmission({
        correlationId,
        reason:
          "Bedside input was not clear enough to process, so the terminal is asking for a repeat instead of pretending a request was sent.",
      }),
      { status: 400 },
    );
  }

  const config = resolveBedsideRuntimeConfig();

  if (
    !config.apiBaseUrl ||
    !config.machineSharedToken ||
    !config.machineId ||
    !config.assignment
  ) {
    return NextResponse.json(
      buildFallbackSubmission({
        correlationId,
        isEmergencyIntent: input.isEmergencyIntent,
        failureMode: input.isEmergencyIntent
          ? "emergency_local_fallback"
          : "edge_ai_degraded",
        reason:
          "Live bedside runtime configuration is incomplete, so NORA is failing toward explicit degraded behavior.",
        locale: input.locale,
      }),
    );
  }

  const enrichedInput = await buildSubmissionInputWithResolvedTranslation(input, {
    signal: request.signal,
  });
  const occurredAt = new Date().toISOString();
  const envelope = buildLiveApiRequest({
    apiMachineToken: config.machineSharedToken,
    apiMachineId: config.machineId,
    assignment: config.assignment,
    schemaVersion: config.schemaVersion,
    correlationId,
    occurredAt,
    input: enrichedInput,
  });

  try {
    const response = await fetchWithTimeout(`${config.apiBaseUrl}/device/events`, {
      method: "POST",
      headers: envelope.headers,
      cache: "no-store",
      body: JSON.stringify(envelope.body),
    }, {
      timeoutMs: resolveLiveApiRequestTimeoutMs(enrichedInput),
    });

    if (!response.ok) {
      return NextResponse.json(
        buildFallbackSubmission({
          correlationId,
          isEmergencyIntent: enrichedInput.isEmergencyIntent,
          failureMode:
            response.status >= 500 ? "edge_ai_degraded" : "bridge_degraded",
          reason: `Upstream bedside ingress returned HTTP ${response.status}.`,
          locale: enrichedInput.locale,
          ...translationResponseFields(enrichedInput),
        }),
      );
    }

    const json = (await response.json()) as AcceptedApiJson;

    if (
      !isZoneKey(json.zone) ||
      !isApprovedResponseClass(json.responseClass) ||
      typeof json.templateKey !== "string" ||
      !isTemplateKey(json.templateKey) ||
      typeof json.displayText !== "string" ||
      typeof json.priority !== "string"
    ) {
      return NextResponse.json(
        buildFallbackSubmission({
          correlationId,
          isEmergencyIntent: enrichedInput.isEmergencyIntent,
          failureMode: "edge_ai_degraded",
          reason:
            "Upstream bedside ingress returned an unexpected shape, so the UI is falling back to an approved degraded response.",
          locale: enrichedInput.locale,
        }),
      );
    }

    return NextResponse.json(
      normalizeLiveAcceptedResponse({
        zone: json.zone,
        requestCategory: coerceRequestCategory(json.requestCategory),
        priority: coerceTaskPriority(json.priority),
        responseClass: json.responseClass,
        templateKey: json.templateKey,
        displayText: json.displayText,
        ...(typeof json.speechText === "string"
          ? { speechText: json.speechText }
          : {}),
        correlationId,
        ...translationResponseFields(enrichedInput),
        ...(json.bedsideRequestId
          ? {
              bedsideRequestId: json.bedsideRequestId,
            }
          : {}),
        ...(json.nurseTaskId
          ? {
              nurseTaskId: json.nurseTaskId,
            }
          : {}),
      }),
    );
  } catch (error) {
    return NextResponse.json(
      buildFallbackSubmission({
        correlationId,
        isEmergencyIntent: enrichedInput.isEmergencyIntent,
        failureMode: enrichedInput.isEmergencyIntent
          ? "emergency_local_fallback"
          : "offline_buffering",
        reason: `Live bedside submission failed (${error instanceof Error ? error.message : "unknown failure"}).`,
        locale: enrichedInput.locale,
        ...translationResponseFields(enrichedInput),
      }),
    );
  }
}
