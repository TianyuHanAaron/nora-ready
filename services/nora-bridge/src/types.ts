export type AdapterType =
  | "dashboard"
  | "webhook"
  | "mock_nurse_call"
  | "hl7_fhir_placeholder"
  | "manual_export";

export type BridgeCommandType =
  | "queue_nurse_task"
  | "update_nurse_task_status"
  | "trigger_emergency_escalation"
  | "complete_nurse_task"
  | "record_device_degraded_mode";

export type WorkflowRequestState =
  | "received"
  | "nurse_notified"
  | "confirmed"
  | "in_progress"
  | "staff_on_the_way"
  | "completed"
  | "escalated"
  | "degraded";

export type ApprovedAnnouncement = {
  responseClass: string;
  templateKey: string;
  displayText: string;
  speechText?: string;
};

export type BridgeDeliveryStatus =
  | "queued"
  | "delivered"
  | "retrying"
  | "failed"
  | "dead_letter"
  | "skipped";

export type NurseTaskPriority =
  | "p1_critical"
  | "p2_urgent"
  | "p3_routine"
  | "p4_self_service";

export type NurseTaskZone = "green" | "amber" | "red";

export type BridgeCommand = {
  bridgeCommandId: string;
  bedsideRequestId: string;
  nurseTaskId: string;
  correlationId: string;
  idempotencyKey: string;
  adapterType: AdapterType;
  commandType: BridgeCommandType;
  requestState: WorkflowRequestState;
  zone: NurseTaskZone;
  approvedAnnouncement?: ApprovedAnnouncement;
  payload: Record<string, unknown>;
  createdAt: string;
};

export type NurseTask = {
  nurseTaskId: string;
  structuredRequestId: string;
  zoneDecisionId: string;
  correlationId: string;
  wardId: string;
  roomId: string;
  bedId: string;
  priority: NurseTaskPriority;
  zone: NurseTaskZone;
  status: "new" | "acknowledged" | "in_progress" | "escalated" | "completed" | "cancelled";
  requestState: WorkflowRequestState;
  taskTitle: string;
  aiAssistedSummary: string;
  originalPatientWording: string;
  operationalSummary?: string;
  recommendedAction: string;
  safetyReason: string;
  createdAt: string;
};

export type BridgeDeliveryResult = {
  bridgeDeliveryResultId: string;
  bridgeCommandId: string;
  correlationId: string;
  adapterType: AdapterType;
  status: BridgeDeliveryStatus;
  attemptCount: number;
  lastAttemptAt: string;
  nextRetryAt?: string;
  errorCode?: string;
  errorMessage?: string;
};

export type AuditEvent = {
  auditEventId: string;
  correlationId: string;
  occurredAt: string;
  actor: {
    type: "patient" | "device" | "service" | "staff" | "admin" | "system";
    id: string;
  };
  action:
    | "input_captured"
    | "safety_classified"
    | "zone_decided"
    | "patient_response_decided"
    | "nurse_task_created"
    | "bridge_delivery_attempted"
    | "bridge_delivery_result"
    | "staff_action"
    | "device_health_changed"
    | "policy_blocked"
    | "error"
    | "degraded_mode"
    | "offline_replay";
  subject: {
    type: string;
    id: string;
  };
  outcome: "success" | "failure" | "blocked" | "replaced" | "retrying" | "degraded";
  summary: string;
  safetyImpact: "none" | "green" | "amber" | "red" | "security";
  policyVersion?: string;
  metadata?: Record<string, unknown>;
};

export type DeliveryError = {
  code: string;
  message: string;
  retryable: boolean;
};

export type AdapterDeliverySuccess = {
  ok: true;
  externalReference?: string;
  metadata?: Record<string, unknown>;
};

export type AdapterDeliveryFailure = {
  ok: false;
  error: DeliveryError;
  metadata?: Record<string, unknown>;
};

export type AdapterDeliveryOutcome = AdapterDeliverySuccess | AdapterDeliveryFailure;

export type BridgeAdapterContext = {
  command: BridgeCommand;
  nurseTask: NurseTask;
};

export type BridgeAdapter = {
  type: AdapterType;
  deliver: (context: BridgeAdapterContext) => Promise<AdapterDeliveryOutcome>;
};

export type BridgeDispatchRequest = {
  command: BridgeCommand;
  nurseTask: NurseTask;
};

export type RetryPolicy = {
  maxAttempts: number;
  backoffMs: number[];
};

export type BridgeDispatchOutcome = {
  primaryResult: BridgeDeliveryResult;
  fallbackResult?: BridgeDeliveryResult;
  auditEvents: AuditEvent[];
  deliveryLog: BridgeDeliveryResult[];
};

export type BridgeService = {
  dispatch: (request: BridgeDispatchRequest) => Promise<BridgeDispatchOutcome>;
};
