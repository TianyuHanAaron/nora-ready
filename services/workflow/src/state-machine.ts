import { randomUUID } from "node:crypto";

import {
  resolveMessageTemplate,
  type ResponseClass,
  type TemplateKey,
} from "@nora/message-catalog";

import type {
  BrokerDecision,
  PatientResponseDraft,
  SafetyAssessment,
  SafetyEscalationAction,
  WorkflowAssessment,
  WorkflowAuditAction,
  WorkflowBridgeIntent,
  WorkflowLifecycleEvent,
  WorkflowRequestLifecycle,
  WorkflowRequestState,
  WorkflowStateTransition,
  WorkflowTransitionSource,
} from "./types.js";

function mapStateToResponseClass(
  state: WorkflowRequestState,
  escalationAction: SafetyEscalationAction,
): ResponseClass {
  switch (state) {
    case "received":
      return "REQUEST_RECEIVED";
    case "nurse_notified":
      return "NURSE_NOTIFIED";
    case "confirmed":
      return "REQUEST_CONFIRMED";
    case "in_progress":
      return "REQUEST_IN_PROGRESS";
    case "staff_on_the_way":
      return "STAFF_ON_THE_WAY";
    case "completed":
      return "REQUEST_COMPLETED";
    case "degraded":
      return "DEGRADED_MODE";
    case "escalated":
      return escalationAction === "escalate_emergency"
        ? "EMERGENCY_ESCALATED"
        : "REDIRECT_TO_STAFF";
  }
}

function mapStateToBridgeIntent(
  state: WorkflowRequestState,
  escalationAction: SafetyEscalationAction,
): WorkflowBridgeIntent {
  switch (state) {
    case "received":
    case "nurse_notified":
      return "notify_nurse_queue";
    case "confirmed":
      return "dispatch_staff";
    case "in_progress":
      return "track_in_progress";
    case "staff_on_the_way":
      return "announce_staff_on_the_way";
    case "completed":
      return "close_request";
    case "degraded":
      return "degraded_manual_followup";
    case "escalated":
      return escalationAction === "escalate_emergency"
        ? "emergency_escalation"
        : "manual_clinical_review";
  }
}

function mapStateToAuditAction(
  state: WorkflowRequestState,
): WorkflowAuditAction {
  switch (state) {
    case "received":
      return "request_received";
    case "nurse_notified":
      return "nurse_notified";
    case "confirmed":
      return "request_confirmed";
    case "in_progress":
      return "request_in_progress";
    case "staff_on_the_way":
      return "staff_on_the_way";
    case "completed":
      return "request_completed";
    case "escalated":
      return "request_escalated";
    case "degraded":
      return "request_degraded";
  }
}

function mapInitialState(
  safetyAssessment: SafetyAssessment,
): {
  state: WorkflowRequestState;
  triggeredBy: WorkflowTransitionSource;
  reason: string;
} {
  if (safetyAssessment.safetyDisposition.degradedMode) {
    return {
      state: "degraded",
      triggeredBy: "degraded_fallback",
      reason:
        "Safety service reported degraded mode, so the request stays staff-visible with degraded bedside messaging.",
    };
  }

  if (
    safetyAssessment.safetyDisposition.escalationAction ===
      "escalate_emergency" ||
    safetyAssessment.safetyDisposition.escalationAction === "redirect_to_staff"
  ) {
    return {
      state: "escalated",
      triggeredBy: "safety_harness_decision",
      reason:
        "Safety-harness decision requires escalation rather than a routine bedside workflow state.",
    };
  }

  if (safetyAssessment.zoneDecision.zone === "amber") {
    return {
      state: "nurse_notified",
      triggeredBy: "safety_harness_decision",
      reason:
        "Amber-zone content must remain nurse-visible, so workflow begins at nurse_notified.",
    };
  }

  return {
    state: "received",
    triggeredBy: "bedside_input",
    reason:
      "Green operational request is accepted into workflow as received before later staff confirmation.",
  };
}

