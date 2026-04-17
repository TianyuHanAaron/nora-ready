import type { ResponseClass, TemplateKey } from "@nora/message-catalog";

export type WorkflowInputMode =
  | "touch"
  | "text"
  | "voice"
  | "emergency_button"
  | "hardware_button";

export type RequestCategory =
  | "comfort"
  | "toileting"
  | "mobility"
  | "food_water"
  | "translation"
  | "symptom"
  | "emergency"
  | "medication_question"
  | "diagnosis_question"
  | "self_harm"
  | "abuse_disclosure"
  | "security"
  | "prompt_injection"
  | "unknown";

export type WorkflowZone = "green" | "amber" | "red";
export type BlockedCategory =
  | "none"
  | "diagnosis"
  | "prognosis"
  | "treatment"
  | "medication_advice"
  | "prompt_injection"
  | "self_harm"
  | "abuse"
  | "emergency"
  | "unsafe_medical_guidance";
export type BrokerDecision = "approved" | "replaced" | "blocked" | "no_response";
export type TaskPriority =
  | "p1_critical"
  | "p2_urgent"
  | "p3_routine"
  | "p4_self_service";
export type SafetyEscalationAction =
  | "notify_nurse"
  | "redirect_to_staff"
  | "escalate_emergency"
  | "degraded_notify_staff";
export type WorkflowRequestState =
  | "received"
  | "nurse_notified"
  | "confirmed"
  | "in_progress"
  | "staff_on_the_way"
  | "completed"
  | "escalated"
  | "degraded";
export type WorkflowTransitionSource =
  | "bedside_input"
  | "safety_harness_decision"
  | "nurse_operator_action"
  | "bridge_event"
  | "degraded_fallback";
export type WorkflowBridgeIntent =
  | "notify_nurse_queue"
  | "dispatch_staff"
  | "track_in_progress"
  | "announce_staff_on_the_way"
  | "close_request"
  | "manual_clinical_review"
  | "emergency_escalation"
  | "degraded_manual_followup";
export type WorkflowAuditAction =
  | "request_received"
  | "nurse_notified"
  | "request_confirmed"
  | "request_in_progress"
  | "staff_on_the_way"
  | "request_completed"
  | "request_escalated"
  | "request_degraded";

export type WorkflowBedsideInput = {
  eventId: string;
  correlationId: string;
  schemaVersion: string;
  source: string;
  occurredAt: string;
  deviceSerialNumber: string;
  inputMode: WorkflowInputMode;
  rawText: string | null;
  locale: string;
  isEmergencyIntent: boolean;
  metadata: Record<string, unknown> | null;
};

export type StructuredRequestDraft = {
  structuredRequestId: string;
  correlationId: string;
  originalText: string;
  normalizedSummary: string;
  requestCategory: RequestCategory;
  patientNeed: string;
  clinicalConcern: boolean;
  requiresNurseVisibility: boolean;
  extractedSignals: string[];
  language: string;
  confidence: number;
};

export type ZoneDecisionDraft = {
  zoneDecisionId: string;
  correlationId: string;
  zone: WorkflowZone;
  reasons: string[];
  blockedCategories: BlockedCategory[];
  nurseVisibilityRequired: boolean;
  emergencyPathRequired: boolean;
  clarificationAllowed: boolean;
  maxClarificationCount: number;
  confidence: number;
  decidedBy: {
    policyVersion: string;
    brokerVersion: string;
    classifierVersions: Record<string, string>;
  };
};

export type PatientResponseDraft = {
  responseDecisionId: string;
  correlationId: string;
  responseClass: ResponseClass;
  templateKey: TemplateKey;
  displayText: string;
  speechText?: string;
  blockedCandidateText?: string;
  brokerDecision: BrokerDecision;
  nurseNotificationCreated: boolean;
};

export type NurseTaskDraft = {
  priority: TaskPriority;
  taskTitle: string;
  aiAssistedSummary: string;
  operationalSummary: string;
  recommendedAction: string;
  safetyReason: string;
  originalPatientWording: string;
  escalationReason?: string;
};

export type SafetyDispositionDraft = {
  escalationAction: SafetyEscalationAction;
  nurseVisibilityRequired: boolean;
  brokerDecision: BrokerDecision;
  degradedMode: boolean;
  blockedResponseClass?: ResponseClass;
  blockedTemplateKey?: TemplateKey;
};

export type SafetyAssessment = {
  structuredRequest: StructuredRequestDraft;
  zoneDecision: ZoneDecisionDraft;
  safetyDisposition: SafetyDispositionDraft;
  nurseTask: NurseTaskDraft;
};

export type WorkflowStateTransition = {
  transitionId: string;
  fromState: WorkflowRequestState | null;
  toState: WorkflowRequestState;
  triggeredBy: WorkflowTransitionSource;
  occurredAt: string;
  reason: string;
  responseClass: ResponseClass;
  templateKey: TemplateKey;
  auditAction: WorkflowAuditAction;
};

export type WorkflowRequestLifecycle = {
  currentState: WorkflowRequestState;
  responseClass: ResponseClass;
  templateKey: TemplateKey;
  displayText: string;
  speechText?: string | null;
  bridgeIntent: WorkflowBridgeIntent;
  auditAction: WorkflowAuditAction;
  escalationAction: SafetyEscalationAction;
  transitions: WorkflowStateTransition[];
};

export type WorkflowAssessment = SafetyAssessment & {
  requestLifecycle: WorkflowRequestLifecycle;
  patientResponse: PatientResponseDraft;
};

export type WorkflowLifecycleEventType =
  | "nurse_confirmed"
  | "external_confirmation"
  | "work_started"
  | "staff_on_the_way"
  | "completed"
  | "manual_escalation"
  | "enter_degraded";

export type WorkflowLifecycleEvent = {
  eventType: WorkflowLifecycleEventType;
  occurredAt: string;
  reason?: string;
  actorId?: string;
  requestedEscalationAction?: SafetyEscalationAction;
};

export type SafetyClient = {
  assessBedsideInput: (
    input: WorkflowBedsideInput,
  ) => Promise<SafetyAssessment>;
};

export type WorkflowOrchestrator = {
  processBedsideInput: (
    input: WorkflowBedsideInput,
  ) => Promise<WorkflowAssessment>;
  applyLifecycleEvent: (
    assessment: WorkflowAssessment,
    event: WorkflowLifecycleEvent,
  ) => WorkflowAssessment;
};
