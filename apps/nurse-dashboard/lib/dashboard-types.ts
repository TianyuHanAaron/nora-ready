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
  targetRequestState: "confirmed" | "in_progress" | "staff_on_the_way" | "completed";
};

export type DashboardTask = {
  id: string;
  bedsideRequestId: string;
  correlationId: string;
  title: string;
  zone: ZoneKey;
  priority: string;
  status: string;
  requestState: string;
  location: string;
  deviceLabel: string;
  deviceStatus: string;
  originalText: string;
  structuredSummary: string;
  structuredSignals: string[];
  aiSummaryLabel: string;
  aiSummary: string;
  safetyReason: string;
  nextAction: string;
  timestampLabel: string;
  timestampValue: string;
  auditItems: DashboardAuditItem[];
  announcementItems: DashboardAnnouncementItem[];
  bridgeItems: DashboardBridgeItem[];
  availableActions: DashboardTaskAction[];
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
  emptyState: {
    title: string;
    detail: string;
  } | null;
};