function buildTransition(options: {
  fromState: WorkflowRequestState | null;
  toState: WorkflowRequestState;
  triggeredBy: WorkflowTransitionSource;
  occurredAt: string;
  reason: string;
  responseClass: ResponseClass;
  templateKey: TemplateKey;
}): WorkflowStateTransition {
  return {
    transitionId: randomUUID(),
    fromState: options.fromState,
    toState: options.toState,
    triggeredBy: options.triggeredBy,
    occurredAt: options.occurredAt,
    reason: options.reason,
    responseClass: options.responseClass,
    templateKey: options.templateKey,
    auditAction: mapStateToAuditAction(options.toState),
  };
}

function buildLifecycleSnapshot(options: {
  state: WorkflowRequestState;
  correlationId: string;
  locale: string;
  escalationAction: SafetyEscalationAction;
  brokerDecision: BrokerDecision;
  transition: WorkflowStateTransition;
  previousTransitions?: WorkflowStateTransition[];
}): {
  lifecycle: WorkflowRequestLifecycle;
  patientResponse: PatientResponseDraft;
} {
  const responseClass = mapStateToResponseClass(
    options.state,
    options.escalationAction,
  );
  const message = resolveMessageTemplate({
    responseClass,
    templateKey: options.transition.templateKey,
    locale: options.locale,
  });

  const patientResponse: PatientResponseDraft = {
    responseDecisionId: randomUUID(),
    correlationId: options.correlationId,
    responseClass,
    templateKey: message.templateKey,
    displayText: message.displayText,
    ...(message.speechText ? { speechText: message.speechText } : {}),
    brokerDecision: options.brokerDecision,
    nurseNotificationCreated: true,
  };

  return {
    lifecycle: {
      currentState: options.state,
      responseClass,
      templateKey: message.templateKey,
      displayText: message.displayText,
      ...(message.speechText ? { speechText: message.speechText } : {}),
      bridgeIntent: mapStateToBridgeIntent(options.state, options.escalationAction),
      auditAction: mapStateToAuditAction(options.state),
      escalationAction: options.escalationAction,
      transitions: [...(options.previousTransitions ?? []), options.transition],
    },
    patientResponse,
  };
}

export function createWorkflowAssessmentFromSafety(
  safetyAssessment: SafetyAssessment,
  occurredAt: string,
): WorkflowAssessment {
  const initial = mapInitialState(safetyAssessment);
  const responseClass = mapStateToResponseClass(
    initial.state,
    safetyAssessment.safetyDisposition.escalationAction,
  );
  const template = resolveMessageTemplate({
    responseClass,
    locale: safetyAssessment.structuredRequest.language,
  });
  const transition = buildTransition({
    fromState: null,
    toState: initial.state,
    triggeredBy: initial.triggeredBy,
    occurredAt,
    reason: initial.reason,
    responseClass,
    templateKey: template.templateKey,
  });
  const snapshot = buildLifecycleSnapshot({
    state: initial.state,
    correlationId: safetyAssessment.structuredRequest.correlationId,
    locale: safetyAssessment.structuredRequest.language,
    escalationAction: safetyAssessment.safetyDisposition.escalationAction,
    brokerDecision: safetyAssessment.safetyDisposition.brokerDecision,
    transition,
  });

  return {
    ...safetyAssessment,
    requestLifecycle: snapshot.lifecycle,
    patientResponse: snapshot.patientResponse,
  };
}

const allowedTransitions: Record<
  WorkflowRequestState,
  Partial<Record<WorkflowLifecycleEvent["eventType"], WorkflowRequestState>>
