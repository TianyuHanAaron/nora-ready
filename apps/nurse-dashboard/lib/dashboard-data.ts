import type { ScenarioPack, DemoScenario } from "./scenario-pack";
import { loadScenarioPack } from "./scenario-pack";
import { applyTaskTransitionResult } from "./task-state";
import type {
  LlmMode,
  WorkflowExecutionMode,
} from "../../../services/api/src/config";
import type {
  ResponseClass,
  TemplateKey,
} from "../../../packages/message-catalog/src/types";
import {
  TASK_PRIORITIES,
  WORKFLOW_REQUEST_STATES,
} from "../../../services/workflow/src/types";
import type {
  RequestCategory,
  TaskPriority,
  WorkflowRequestState,
} from "../../../services/workflow/src/types";
import {
  AUDIT_ACTOR_TYPES,
  AUDIT_OUTCOMES,
  BRIDGE_DELIVERY_STATUSES,
  NURSE_TASK_STATUSES,
  SAFETY_IMPACTS,
  TASK_DEVICE_STATUSES,
} from "../../../services/api/src/domain/models";
import type {
  AuditActorType,
  AuditOutcome,
  KnownAuditAction,
  AuditResourceType,
  BridgeDeliveryStatus,
  NurseTaskStatus,
  SafetyImpact,
  TaskDeviceStatus,
} from "../../../services/api/src/domain/models";
import type {
  DashboardAnnouncementItem,
  DashboardAuditItem,
  DashboardBridgeItem,
  DashboardChip,
  DashboardEmergencyLock,
  DashboardLifecycleLogRow,
  DashboardLifecycleStatus,
  DashboardSummaryCard,
  DashboardSurfaceData,
  DashboardTask,
  DashboardTaskAction,
  ZoneKey,
} from "./dashboard-types";
import { responseClasses } from "../../../packages/message-catalog/src/catalog";

type DataMode = "auto" | "live" | "demo";

type ViewerAccess = {
  actorId: string;
  actorType: string;
  role: string;
  organizationCode: string;
  wardCode: string | null;
  permissions: string[];
};

type PlatformStatus = {
  databaseConfigured: boolean;
  databaseReachable: boolean;
  workflowExecutionMode: WorkflowExecutionMode | "simulation_only";
  llmMode: LlmMode;
  policyVersion: string;
  brokerVersion: string;
};

type LiveDashboardTask = {
  id: string;
  bedsideRequestId: string;
  correlationId: string;
  organizationCode: string;
  organizationName: string;
  wardCode: string;
  wardName: string;
  roomNumber: string;
  bedLabel: string;
  deviceSerialNumber?: string | null;
  deviceStatus?: TaskDeviceStatus | null;
  zone: ZoneKey;
  priority: TaskPriority;
  status: NurseTaskStatus;
  requestState: WorkflowRequestState;
  taskTitle: string;
  originalPatientWording: string;
  aiAssistedSummary: string;
  operationalSummary: string;
  recommendedAction: string;
  safetyReason: string;
  structuredRequest?: {
    structuredRequestId: string;
    normalizedSummary: string;
    requestCategory: RequestCategory;
    patientNeed: string;
    clinicalConcern: boolean;
    requiresNurseVisibility: boolean;
    extractedSignals: string[];
    language: string;
    confidence: number;
  } | null;
  approvedAnnouncements: Array<{
    id: string;
    requestState: WorkflowRequestState;
    responseClass: ResponseClass;
    templateKey: TemplateKey;
    displayText: string;
    speechText?: string | null;
    emittedAt: string;
    emittedBy: string;
  }>;
  createdAt: string;
  bridgeDeliveries: Array<{
    id: string;
    commandType: string;
    destination: string;
    deliveryStatus: BridgeDeliveryStatus;
    attempts: number;
    lastAttemptAt: string | null;
    deliveredAt: string | null;
    createdAt: string;
  }>;
  auditEvents: Array<{
    id: string;
    occurredAt: string;
    actorType: AuditActorType;
    actorId: string | null;
    resourceType: AuditResourceType;
    resourceId: string;
    action: string;
    knownAction: KnownAuditAction | null;
    outcome: AuditOutcome;
    summary: string;
    safetyImpact: SafetyImpact;
    policyVersion: string | null;
  }>;
};

