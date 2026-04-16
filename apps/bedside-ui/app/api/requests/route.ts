import { randomUUID } from "node:crypto";
import { NextResponse } from "next/server";

import {
  buildFallbackSubmission,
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
  patientResponseClass?: string;
  patientMessage?: string;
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
    locale,
    inputMode,
    isEmergencyIntent,
    ...(metadata ? { metadata } : {}),
  };
}

function isApprovedResponseClass(
  value: string | undefined,
): value is ApprovedResponseClass {
  return (
    value === "ACKNOWLEDGE_REQUEST" ||
    value === "CONFIRM_TRANSLATION" ||
    value === "ASK_ONE_CLARIFIER" ||
    value === "NOTIFY_NURSE" ||
    value === "REDIRECT_MEDICAL_QUESTION" ||
    value === "EMERGENCY_ESCALATION" ||
    value === "DEGRADED_MODE" ||
    value === "NO_PATIENT_RESPONSE"
  );
}

function isZoneKey(value: string | undefined): value is ZoneKey {
  return value === "green" || value === "amber" || value === "red";
}

export async function POST(request: Request) {
  const input = parseSubmissionInput(await request.json().catch(() => null));
  const correlationId = randomUUID();

  if (!input) {
    return NextResponse.json(
      buildFallbackSubmission({
        correlationId,
        isEmergencyIntent: false,
        failureMode: "edge_ai_degraded",
        reason:
          "Bedside input was invalid. The interface is staying in degraded mode rather than pretending the request was processed.",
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
        }),
      );
    }

    const json = (await response.json()) as AcceptedApiJson;

    if (
      !isZoneKey(json.zone) ||
      !isApprovedResponseClass(json.patientResponseClass) ||
      typeof json.patientMessage !== "string" ||
      typeof json.priority !== "string"
    ) {
      return NextResponse.json(
        buildFallbackSubmission({
          correlationId,
          isEmergencyIntent: input.isEmergencyIntent,
          failureMode: "edge_ai_degraded",
          reason:
            "Upstream bedside ingress returned an unexpected shape, so the UI is falling back to an approved degraded response.",
        }),
      );
    }

    return NextResponse.json(
      normalizeLiveAcceptedResponse({
        zone: json.zone,
        priority: json.priority,
        patientResponseClass: json.patientResponseClass,
        patientMessage: json.patientMessage,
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
      }),
    );
  }
}
