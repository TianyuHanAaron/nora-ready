import { randomUUID } from "node:crypto";
import { NextResponse } from "next/server";

import { isResponseClass, isTemplateKey } from "@nora/message-catalog";
import {
  buildFallbackSubmission,
  buildUnrecognizedSubmission,
  buildLiveApiRequest,
  normalizeLiveAcceptedResponse,
} from "../../../lib/bedside-machine";
import { resolveBedsideRuntimeConfig } from "../../../lib/bedside-data";
import type {
  ApprovedResponseClass,
  BedsideSubmissionInput,
  ZoneKey,
} from "../../../lib/bedside-types";

type AcceptedApiJson = {
  bedsideRequestId?: string;
  nurseTaskId?: string;
  zone?: string;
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

function isExplicitEmergencyInput(input: BedsideSubmissionInput): boolean {
  return (
    input.isEmergencyIntent ||
    input.inputMode === "emergency_button" ||
    input.inputMode === "hardware_button"
  );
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

  const occurredAt = new Date().toISOString();
  const envelope = buildLiveApiRequest({
    apiMachineToken: config.machineSharedToken,
    apiMachineId: config.machineId,
    assignment: config.assignment,
    schemaVersion: config.schemaVersion,
    correlationId,
    occurredAt,
    input,
  });

  if (isExplicitEmergencyInput(input)) {
    void fetch(`${config.apiBaseUrl}/device/events`, {
      method: "POST",
      headers: envelope.headers,
      cache: "no-store",
      body: JSON.stringify(envelope.body),
    }).catch(() => undefined);

    return NextResponse.json(
      buildFallbackSubmission({
        correlationId,
        isEmergencyIntent: true,
        failureMode: "emergency_local_fallback",
        reason:
          "Explicit emergency input was acknowledged locally first while upstream nurse dispatch was started in the background.",
        locale: input.locale,
      }),
    );
  }

  try {
    const response = await fetch(`${config.apiBaseUrl}/device/events`, {
      method: "POST",
      headers: envelope.headers,
      cache: "no-store",
      body: JSON.stringify(envelope.body),
    });

    if (!response.ok) {
      return NextResponse.json(
        buildFallbackSubmission({
          correlationId,
          isEmergencyIntent: input.isEmergencyIntent,
          failureMode:
            response.status >= 500 ? "edge_ai_degraded" : "bridge_degraded",
          reason: `Upstream bedside ingress returned HTTP ${response.status}.`,
          locale: input.locale,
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
          isEmergencyIntent: input.isEmergencyIntent,
          failureMode: "edge_ai_degraded",
          reason:
            "Upstream bedside ingress returned an unexpected shape, so the UI is falling back to an approved degraded response.",
          locale: input.locale,
        }),
      );
    }

    return NextResponse.json(
      normalizeLiveAcceptedResponse({
        zone: json.zone,
        priority: json.priority,
        responseClass: json.responseClass,
        templateKey: json.templateKey,
        displayText: json.displayText,
        ...(typeof json.speechText === "string"
          ? { speechText: json.speechText }
          : {}),
        correlationId,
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
        isEmergencyIntent: input.isEmergencyIntent,
        failureMode: input.isEmergencyIntent
          ? "emergency_local_fallback"
          : "offline_buffering",
        reason: `Live bedside submission failed (${error instanceof Error ? error.message : "unknown failure"}).`,
        locale: input.locale,
      }),
    );
  }
}