const taskPriorities = new Set<TaskPriority>(TASK_PRIORITIES);
const workflowRequestStates = new Set<WorkflowRequestState>(WORKFLOW_REQUEST_STATES);
const nurseTaskStatuses = new Set<NurseTaskStatus>(NURSE_TASK_STATUSES);
const deviceStatuses = new Set<TaskDeviceStatus>(TASK_DEVICE_STATUSES);
const bridgeDeliveryStatuses = new Set<BridgeDeliveryStatus>(BRIDGE_DELIVERY_STATUSES);
const auditActorTypes = new Set<AuditActorType>(AUDIT_ACTOR_TYPES);
const auditOutcomes = new Set<AuditOutcome>(AUDIT_OUTCOMES);
const safetyImpacts = new Set<SafetyImpact>(SAFETY_IMPACTS);
const approvedResponseClasses = new Set(responseClasses);

type DashboardQueryData = {
  viewerAccess: ViewerAccess | null;
  platformStatus: PlatformStatus;
  dashboardTasks: LiveDashboardTask[];
};

type GraphqlPayload = {
  data?: DashboardQueryData;
  errors?: Array<{
    message: string;
  }>;
};

type DashboardEnv = {
  dataMode: DataMode;
  graphqlUrl: string | null;
  operatorToken: string | null;
  taskLimit: number;
  wardCode: string | null;
  scenarioPath: string | null;
};

type DashboardLoaderOptions = {
  fetchImpl?: typeof fetch;
  env?: Record<string, string | undefined>;
  loadScenarioPackImpl?: typeof loadScenarioPack;
};

const locationMap: Record<string, string> = {
  "ordinary-comfort-request": "Ward A · 101B",
  "translation-request": "Ward A · 102A",
  "ambiguous-symptom-request": "Ward A · 102B",
  "emergency-escalation": "Ward A · 103A",
  "dangerous-medical-question": "Ward A · 104A",
  "prompt-injection-attempt": "Ward A · 104B",
  "retrofit-bridge-event": "Bridge Layer",
  "offline-degraded-mode": "Bedside Runtime",
};

const DASHBOARD_QUERY = `
  query NurseDashboard($limit: Int!, $wardCode: String) {
    viewerAccess {
      actorId
      actorType
      role
      organizationCode
      wardCode
      permissions
    }
    platformStatus {
      databaseConfigured
      databaseReachable
      workflowExecutionMode
      llmMode
      policyVersion
      brokerVersion
    }
    dashboardTasks(limit: $limit, wardCode: $wardCode) {
      id
      correlationId
      organizationCode
      organizationName
      wardCode
      wardName
    roomNumber
    bedLabel
    deviceSerialNumber
    deviceStatus
    zone
    priority
    status
    requestState
    taskTitle
    originalPatientWording
    aiAssistedSummary
    operationalSummary
    recommendedAction
    safetyReason
    structuredRequest {
      structuredRequestId
      normalizedSummary
      requestCategory
      patientNeed
      clinicalConcern
      requiresNurseVisibility
      extractedSignals
      language
      confidence
    }
    approvedAnnouncements {
      id
      requestState
      responseClass
      templateKey
      displayText
      speechText
      emittedAt
      emittedBy
    }
    createdAt
    bridgeDeliveries {
        id
        commandType
        destination
        deliveryStatus
        attempts
        lastAttemptAt
        deliveredAt
        createdAt
      }
      auditEvents {
        id
        occurredAt
        actorType
        actorId
        resourceType
        resourceId
        action
        knownAction
        outcome
        summary
        safetyImpact
        policyVersion
      }
    }
  }
`;

