import { sql } from "drizzle-orm";
import {
  boolean,
  integer,
  jsonb,
  pgEnum,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";

export const zoneEnum = pgEnum("zone", ["green", "amber", "red"]);
export const workflowRequestStateEnum = pgEnum("workflow_request_state", [
  "received",
  "nurse_notified",
  "confirmed",
  "in_progress",
  "staff_on_the_way",
  "completed",
  "escalated",
  "degraded",
]);
export const bedsideRequestStatusEnum = pgEnum("bedside_request_status", [
  "received",
  "classified",
  "routed",
  "closed",
]);
export const patientResponseClassEnum = pgEnum("patient_response_class", [
  "green_ack",
  "amber_escalation",
  "red_block",
  "downgraded",
]);
export const taskPriorityEnum = pgEnum("task_priority", [
  "p1_critical",
  "p2_urgent",
  "p3_routine",
  "p4_self_service",
]);
export const nurseTaskStatusEnum = pgEnum("nurse_task_status", [
  "new",
  "acknowledged",
  "in_progress",
  "escalated",
  "completed",
  "cancelled",
]);
export const bridgeDeliveryStatusEnum = pgEnum("bridge_delivery_status", [
  "pending",
  "sent",
  "delivered",
  "retrying",
  "failed",
]);
export const deviceStatusEnum = pgEnum("device_status", [
  "online",
  "degraded",
  "offline",
  "maintenance",
]);

export const organizations = pgTable(
  "organizations",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    code: text("code").notNull(),
    name: text("name").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => ({
    organizationsCodeUnique: uniqueIndex("organizations_code_uidx").on(
      table.code,
    ),
  }),
);

export const wards = pgTable(
  "wards",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    organizationId: uuid("organization_id")
      .notNull()
      .references(() => organizations.id, { onDelete: "cascade" }),
    code: text("code").notNull(),
    name: text("name").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => ({
    wardsOrganizationCodeUnique: uniqueIndex("wards_organization_code_uidx").on(
      table.organizationId,
      table.code,
    ),
  }),
);

export const rooms = pgTable(
  "rooms",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    wardId: uuid("ward_id")
      .notNull()
      .references(() => wards.id, { onDelete: "cascade" }),
    roomNumber: text("room_number").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => ({
    roomsWardNumberUnique: uniqueIndex("rooms_ward_number_uidx").on(
      table.wardId,
      table.roomNumber,
    ),
  }),
);

export const beds = pgTable(
  "beds",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    roomId: uuid("room_id")
      .notNull()
      .references(() => rooms.id, { onDelete: "cascade" }),
    bedLabel: text("bed_label").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => ({
    bedsRoomLabelUnique: uniqueIndex("beds_room_label_uidx").on(
      table.roomId,
      table.bedLabel,
    ),
  }),
);

export const devices = pgTable(
  "devices",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    bedId: uuid("bed_id")
      .notNull()
      .references(() => beds.id, { onDelete: "cascade" }),
    serialNumber: text("serial_number").notNull(),
    firmwareVersion: text("firmware_version"),
    status: deviceStatusEnum("status").default("online").notNull(),
    lastSeenAt: timestamp("last_seen_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => ({
    devicesSerialNumberUnique: uniqueIndex("devices_serial_number_uidx").on(
      table.serialNumber,
    ),
  }),
);