> = {
  received: {
    nurse_confirmed: "confirmed",
    external_confirmation: "confirmed",
    work_started: "in_progress",
    staff_on_the_way: "staff_on_the_way",
    completed: "completed",
    manual_escalation: "escalated",
    enter_degraded: "degraded",
  },
  nurse_notified: {
    nurse_confirmed: "confirmed",
    external_confirmation: "confirmed",
    work_started: "in_progress",
    staff_on_the_way: "staff_on_the_way",
    completed: "completed",
    manual_escalation: "escalated",
    enter_degraded: "degraded",
  },
  confirmed: {
    work_started: "in_progress",
    staff_on_the_way: "staff_on_the_way",
    completed: "completed",
    manual_escalation: "escalated",
    enter_degraded: "degraded",
  },
  in_progress: {
    staff_on_the_way: "staff_on_the_way",
    completed: "completed",
    manual_escalation: "escalated",
    enter_degraded: "degraded",
  },
  staff_on_the_way: {
    completed: "completed",
    manual_escalation: "escalated",
    enter_degraded: "degraded",
  },
  completed: {},
  escalated: {
    nurse_confirmed: "confirmed",
    external_confirmation: "confirmed",
    staff_on_the_way: "staff_on_the_way",
    completed: "completed",
    enter_degraded: "degraded",
  },
  degraded: {
    nurse_confirmed: "confirmed",
    external_confirmation: "confirmed",
    manual_escalation: "escalated",
    completed: "completed",
  },
};

function mapEventToSource(
  event: WorkflowLifecycleEvent,
): WorkflowTransitionSource {
  switch (event.eventType) {
    case "nurse_confirmed":
    case "work_started":
    case "manual_escalation":
      return "nurse_operator_action";
    case "external_confirmation":
    case "staff_on_the_way":
    case "completed":
      return "bridge_event";
    case "enter_degraded":
      return "degraded_fallback";
  }
}

function defaultEventReason(event: WorkflowLifecycleEvent): string {
  switch (event.eventType) {
    case "nurse_confirmed":
      return "A nurse or operator confirmed the request.";
    case "external_confirmation":
      return "An external system confirmed the request.";
    case "work_started":
      return "Work on the request has started.";
    case "staff_on_the_way":
      return "Staff dispatch or bridge update indicates help is on the way.";
    case "completed":
      return "The request has been completed.";
    case "manual_escalation":
      return "The request was manually escalated for closer staff attention.";
    case "enter_degraded":
      return "Workflow entered degraded mode due to upstream or operational fallback.";
  }
}

export function applyWorkflowLifecycleEvent(
  assessment: WorkflowAssessment,
  event: WorkflowLifecycleEvent,
): WorkflowAssessment {
  const currentState = assessment.requestLifecycle.currentState;
  const nextState = allowedTransitions[currentState][event.eventType];

  if (!nextState) {
    throw new Error(
      `Invalid workflow transition from ${currentState} via ${event.eventType}.`,
    );
  }

  const escalationAction =
    event.eventType === "manual_escalation"
      ? event.requestedEscalationAction ??
        assessment.requestLifecycle.escalationAction
      : event.eventType === "enter_degraded"
        ? "degraded_notify_staff"
        : assessment.requestLifecycle.escalationAction;

  const responseClass = mapStateToResponseClass(nextState, escalationAction);
  const template = resolveMessageTemplate({
    responseClass,
    locale: assessment.structuredRequest.language,
  });
  const transition = buildTransition({
    fromState: currentState,
    toState: nextState,
    triggeredBy: mapEventToSource(event),
    occurredAt: event.occurredAt,
    reason: event.reason ?? defaultEventReason(event),
    responseClass,
    templateKey: template.templateKey,
  });
  const snapshot = buildLifecycleSnapshot({
    state: nextState,
    correlationId: assessment.structuredRequest.correlationId,
    locale: assessment.structuredRequest.language,
    escalationAction,
    brokerDecision: "approved",
    transition,
    previousTransitions: assessment.requestLifecycle.transitions,
  });

  return {
    ...assessment,
    safetyDisposition: {
      ...assessment.safetyDisposition,
      escalationAction,
      degradedMode: nextState === "degraded",
    },
    requestLifecycle: snapshot.lifecycle,
    patientResponse: snapshot.patientResponse,
  };
}