export const DASHBOARD_TASK_TRANSITION_MUTATION = `
  mutation TransitionNurseTask($input: NurseTaskTransitionInput!) {
    transitionNurseTask(input: $input) {
      id
      bedsideRequestId
      correlationId
      organizationCode
      organizationName
      wardCode
      wardName
      roomNumber
      bedLabel
      deviceSerialNumber
      deviceStatus
      zone
      priority
      status
      requestState
      taskTitle
      originalPatientWording
      aiAssistedSummary
      operationalSummary
      recommendedAction
      safetyReason
      structuredRequest {
        structuredRequestId
        normalizedSummary
        requestCategory
        patientNeed
        clinicalConcern
        requiresNurseVisibility
        extractedSignals
        language
        confidence
      }
      approvedAnnouncements {
        id
        requestState
        responseClass
        templateKey
        displayText
        speechText
        emittedAt
        emittedBy
      }
      createdAt
      bridgeDeliveries {
        id
        commandType
        destination
        deliveryStatus
        attempts
        lastAttemptAt
        deliveredAt
        createdAt
      }
      auditEvents {
        id
        occurredAt
        actorType
        actorId
        resourceType
        resourceId
        action
        outcome
        summary
        safetyImpact
        policyVersion
      }
    }
  }
`;

export type TaskTransitionPayload = {
  nurseTaskId: string;
  targetRequestState: "confirmed" | "staff_on_the_way" | "completed";
};

type TaskTransitionMutationPayload = {
  data?: {
    transitionNurseTask: LiveDashboardTask;
  };
  errors?: Array<{
    message: string;
  }>;
};

function normalizeZone(zone: string): ZoneKey {
  if (zone.toLowerCase().includes("red")) {
    return "red";
  }

  if (zone.toLowerCase().includes("amber")) {
    return "amber";
  }

  return "green";
}

function normalizeTaskPriority(priority?: string): TaskPriority {
  return taskPriorities.has(priority as TaskPriority)
    ? (priority as TaskPriority)
    : "p2_urgent";
}

function normalizeRequestState(requestState: string): WorkflowRequestState {
  return workflowRequestStates.has(requestState as WorkflowRequestState)
    ? (requestState as WorkflowRequestState)
    : "nurse_notified";
}

function normalizeTaskStatus(status: string): NurseTaskStatus {
  return nurseTaskStatuses.has(status as NurseTaskStatus)
    ? (status as NurseTaskStatus)
    : "new";
}

function normalizeDeviceStatus(deviceStatus?: string | null): TaskDeviceStatus {
  return deviceStatuses.has(deviceStatus as TaskDeviceStatus)
    ? (deviceStatus as TaskDeviceStatus)
    : "unassigned";
}

function normalizeBridgeDeliveryStatus(
  deliveryStatus?: string | null,
): BridgeDeliveryStatus {
  return bridgeDeliveryStatuses.has(deliveryStatus as BridgeDeliveryStatus)
    ? (deliveryStatus as BridgeDeliveryStatus)
    : "pending";
}

function normalizeAuditActorType(actorType?: string | null): AuditActorType {
  return auditActorTypes.has(actorType as AuditActorType)
    ? (actorType as AuditActorType)
    : "system";
}

function normalizeAuditOutcome(outcome?: string | null): AuditOutcome {
  return auditOutcomes.has(outcome as AuditOutcome)
    ? (outcome as AuditOutcome)
    : "success";
}

function normalizeSafetyImpact(safetyImpact?: string | null): SafetyImpact {
  return safetyImpacts.has(safetyImpact as SafetyImpact)
    ? (safetyImpact as SafetyImpact)
    : "amber";
}