export const policyBoundaries = pgTable(
  "policy_boundaries",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    organizationId: uuid("organization_id")
      .notNull()
      .references(() => organizations.id, { onDelete: "cascade" }),
    translationEnabled: boolean("translation_enabled").default(true).notNull(),
    voiceInputEnabled: boolean("voice_input_enabled").default(false).notNull(),
    clarifierLimit: integer("clarifier_limit").default(1).notNull(),
    enabledLocales: text("enabled_locales")
      .array()
      .notNull()
      .default(sql`ARRAY['en-AU']::text[]`),
    enabledResponseClasses: text("enabled_response_classes")
      .array()
      .notNull()
      .default(
        sql`ARRAY[
          'REQUEST_RECEIVED',
          'NURSE_NOTIFIED',
          'REQUEST_CONFIRMED',
          'STAFF_ON_THE_WAY',
          'REQUEST_IN_PROGRESS',
          'REQUEST_COMPLETED',
          'INTERPRETER_REQUESTED',
          'EMERGENCY_ESCALATED',
          'DEGRADED_MODE',
          'REDIRECT_TO_STAFF',
          'REQUEST_NOT_UNDERSTOOD',
          'UNSUPPORTED_REQUEST'
        ]::text[]`,
      ),
    messageCatalogVersion: text("message_catalog_version")
      .default("nora-message-catalog@0.1.0")
      .notNull(),
    responseClassCatalogVersion: text("response_class_catalog_version")
      .default("nora-response-class-catalog@0.1.0")
      .notNull(),
    escalationMode: text("escalation_mode").default("nurse_visible").notNull(),
    integrationFallbackMode: text("integration_fallback_mode")
      .default("manual_export")
      .notNull(),
    policyVersion: text("policy_version").notNull(),
    brokerVersion: text("broker_version").notNull(),
    updatedByActorId: text("updated_by_actor_id"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => ({
    policyBoundariesOrganizationUnique: uniqueIndex(
      "policy_boundaries_organization_uidx",
    ).on(table.organizationId),
  }),
);

export const integrationAdapters = pgTable(
  "integration_adapters",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    organizationId: uuid("organization_id")
      .notNull()
      .references(() => organizations.id, { onDelete: "cascade" }),
    adapterKey: text("adapter_key").notNull(),
    displayName: text("display_name").notNull(),
    adapterType: text("adapter_type").notNull(),
    mode: text("mode").notNull(),
    enabled: boolean("enabled").default(false).notNull(),
    endpointUrl: text("endpoint_url"),
    secretStatus: text("secret_status").default("not_configured").notNull(),
    secretRef: text("secret_ref"),
    notes: text("notes"),
    updatedByActorId: text("updated_by_actor_id"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => ({
    integrationAdaptersOrganizationKeyUnique: uniqueIndex(
      "integration_adapters_organization_key_uidx",
    ).on(table.organizationId, table.adapterKey),
  }),
);

export const patientSessions = pgTable("patient_sessions", {
  id: uuid("id").defaultRandom().primaryKey(),
  bedId: uuid("bed_id")
    .notNull()
    .references(() => beds.id, { onDelete: "restrict" }),
  preferredLanguage: text("preferred_language").notNull().default("en"),
  startedAt: timestamp("started_at", { withTimezone: true })
    .defaultNow()
    .notNull(),
  endedAt: timestamp("ended_at", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true })
    .defaultNow()
    .notNull(),
});

export const bedsideRequests = pgTable(
  "bedside_requests",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    acceptedEventId: text("accepted_event_id").notNull(),
    correlationId: uuid("correlation_id").notNull(),
    bedId: uuid("bed_id")
      .notNull()
      .references(() => beds.id, { onDelete: "restrict" }),
    patientSessionId: uuid("patient_session_id").references(
      () => patientSessions.id,
      {
        onDelete: "set null",
      },
    ),
    source: text("source").notNull(),
    inputMode: text("input_mode").notNull(),
    locale: text("locale").notNull().default("en"),
    isEmergencyIntent: boolean("is_emergency_intent").default(false).notNull(),
    originalPatientWording: text("original_patient_wording").notNull(),
    structuredRequest: jsonb("structured_request").$type<
      Record<string, unknown> | null
    >(),
    requestState: workflowRequestStateEnum("request_state")
      .default("received")
      .notNull(),
    status: bedsideRequestStatusEnum("status").default("received").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => ({
    bedsideRequestsCorrelationUnique: uniqueIndex(
      "bedside_requests_correlation_uidx",
    ).on(table.correlationId),
    bedsideRequestsAcceptedEventUnique: uniqueIndex(
      "bedside_requests_accepted_event_uidx",
    ).on(table.acceptedEventId),
  }),
);

export const zoneDecisions = pgTable(
  "zone_decisions",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    bedsideRequestId: uuid("bedside_request_id")
      .notNull()
      .references(() => bedsideRequests.id, { onDelete: "cascade" }),
    zone: zoneEnum("zone").notNull(),
    blockedCategories: jsonb("blocked_categories")
      .$type<string[]>()
      .notNull()
      .default([]),
    safetyReason: text("safety_reason").notNull(),
    nurseVisibilityRequired: boolean("nurse_visibility_required")
      .default(true)
      .notNull(),
    emergencyPathRequired: boolean("emergency_path_required")
      .default(false)
      .notNull(),
    classifierTrace: jsonb("classifier_trace").$type<Record<string, unknown>>(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => ({
    zoneDecisionsRequestUnique: uniqueIndex("zone_decisions_request_uidx").on(
      table.bedsideRequestId,
    ),
  }),
);

export const patientResponseDecisions = pgTable(
  "patient_response_decisions",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    bedsideRequestId: uuid("bedside_request_id")
      .notNull()
      .references(() => bedsideRequests.id, { onDelete: "cascade" }),
    responseClass: patientResponseClassEnum("response_class").notNull(),
    publicResponseClass: text("public_response_class").notNull(),
    requestState: workflowRequestStateEnum("request_state")
      .default("received")
      .notNull(),
    templateKey: text("template_key").notNull(),
    approvedText: text("approved_text").notNull(),
    speechText: text("speech_text"),
    brokerDecision: text("broker_decision").notNull(),
    auditAction: text("audit_action"),
    nurseNotificationCreated: boolean("nurse_notification_created")
      .default(false)
      .notNull(),
    modelProposal: jsonb("model_proposal").$type<Record<string, unknown>>(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => ({
    patientResponseDecisionRequestUnique: uniqueIndex(
      "patient_response_decisions_request_uidx",
    ).on(table.bedsideRequestId),
  }),
);

export const patientAnnouncements = pgTable("patient_announcements", {
  id: uuid("id").defaultRandom().primaryKey(),
  bedsideRequestId: uuid("bedside_request_id")
    .notNull()
    .references(() => bedsideRequests.id, { onDelete: "cascade" }),
  requestState: workflowRequestStateEnum("request_state").notNull(),
  responseClass: text("response_class").notNull(),
  templateKey: text("template_key").notNull(),
  displayText: text("display_text").notNull(),
  speechText: text("speech_text"),
  emittedBy: text("emitted_by").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true })
    .defaultNow()
    .notNull(),
});

export const nurseTasks = pgTable("nurse_tasks", {
  id: uuid("id").defaultRandom().primaryKey(),
  bedsideRequestId: uuid("bedside_request_id")
    .notNull()
    .references(() => bedsideRequests.id, { onDelete: "cascade" }),
  wardId: uuid("ward_id")
    .notNull()
    .references(() => wards.id, { onDelete: "restrict" }),
  roomId: uuid("room_id")
    .notNull()
    .references(() => rooms.id, { onDelete: "restrict" }),
  bedId: uuid("bed_id")
    .notNull()
    .references(() => beds.id, { onDelete: "restrict" }),
  zone: zoneEnum("zone").notNull(),
  priority: taskPriorityEnum("priority").default("p3_routine").notNull(),
  status: nurseTaskStatusEnum("status").default("new").notNull(),
  taskTitle: text("task_title").notNull(),
  originalPatientWording: text("original_patient_wording").notNull(),
  aiAssistedSummary: text("ai_assisted_summary").notNull(),
  operationalSummary: text("operational_summary").notNull(),
  recommendedAction: text("recommended_action").notNull(),
  safetyReason: text("safety_reason").notNull(),
  escalationReason: text("escalation_reason"),
  createdAt: timestamp("created_at", { withTimezone: true })
    .defaultNow()
    .notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true })
    .defaultNow()
    .notNull(),
});

