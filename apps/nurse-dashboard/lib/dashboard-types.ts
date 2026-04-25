import type {
  TaskPriority,
  WorkflowRequestState,
} from "../../../services/workflow/src/types";
import type {
  NurseTaskStatus,
  TaskDeviceStatus,
} from "../../../services/api/src/domain/models";

export type ZoneKey = "green" | "amber" | "red";
export type SurfaceMode = "live" | "demo";
export type BannerTone = "neutral" | "warning" | "critical";

export type DashboardChip = {
  label: string;
  value: string;
  tone?: "neutral" | ZoneKey;
};

export type DashboardSummaryCard = {
  label: string;
  value: string;
  detail: string;
};

export type DashboardAuditItem = {
  id: string;
  title: string;
  detail: string;
};

export type DashboardAnnouncementItem = {
  id: string;
  title: string;
  detail: string;
  tone: "neutral" | "warning" | ZoneKey;
};

export type DashboardBridgeItem = {
  id: string;
  title: string;
  detail: string;
  tone: "neutral" | "warning" | ZoneKey;
};

export type DashboardTaskAction = {
  id: string;
  label: string;
  targetRequestState: "confirmed" | "staff_on_the_way" | "completed";
};

export type DashboardLifecycleStatus =
  | "flagged"
  | "pending"
  | "accepted"
  | "finished";

export type DashboardLifecycleLogRow = {
  id: string;
  taskId: string;
  status: DashboardLifecycleStatus;
  time: string;
  nurseId: string;
  nurseName: string;
  ward: string;
  bed: string;
  patientRequest: string;
};

export type DashboardTask = {
  id: string;
  bedsideRequestId: string;
  correlationId: string;
  title: string;
  zone: ZoneKey;
  priority: TaskPriority;
  status: NurseTaskStatus;
  requestState: WorkflowRequestState;
  location: string;
  deviceLabel: string;
  deviceStatus: TaskDeviceStatus;
  originalText: string;
  structuredSummary: string;
  structuredSignals: string[];
  aiSummaryLabel: string;
  aiSummary: string;
  safetyReason: string;
  nextAction: string;
  compactNote: string;
  actionHint: string;
  isEmergencyLockSource: boolean;
  timestampLabel: string;
  timestampValue: string;
  auditItems: DashboardAuditItem[];
  announcementItems: DashboardAnnouncementItem[];
  bridgeItems: DashboardBridgeItem[];
  availableActions: DashboardTaskAction[];
};

export type DashboardEmergencyLock = {
  id: string;
  taskId: string;
  title: string;
  detail: string;
  zone: ZoneKey;
  occurredAt: string;
};

export type DashboardSurfaceData = {
  mode: SurfaceMode;
  bannerTone: BannerTone;
  sourceLabel: string;
  sourceTitle: string;
  sourceDetail: string;
  metadata: DashboardChip[];
  summaries: DashboardSummaryCard[];
  tasks: DashboardTask[];
  lifecycleLogRows: DashboardLifecycleLogRow[];
  emergencyLocks: DashboardEmergencyLock[];
  staleReason: string | null;
  emptyState: {
    title: string;
    detail: string;
  } | null;
};