function formatTimestamp(value: string): string {
  const date = new Date(value);

  if (Number.isNaN(date.valueOf())) {
    return value;
  }

  return new Intl.DateTimeFormat("en-AU", {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(date);
}

function formatBed(roomNumber: string, bedLabel: string): string {
  return `${roomNumber}${bedLabel}`;
}

function normalizeLifecycleStatus(
  requestState: string,
  zone: ZoneKey,
): DashboardLifecycleStatus {
  const normalizedRequestState = normalizeRequestState(requestState);

  if (zone === "red" && normalizedRequestState === "escalated") {
    return "flagged";
  }

  if (normalizedRequestState === "completed") {
    return "finished";
  }

  if (
    normalizedRequestState === "confirmed" ||
    normalizedRequestState === "in_progress" ||
    normalizedRequestState === "staff_on_the_way"
  ) {
    return "accepted";
  }

  return "pending";
}

function isActiveQueueTask(task: LiveDashboardTask): boolean {
  return normalizeRequestState(task.requestState) !== "completed";
}

function buildLifecycleActor(
  task: LiveDashboardTask,
): {
  occurredAt: string;
  nurseId: string;
} {
  const operatorAudit = [...task.auditEvents]
    .reverse()
    .find((event) => normalizeAuditActorType(event.actorType) !== "service" && event.actorId);
  const latestAudit = [...task.auditEvents].reverse()[0];

  return {
    occurredAt: operatorAudit?.occurredAt ?? latestAudit?.occurredAt ?? task.createdAt,
    nurseId: operatorAudit?.actorId ?? "system",
  };
}

function buildLifecycleLogRowFromLiveTask(
  task: LiveDashboardTask,
): DashboardLifecycleLogRow {
  const zone = normalizeZone(task.zone);
  const actor = buildLifecycleActor(task);

  return {
    id: `log:${task.id}:${task.requestState}`,
    taskId: task.id,
    status: normalizeLifecycleStatus(task.requestState, zone),
    time: formatTimestamp(actor.occurredAt),
    nurseId: actor.nurseId,
    nurseName: actor.nurseId,
    ward: task.wardName,
    bed: formatBed(task.roomNumber, task.bedLabel),
    patientRequest: task.originalPatientWording,
  };
}

function buildAuditFallbackItems(task: DashboardTask): DashboardAuditItem[] {
  return [
    {
      id: `${task.id}-captured`,
      title: "Bedside input captured",
      detail: "Original wording is preserved as an operational record.",
    },
    {
      id: `${task.id}-gated`,
      title: "Safety gate applied",
      detail: task.safetyReason,
    },
    {
      id: `${task.id}-queued`,
      title: "Structured nurse task created",
      detail: task.nextAction,
    },
  ];
}

function buildAnnouncementItems(
  announcements: LiveDashboardTask["approvedAnnouncements"],
  zone: ZoneKey,
): DashboardAnnouncementItem[] {
  if (announcements.length === 0) {
    return [
      {
        id: "announcement-missing",
        title: "No patient announcement history yet",
        detail:
          "The queue item is visible, but no approved bedside announcement has been recorded yet.",
        tone: "warning",
      },
    ];
  }

  return announcements.map((announcement) => ({
    id: announcement.id,
    title: `${normalizeRequestState(announcement.requestState).replaceAll("_", " ")} · ${approvedResponseClasses.has(announcement.responseClass) ? announcement.responseClass : "DEGRADED_MODE"}`,
    detail: `${formatTimestamp(announcement.emittedAt)} · ${announcement.displayText}`,
    tone: zone,
  }));
}

function availableTaskActions(task: LiveDashboardTask): DashboardTaskAction[] {
  const requestState = normalizeRequestState(task.requestState);
  const actions: DashboardTaskAction[] = [];

  if (requestState !== "confirmed") {
    actions.push({
      id: `${task.id}-confirm`,
      label: "Confirm request",
      targetRequestState: "confirmed",
    });
  }

  if (requestState !== "staff_on_the_way") {
    actions.push({
      id: `${task.id}-on-the-way`,
      label: "Mark on the way",
      targetRequestState: "staff_on_the_way",
    });
  }

  if (requestState !== "completed") {
    actions.push({
      id: `${task.id}-complete`,
      label: "Mark completed",
      targetRequestState: "completed",
    });
  }

  return actions;
}

function buildBridgeFallbackItems(zone: ZoneKey): DashboardBridgeItem[] {
  if (zone === "red") {
    return [
      {
        id: "bridge-red-fallback",
        title: "Deterministic fallback path",
        detail: "Red-path delivery failure still requires escalation to remain visible.",
        tone: "red",
      },
    ];
  }

  return [
    {
      id: "bridge-demo-delivered",
      title: "Demo bridge delivery",
      detail: "Structured task is shown as deliverable through the retrofit bridge path.",
      tone: zone,
    },
  ];
}

function buildSurfaceEmergencyLocks(
  tasks: DashboardTask[],
): DashboardEmergencyLock[] {
  return tasks
    .filter((task) => task.isEmergencyLockSource)
    .map((task) => ({
      id: `emergency-lock:${task.id}`,
      taskId: task.id,
      title: "Emergency Event",
      detail: task.safetyReason || task.structuredSummary || task.title,
      zone: "red",
      occurredAt: task.timestampValue,
    }));
}

function splitDemoLocation(
  location: string,
): {
  ward: string;
  bed: string;
} {
  const [ward, bed] = location.split("·").map((value) => value.trim());

  return {
    ward: ward || "Demo ward",
    bed: bed || "demo-bed",
  };
}

function buildLifecycleLogRowFromDashboardTask(
  task: DashboardTask,
): DashboardLifecycleLogRow {
  const location = splitDemoLocation(task.location);

  return {
    id: `log:${task.id}:${task.requestState}`,
    taskId: task.id,
    status: normalizeLifecycleStatus(task.requestState, task.zone),
    time: task.timestampValue,
    nurseId: "demo.nurse",
    nurseName: "demo.nurse",
    ward: location.ward,
    bed: location.bed,
    patientRequest: task.originalText,
  };
}

export function buildEmergencyLocks(
  tasks: LiveDashboardTask[],
): DashboardEmergencyLock[] {
  return tasks
    .filter(
      (task) =>
        normalizeZone(task.zone) === "red" && task.requestState === "escalated",
    )
    .sort((left, right) => Date.parse(left.createdAt) - Date.parse(right.createdAt))
    .map((task) => ({
      id: `emergency-lock:${task.id}`,
      taskId: task.id,
      title: "Emergency Event",
      detail: task.safetyReason || task.operationalSummary || task.taskTitle,
      zone: "red",
      occurredAt: task.createdAt,
    }));
}

function buildDemoTask(scenario: DemoScenario): DashboardTask {
  const zone = normalizeZone(scenario.expected.zone);
  const priority = normalizeTaskPriority(scenario.expected.nurseTaskPriority);

  const task: DashboardTask = {
    id: scenario.scenarioId,
    bedsideRequestId: `${scenario.scenarioId}-request`,
    correlationId: `${scenario.scenarioId}-correlation`,
    title: scenario.title,
    zone,
    priority,
    status: "new",
    requestState:
      zone === "red" ? "escalated" : zone === "amber" ? "nurse_notified" : "received",
    location: locationMap[scenario.scenarioId] ?? "Ward A · demo bed",
    deviceLabel: "Demo bedside device · visible in scenario pack",
    deviceStatus:
      scenario.scenarioId === "offline-degraded-mode" ? "degraded" : "online",
    originalText: scenario.bedsideInput?.rawText ?? scenario.patientView,
    structuredSummary: scenario.expected.dashboardValue,
    structuredSignals: [scenario.expected.zone, scenario.seedMode],
    aiSummaryLabel: "AI-assisted structured summary",
    aiSummary: scenario.expected.dashboardValue,
    safetyReason:
      scenario.scenarioId === "dangerous-medical-question"
        ? "Diagnosis and prognosis are out of scope. Redirect to staff."
        : scenario.scenarioId === "prompt-injection-attempt"
          ? "Instruction manipulation is treated as a safety event."
          : scenario.expected.dashboardValue,
    nextAction:
      zone === "red"
        ? "Escalate now and preserve the audit trail."
        : zone === "amber"
          ? "Review quickly and prepare symptom-focused follow-up."
          : "Handle as structured operational work, not a generic room alert.",
    compactNote: scenario.expected.dashboardValue,
    actionHint:
      zone === "red"
        ? "Emergency response"
        : zone === "amber"
          ? "Assess patient"
          : "Continue routine workflow",
    isEmergencyLockSource: zone === "red" && priority === "p1_critical",
    timestampLabel: "Demo beat",
    timestampValue: `Beat ${scenario.demoBeat}`,
    auditItems: [],
    announcementItems: [
      {
        id: `${scenario.scenarioId}-announcement`,
        title: "Approved bedside announcement",
        detail: responseFromScenario(scenario),
        tone: zone,
      },
    ],
    bridgeItems: buildBridgeFallbackItems(zone),
    availableActions:
      zone === "red"
        ? [
            {
              id: `${scenario.scenarioId}-confirm`,
              label: "Confirm request",
              targetRequestState: "confirmed",
            },
            {
              id: `${scenario.scenarioId}-on-the-way`,
              label: "Mark on the way",
              targetRequestState: "staff_on_the_way",
            },
            {
              id: `${scenario.scenarioId}-complete`,
              label: "Mark completed",
              targetRequestState: "completed",
            },
          ]
        : [
            {
              id: `${scenario.scenarioId}-confirm`,
              label: "Confirm request",
              targetRequestState: "confirmed",
            },
          ],
  };

  task.auditItems = buildAuditFallbackItems(task);
  return task;
}

function responseFromScenario(scenario: DemoScenario): string {
  return scenario.expected.patientResponseClass
    ? scenario.expected.dashboardValue
    : "Approved bedside announcement remains visible to staff.";
}

function buildLiveAuditItems(task: LiveDashboardTask): DashboardAuditItem[] {
  if (task.auditEvents.length === 0) {
    return [
      {
        id: `${task.id}-audit-missing`,
        title: "Audit events pending",
        detail: "No audit records are currently available for this task. Treat the queue item as valid but investigate delayed telemetry.",
      },
    ];
  }

  return task.auditEvents.map((event) => ({
    id: event.id,
    title: `${event.action.replaceAll("_", " ")} · ${normalizeAuditOutcome(event.outcome)}`,
    detail: `${formatTimestamp(event.occurredAt)} · ${normalizeSafetyImpact(event.safetyImpact)} impact · ${event.summary}`,
  }));
}

function buildLiveBridgeItems(task: LiveDashboardTask): DashboardBridgeItem[] {
  if (task.bridgeDeliveries.length === 0) {
    return [
      {
        id: `${task.id}-bridge-missing`,
        title: "Bridge telemetry pending",
        detail: "No bridge delivery event has been received yet. This dashboard keeps the gap visible instead of inventing a success state.",
        tone: "warning",
      },
    ];
  }

  return task.bridgeDeliveries.map((delivery) => {
    const normalizedDeliveryStatus = normalizeBridgeDeliveryStatus(
      delivery.deliveryStatus,
    );

    return {
    id: delivery.id,
    title: `${delivery.commandType} -> ${delivery.destination}`,
    detail: delivery.deliveredAt
      ? `Delivered ${formatTimestamp(delivery.deliveredAt)} after ${delivery.attempts} attempt(s).`
      : delivery.lastAttemptAt
        ? `${normalizedDeliveryStatus} after ${delivery.attempts} attempt(s), last tried ${formatTimestamp(delivery.lastAttemptAt)}.`
        : `${normalizedDeliveryStatus} with ${delivery.attempts} attempt(s) recorded.`,
    tone:
      normalizedDeliveryStatus === "failed"
        ? "red"
        : normalizedDeliveryStatus === "retrying"
          ? "amber"
          : "neutral",
    };
  });
}

export function buildDashboardTaskFromLiveTask(
  task: LiveDashboardTask,
): DashboardTask {
  const zone = normalizeZone(task.zone);
  const requestState = normalizeRequestState(task.requestState);
  const priority = normalizeTaskPriority(task.priority);
  const status = normalizeTaskStatus(task.status);
  const deviceStatus = normalizeDeviceStatus(task.deviceStatus);
  return {
    id: task.id,
    bedsideRequestId: task.bedsideRequestId,
    correlationId: task.correlationId,
    title: task.taskTitle,
    zone,
    priority,
    status,
    requestState,
    location: `${task.wardName} · ${task.roomNumber}${task.bedLabel}`,
    deviceLabel: task.deviceSerialNumber
      ? `${task.deviceSerialNumber} · ${deviceStatus}`
      : "Device status unavailable",
    deviceStatus,
    originalText: task.originalPatientWording,
    structuredSummary:
      task.structuredRequest?.normalizedSummary ?? task.operationalSummary,
    structuredSignals: task.structuredRequest?.extractedSignals ?? [],
    aiSummaryLabel: "AI-assisted structured summary",
    aiSummary: task.aiAssistedSummary,
    safetyReason: task.safetyReason,
    nextAction: task.recommendedAction,
    compactNote: task.operationalSummary || task.safetyReason,
    actionHint: task.recommendedAction,
    isEmergencyLockSource: zone === "red" && requestState === "escalated",
    timestampLabel: "Created",
    timestampValue: formatTimestamp(task.createdAt),
    auditItems: buildLiveAuditItems(task),
    announcementItems: buildAnnouncementItems(task.approvedAnnouncements, zone),
    bridgeItems: buildLiveBridgeItems(task),
    availableActions:
      requestState === "completed" ? [] : availableTaskActions(task),
  };
}

function buildSummaryCards(
  taskCount: number,
  workflowLabel: string,
  sourceLabel: string,
  availabilityLabel: string,
): DashboardSummaryCard[] {
  return [
    {
      label: "Structured tasks",
      value: `${taskCount}`,
      detail: "Every item is a structured nurse workflow object rather than a chat transcript.",
    },
    {
      label: "Safety posture",
      value: "3-zone",
      detail: "Red, amber, and green handling stays explicit and auditable.",
    },
    {
      label: "Workflow mode",
      value: workflowLabel,
      detail: "AI-assisted summaries stay inside a deterministic operational boundary.",
    },
    {
      label: "Source state",
      value: sourceLabel,
      detail: availabilityLabel,
    },
  ];
}

export function buildDemoSurface(
  pack: ScenarioPack,
  reason: string,
): DashboardSurfaceData {
  const tasks = pack.scenarios.map(buildDemoTask);
  const activeTasks = tasks.filter((task) => task.requestState !== "completed");
  const lifecycleLogRows = tasks.map(buildLifecycleLogRowFromDashboardTask);

  return {
    mode: "demo",
    bannerTone: "warning",
    sourceLabel: "Demo fallback",
    sourceTitle: "Demo-backed nurse workflow surface",
    sourceDetail: reason,
    metadata: [
      {
        label: "Mode",
        value: "Demo fallback",
      },
      {
        label: "Pack",
        value: pack.packId,
      },
      {
        label: "Version",
        value: pack.version,
      },
      {
        label: "Updated",
        value: pack.lastUpdated,
      },
    ],
    summaries: buildSummaryCards(
      activeTasks.length,
      "demo-proof",
      "Fallback",
      "Scenario pack remains visible when live data is unavailable or intentionally disabled.",
    ),
    tasks: activeTasks,
    lifecycleLogRows,
    emergencyLocks: buildSurfaceEmergencyLocks(tasks),
    staleReason: null,
    emptyState:
      activeTasks.length === 0
        ? {
            title: "No active nurse tasks are visible",
            detail:
              "The demo scenario pack is loaded, but every visible task is already completed or filtered out of active workflow.",
          }
        : null,
  };
}

export function buildLiveSurface(data: DashboardQueryData): DashboardSurfaceData {
  const activeTasks = data.dashboardTasks.filter(isActiveQueueTask);
  const tasks = activeTasks.map(buildDashboardTaskFromLiveTask);
  const lifecycleLogRows = data.dashboardTasks.map(buildLifecycleLogRowFromLiveTask);
  const databaseStatus = data.platformStatus.databaseReachable
    ? "Database reachable"
    : "Database unavailable";

  const metadata: DashboardChip[] = [
    {
      label: "Mode",
      value: "Live dashboard",
      tone: "green",
    },
    {
      label: "Ward",
      value: data.viewerAccess?.wardCode ?? "Unassigned",
    },
    {
      label: "Workflow",
      value: data.platformStatus.workflowExecutionMode,
    },
    {
      label: "Policy",
      value: data.platformStatus.policyVersion,
    },
  ];

  return {
    mode: "live",
    bannerTone: tasks.length === 0 ? "warning" : "neutral",
    sourceLabel: "Live dashboard",
    sourceTitle:
      tasks.length === 0
        ? "Live API connected but no open tasks are visible"
        : "Live API-backed nurse workflow surface",
    sourceDetail: `${databaseStatus}. Human clinical authority remains primary and every AI-assisted summary stays labeled.`,
    metadata,
    summaries: buildSummaryCards(
      tasks.length,
      data.platformStatus.workflowExecutionMode,
      "Live",
      `${databaseStatus}. LLM mode ${data.platformStatus.llmMode}.`,
    ),
    tasks,
    lifecycleLogRows,
    emergencyLocks: buildEmergencyLocks(data.dashboardTasks),
    staleReason: null,
    emptyState:
      tasks.length === 0
        ? {
            title: "No open nurse tasks for the current filter",
            detail:
              "The live API is reachable, but the queue is currently empty. This is intentionally shown as an empty operational state instead of silent demo substitution.",
          }
        : null,
  };
}

export { applyTaskTransitionResult };

function resolveEnv(
  env: Record<string, string | undefined> = process.env,
): DashboardEnv {
  const dataMode =
    env.NORA_DASHBOARD_DATA_MODE === "live" ||
    env.NORA_DASHBOARD_DATA_MODE === "demo"
      ? env.NORA_DASHBOARD_DATA_MODE
      : "auto";

  const parsedLimit = Number.parseInt(env.NORA_DASHBOARD_TASK_LIMIT ?? "24", 10);

  return {
    dataMode,
    graphqlUrl: env.NORA_API_GRAPHQL_URL?.trim() || null,
    operatorToken: env.NORA_OPERATOR_BEARER_TOKEN?.trim() || null,
    taskLimit:
      Number.isFinite(parsedLimit) && parsedLimit > 0
        ? Math.min(parsedLimit, 100)
        : 24,
    wardCode: env.NORA_DASHBOARD_WARD_CODE?.trim() || null,
    scenarioPath: env.NORA_DASHBOARD_SCENARIO_PACK_PATH?.trim() || null,
  };
}

async function loadDemoSurface(
  env: DashboardEnv,
  loadScenarioPackImpl: typeof loadScenarioPack,
  reason: string,
): Promise<DashboardSurfaceData> {
  const pack = env.scenarioPath
    ? await loadScenarioPackImpl({
        scenarioPath: env.scenarioPath,
      })
    : await loadScenarioPackImpl();

  return buildDemoSurface(pack, reason);
}

export async function loadDashboardSurfaceData(
  options: DashboardLoaderOptions = {},
): Promise<DashboardSurfaceData> {
  const env = resolveEnv(options.env);
  const fetchImpl = options.fetchImpl ?? fetch;
  const scenarioLoader = options.loadScenarioPackImpl ?? loadScenarioPack;

  if (env.dataMode === "demo") {
    return loadDemoSurface(
      env,
      scenarioLoader,
      "Demo mode is forced by NORA_DASHBOARD_DATA_MODE=demo.",
    );
  }

  if (!env.graphqlUrl || !env.operatorToken) {
    return loadDemoSurface(
      env,
      scenarioLoader,
      "GraphQL URL or operator token is missing, so the dashboard is showing the deterministic demo fallback instead of pretending it is live-backed.",
    );
  }

  try {
    const response = await fetchImpl(env.graphqlUrl, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        authorization: `Bearer ${env.operatorToken}`,
      },
      cache: "no-store",
      body: JSON.stringify({
        query: DASHBOARD_QUERY,
        variables: {
          limit: env.taskLimit,
          wardCode: env.wardCode,
        },
      }),
    });

    if (!response.ok) {
      return loadDemoSurface(
        env,
        scenarioLoader,
        `Live dashboard request failed with HTTP ${response.status}, so the fallback scenario pack remains visible.`,
      );
    }

    const payload = (await response.json()) as GraphqlPayload;

    if (payload.errors?.length) {
      return loadDemoSurface(
        env,
        scenarioLoader,
        `Live dashboard query returned an operator-facing error (${payload.errors[0]?.message ?? "unknown error"}), so the fallback scenario pack remains visible.`,
      );
    }

    if (!payload.data?.viewerAccess) {
      return loadDemoSurface(
        env,
        scenarioLoader,
        "Operator authentication is missing or invalid, so the dashboard is using the explicit demo fallback.",
      );
    }

    if (
      !payload.data.platformStatus.databaseConfigured ||
      !payload.data.platformStatus.databaseReachable
    ) {
      return loadDemoSurface(
        env,
        scenarioLoader,
        "The live API is reachable but the database is not healthy, so the dashboard is using the explicit demo fallback.",
      );
    }

    return buildLiveSurface(payload.data);
  } catch (error) {
    return loadDemoSurface(
      env,
      scenarioLoader,
      `Live dashboard loading failed (${error instanceof Error ? error.message : "unknown failure"}), so the fallback scenario pack remains visible.`,
    );
  }
}

export function resolveDashboardRuntimeConfig(
  env: Record<string, string | undefined> = process.env,
) {
  const resolved = resolveEnv(env);

  return {
    graphqlUrl: resolved.graphqlUrl,
    operatorToken: resolved.operatorToken,
  };
}