export const bridgeDeliveries = pgTable(
  "bridge_deliveries",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    nurseTaskId: uuid("nurse_task_id")
      .notNull()
      .references(() => nurseTasks.id, { onDelete: "cascade" }),
    commandType: text("command_type").notNull(),
    destination: text("destination").notNull(),
    idempotencyKey: text("idempotency_key").notNull(),
    deliveryStatus: bridgeDeliveryStatusEnum("delivery_status")
      .default("pending")
      .notNull(),
    payload: jsonb("payload").$type<Record<string, unknown>>().notNull(),
    attempts: integer("attempts").default(0).notNull(),
    lastAttemptAt: timestamp("last_attempt_at", { withTimezone: true }),
    deliveredAt: timestamp("delivered_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => ({
    bridgeDeliveriesIdempotencyUnique: uniqueIndex(
      "bridge_deliveries_idempotency_uidx",
    ).on(table.idempotencyKey),
  }),
);

export const auditEvents = pgTable("audit_events", {
  id: uuid("id").defaultRandom().primaryKey(),
  correlationId: uuid("correlation_id").notNull(),
  occurredAt: timestamp("occurred_at", { withTimezone: true })
    .defaultNow()
    .notNull(),
  actorType: text("actor_type").notNull(),
  actorId: text("actor_id"),
  resourceType: text("resource_type").notNull(),
  resourceId: text("resource_id").notNull(),
  action: text("action").notNull(),
  outcome: text("outcome").notNull(),
  summary: text("summary").notNull(),
  safetyImpact: text("safety_impact").notNull(),
  policyVersion: text("policy_version"),
  payload: jsonb("payload").$type<Record<string, unknown>>().notNull(),
  createdAt: timestamp("created_at", { withTimezone: true })
    .defaultNow()
    .notNull(),
});
