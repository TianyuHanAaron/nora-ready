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
export type ResponseClass =
  | "ACKNOWLEDGE_REQUEST"
  | "CONFIRM_TRANSLATION"
  | "ASK_ONE_CLARIFIER"
  | "NOTIFY_NURSE"
  | "REDIRECT_MEDICAL_QUESTION"
  | "EMERGENCY_ESCALATION"
  | "DEGRADED_MODE"
  | "NO_PATIENT_RESPONSE";
export type BrokerDecision = "approved" | "replaced" | "blocked" | "no_response";
export type TaskPriority =
  | "p1_critical"
  | "p2_urgent"
  | "p3_routine"
  | "p4_self_service";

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
  approvedText: string;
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

export type WorkflowAssessment = {
  structuredRequest: StructuredRequestDraft;
  zoneDecision: ZoneDecisionDraft;
  patientResponse: PatientResponseDraft;
  nurseTask: NurseTaskDraft;
};

export type SafetyClient = {
  assessBedsideInput: (
    input: WorkflowBedsideInput,
  ) => Promise<WorkflowAssessment>;
};

export type WorkflowOrchestrator = {
  processBedsideInput: (
    input: WorkflowBedsideInput,
  ) => Promise<WorkflowAssessment>;
};
