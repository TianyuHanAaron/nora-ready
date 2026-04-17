import type { ScenarioPack, DemoScenario } from "./scenario-pack";
import { loadScenarioPack } from "./scenario-pack";
import { applyTaskTransitionResult } from "./task-state";
import type {
  DashboardAnnouncementItem,
  DashboardAuditItem,
  DashboardBridgeItem,
  DashboardChip,
  DashboardSummaryCard,
  DashboardSurfaceData,
  DashboardTask,
  DashboardTaskAction,
  ZoneKey,
} from "./dashboard-types";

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
  workflowExecutionMode: string;
  llmMode: string;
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
  deviceStatus?: string | null;
  zone: string;
  priority: string;
  status: string;
  requestState: string;
  taskTitle: string;
  originalPatientWording: string;
  aiAssistedSummary: string;
  operationalSummary: string;
  recommendedAction: string;
  safetyReason: string;
  structuredRequest?: {
    structuredRequestId: string;
    normalizedSummary: string;
    requestCategory: string;
    patientNeed: string;
    clinicalConcern: boolean;
    requiresNurseVisibility: boolean;
    extractedSignals: string[];
    language: string;
    confidence: number;
  } | null;
  approvedAnnouncements: Array<{
    id: string;
    requestState: string;
    responseClass: string;
    templateKey: string;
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
    deliveryStatus: string;
    attempts: number;
    lastAttemptAt: string | null;
    deliveredAt: string | null;
    createdAt: string;
  }>;
  auditEvents: Array<{
    id: string;
    occurredAt: string;
    actorType: string;
    actorId: string | null;
    resourceType: string;
    resourceId: string;
    action: string;
    outcome: string;
    summary: string;
    safetyImpact: string;
    policyVersion: string | null;
  }>;
};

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
  targetRequestState: "confirmed" | "in_progress" | "staff_on_the_way" | "completed";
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
    title: `${announcement.requestState.replaceAll("_", " ")} · ${announcement.responseClass}`,
    detail: `${formatTimestamp(announcement.emittedAt)} · ${announcement.displayText}`,
    tone: zone,
  }));
}

function availableTaskActions(task: LiveDashboardTask): DashboardTaskAction[] {
  const actions: DashboardTaskAction[] = [];

  if (task.requestState !== "confirmed") {
    actions.push({
      id: `${task.id}-confirm`,
      label: "Confirm request",
      targetRequestState: "confirmed",
    });
  }

  if (task.requestState !== "in_progress") {
    actions.push({
      id: `${task.id}-progress`,
      label: "Mark in progress",
      targetRequestState: "in_progress",
    });
  }

  if (task.requestState !== "staff_on_the_way") {
    actions.push({
      id: `${task.id}-on-the-way`,
      label: "Mark on the way",
      targetRequestState: "staff_on_the_way",
    });
  }

  if (task.requestState !== "completed") {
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

function buildDemoTask(scenario: DemoScenario): DashboardTask {
  const zone = normalizeZone(scenario.expected.zone);

  const task: DashboardTask = {
    id: scenario.scenarioId,
    bedsideRequestId: `${scenario.scenarioId}-request`,
    correlationId: `${scenario.scenarioId}-correlation`,
    title: scenario.title,
    zone,
    priority: scenario.expected.nurseTaskPriority ?? "system-proof",
    status: "demo-backed",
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
        ? []
        : [
            {
              id: `${scenario.scenarioId}-confirm`,
              label: "Confirm request",
              targetRequestState: "confirmed",
            },
            {
              id: `${scenario.scenarioId}-progress`,
              label: "Mark in progress",
              targetRequestState: "in_progress",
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
    title: `${event.action.replaceAll("_", " ")} · ${event.outcome}`,
    detail: `${formatTimestamp(event.occurredAt)} · ${event.summary}`,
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

  return task.bridgeDeliveries.map((delivery) => ({
    id: delivery.id,
    title: `${delivery.commandType} -> ${delivery.destination}`,
    detail: delivery.deliveredAt
      ? `Delivered ${formatTimestamp(delivery.deliveredAt)} after ${delivery.attempts} attempt(s).`
      : delivery.lastAttemptAt
        ? `${delivery.deliveryStatus} after ${delivery.attempts} attempt(s), last tried ${formatTimestamp(delivery.lastAttemptAt)}.`
        : `${delivery.deliveryStatus} with ${delivery.attempts} attempt(s) recorded.`,
    tone:
      delivery.deliveryStatus === "failed"
        ? "red"
        : delivery.deliveryStatus === "retrying"
          ? "amber"
          : "neutral",
  }));
}

export function buildDashboardTaskFromLiveTask(
  task: LiveDashboardTask,
): DashboardTask {
  const zone = normalizeZone(task.zone);
  return {
    id: task.id,
    bedsideRequestId: task.bedsideRequestId,
    correlationId: task.correlationId,
    title: task.taskTitle,
    zone,
    priority: task.priority,
    status: task.status,
    requestState: task.requestState,
    location: `${task.wardName} · ${task.roomNumber}${task.bedLabel}`,
    deviceLabel: task.deviceSerialNumber
      ? `${task.deviceSerialNumber} · ${task.deviceStatus ?? "unknown"}`
      : "Device status unavailable",
    deviceStatus: task.deviceStatus ?? "unassigned",
    originalText: task.originalPatientWording,
    structuredSummary:
      task.structuredRequest?.normalizedSummary ?? task.operationalSummary,
    structuredSignals: task.structuredRequest?.extractedSignals ?? [],
    aiSummaryLabel: "AI-assisted structured summary",
    aiSummary: task.aiAssistedSummary,
    safetyReason: task.safetyReason,
    nextAction: task.recommendedAction,
    timestampLabel: "Created",
    timestampValue: formatTimestamp(task.createdAt),
    auditItems: buildLiveAuditItems(task),
    announcementItems: buildAnnouncementItems(task.approvedAnnouncements, zone),
    bridgeItems: buildLiveBridgeItems(task),
    availableActions:
      task.requestState === "completed" || zone === "red"
        ? []
        : availableTaskActions(task),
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
      tasks.length,
      "demo-proof",
      "Fallback",
      "Scenario pack remains visible when live data is unavailable or intentionally disabled.",
    ),
    tasks,
    emptyState: null,
  };
}

export function buildLiveSurface(data: DashboardQueryData): DashboardSurfaceData {
  const tasks = data.dashboardTasks.map(buildDashboardTaskFromLiveTask);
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
      label: "Operator",
      value: `${data.viewerAccess?.role ?? "unknown"} · ${data.viewerAccess?.organizationCode ?? "unknown"}`,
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
