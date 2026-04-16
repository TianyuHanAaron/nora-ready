import { and, asc, desc, eq, inArray, sql } from "drizzle-orm";
import { drizzle } from "drizzle-orm/node-postgres";
import { Pool } from "pg";

import type { WorkflowAssessment } from "@nora/workflow";

import type {
  AdminConsoleSnapshot,
  AdminFacilityRow,
  AuditEventWrite,
  BedsideIngestResult,
  DashboardTaskView,
  DemoSeedSummary,
  DeviceBedsideInput,
  IntegrationAdapterView,
  MachineActor,
  NurseTaskFilters,
  NurseTaskView,
  OperatorActor,
  PolicyBoundaryView,
  UpdatePolicyBoundaryInput,
  UpsertIntegrationAdapterInput,
  UpsertPilotBedConfigInput,
} from "../domain/models.js";
import { AppError } from "../errors.js";
import * as schema from "./schema.js";

const DEMO_SEED = {
  organizationCode: "NORA-DEMO",
  organizationName: "NORA Demo Hospital",
  wardCode: "WARD-A",
  wardName: "Ward A",
  roomNumber: "401",
  bedLabel: "A",
  deviceSerialNumber: "NORA-DEMO-401-A",
};

const roleCapabilities: AdminConsoleSnapshot["roleCapabilities"] = [
  {
    role: "ward_manager",
    label: "Ward Manager",
    scope: "Ward-scoped bed and device configuration plus audit review.",
    permissions: ["tasks:read", "tasks:manage", "requests:read", "audit:read", "config:write"],
  },
  {
    role: "ops_admin",
    label: "Ops Admin",
    scope: "Organization-level pilot setup, policy boundaries, and facility configuration.",
    permissions: ["tasks:read", "tasks:manage", "requests:read", "audit:read", "config:read", "config:write"],
  },
  {
    role: "integration_admin",
    label: "Integration Admin",
    scope: "Adapter configuration and delivery troubleshooting only.",
    permissions: ["tasks:read", "audit:read", "config:read", "integration:manage"],
  },
  {
    role: "auditor",
    label: "Auditor",
    scope: "Read-only audit and configuration review.",
    permissions: ["audit:read", "config:read"],
  },
];

function assertExists<T>(value: T | undefined, message: string): T {
  if (!value) {
    throw new AppError(message, {
      statusCode: 500,
      code: "PERSISTENCE_INVARIANT_FAILED",
    });
  }

  return value;
}

function mapResponseClassToRecord(
  responseClass: WorkflowAssessment["patientResponse"]["responseClass"],
): "green_ack" | "amber_escalation" | "red_block" | "downgraded" {
  if (
    responseClass === "ACKNOWLEDGE_REQUEST" ||
    responseClass === "CONFIRM_TRANSLATION"
  ) {
    return "green_ack";
  }

  if (
    responseClass === "NOTIFY_NURSE" ||
    responseClass === "ASK_ONE_CLARIFIER"
  ) {
    return "amber_escalation";
  }

  if (responseClass === "DEGRADED_MODE") {
    return "downgraded";
  }

  return "red_block";
}

async function getExistingTaskResult(
  db: ReturnType<typeof drizzle<typeof schema>>,
  acceptedEventId: string,
): Promise<BedsideIngestResult | null> {
  const rows = await db
    .select({
      acceptedEventId: schema.bedsideRequests.acceptedEventId,
      bedsideRequestId: schema.bedsideRequests.id,
      nurseTaskId: schema.nurseTasks.id,
      zone: schema.nurseTasks.zone,
      priority: schema.nurseTasks.priority,
      responseClass: schema.patientResponseDecisions.responseClass,
      approvedText: schema.patientResponseDecisions.approvedText,
    })
    .from(schema.bedsideRequests)
    .innerJoin(
      schema.nurseTasks,
      eq(schema.nurseTasks.bedsideRequestId, schema.bedsideRequests.id),
    )
    .innerJoin(
      schema.patientResponseDecisions,
      eq(
        schema.patientResponseDecisions.bedsideRequestId,
        schema.bedsideRequests.id,
      ),
    )
    .where(eq(schema.bedsideRequests.acceptedEventId, acceptedEventId))
    .limit(1);

  const existing = rows[0];

  if (!existing) {
    return null;
  }

  return {
    acceptedEventId: existing.acceptedEventId,
    bedsideRequestId: existing.bedsideRequestId,
    nurseTaskId: existing.nurseTaskId,
    zone: existing.zone,
    priority: existing.priority,
    patientResponseClass: mapRecordToResponseClass(existing.responseClass),
    patientMessage: existing.approvedText,
    auditEventIds: [],
  };
}

function mapRecordToResponseClass(
  responseClass:
    | "green_ack"
    | "amber_escalation"
    | "red_block"
    | "downgraded",
): WorkflowAssessment["patientResponse"]["responseClass"] {
  if (responseClass === "green_ack") {
    return "ACKNOWLEDGE_REQUEST";
  }

  if (responseClass === "amber_escalation") {
    return "NOTIFY_NURSE";
  }

  if (responseClass === "downgraded") {
    return "DEGRADED_MODE";
  }

  return "REDIRECT_MEDICAL_QUESTION";
}

export type DatabaseGateway = {
  ping: () => Promise<boolean>;
  close: () => Promise<void>;
  seedDemoTenant: () => Promise<DemoSeedSummary>;
  listNurseTasks: (
    filters: NurseTaskFilters,
    actor: OperatorActor,
  ) => Promise<NurseTaskView[]>;
  listDashboardTasks: (
    filters: NurseTaskFilters,
    actor: OperatorActor,
  ) => Promise<DashboardTaskView[]>;
  getAdminConsoleSnapshot: (
    actor: OperatorActor,
  ) => Promise<AdminConsoleSnapshot>;
  upsertPilotBedConfig: (
    input: UpsertPilotBedConfigInput,
    actor: OperatorActor,
  ) => Promise<AdminFacilityRow>;
  upsertIntegrationAdapter: (
    input: UpsertIntegrationAdapterInput,
    actor: OperatorActor,
  ) => Promise<IntegrationAdapterView>;
  updatePolicyBoundary: (
    input: UpdatePolicyBoundaryInput,
    actor: OperatorActor,
    versions: {
      policyVersion: string;
      brokerVersion: string;
    },
  ) => Promise<PolicyBoundaryView>;
  persistWorkflowAssessment: (
    input: DeviceBedsideInput,
    actor: MachineActor,
    assessment: WorkflowAssessment,
  ) => Promise<BedsideIngestResult>;
  appendAuditEvent: (
    event: AuditEventWrite,
  ) => Promise<{ auditEventId: string }>;
};

export function createDatabaseGateway(connectionString: string): DatabaseGateway {
  const pool = new Pool({
    connectionString,
    max: 10,
  });

  const db = drizzle(pool, { schema });

  return {
    async ping() {
      await db.execute(sql`select 1`);
      return true;
    },

    async close() {
      await pool.end();
    },

    async seedDemoTenant() {
      const {
        organizationCode,
        wardCode,
        roomNumber,
        bedLabel,
        deviceSerialNumber,
      } = DEMO_SEED;

      await db.transaction(async (tx) => {
        let organization = (
          await tx
            .select({
              id: schema.organizations.id,
            })
            .from(schema.organizations)
            .where(eq(schema.organizations.code, DEMO_SEED.organizationCode))
            .limit(1)
        )[0];

        if (!organization) {
          organization = (
            await tx
              .insert(schema.organizations)
              .values({
                code: DEMO_SEED.organizationCode,
                name: DEMO_SEED.organizationName,
              })
              .returning({
                id: schema.organizations.id,
              })
          )[0];
        }

        const ensuredOrganization = assertExists(
          organization,
          "Failed to ensure organization seed state.",
        );

        let ward = (
          await tx
            .select({
              id: schema.wards.id,
            })
            .from(schema.wards)
            .where(
              and(
                eq(schema.wards.organizationId, ensuredOrganization.id),
                eq(schema.wards.code, DEMO_SEED.wardCode),
              ),
            )
            .limit(1)
        )[0];

        if (!ward) {
          ward = (
            await tx
              .insert(schema.wards)
              .values({
                organizationId: ensuredOrganization.id,
                code: DEMO_SEED.wardCode,
                name: DEMO_SEED.wardName,
              })
              .returning({
                id: schema.wards.id,
              })
          )[0];
        }

        const ensuredWard = assertExists(ward, "Failed to ensure ward seed state.");

        let room = (
          await tx
            .select({
              id: schema.rooms.id,
            })
            .from(schema.rooms)
            .where(
              and(
                eq(schema.rooms.wardId, ensuredWard.id),
                eq(schema.rooms.roomNumber, DEMO_SEED.roomNumber),
              ),
            )
            .limit(1)
        )[0];

        if (!room) {
          room = (
            await tx
              .insert(schema.rooms)
              .values({
                wardId: ensuredWard.id,
                roomNumber: DEMO_SEED.roomNumber,
              })
              .returning({
                id: schema.rooms.id,
              })
          )[0];
        }

        const ensuredRoom = assertExists(room, "Failed to ensure room seed state.");

        let bed = (
          await tx
            .select({
              id: schema.beds.id,
            })
            .from(schema.beds)
            .where(
              and(
                eq(schema.beds.roomId, ensuredRoom.id),
                eq(schema.beds.bedLabel, DEMO_SEED.bedLabel),
              ),
            )
            .limit(1)
        )[0];

        if (!bed) {
          bed = (
            await tx
              .insert(schema.beds)
              .values({
                roomId: ensuredRoom.id,
                bedLabel: DEMO_SEED.bedLabel,
              })
              .returning({
                id: schema.beds.id,
              })
          )[0];
        }

        const ensuredBed = assertExists(bed, "Failed to ensure bed seed state.");

        const device = (
          await tx
            .select({
              id: schema.devices.id,
            })
            .from(schema.devices)
            .where(eq(schema.devices.serialNumber, DEMO_SEED.deviceSerialNumber))
            .limit(1)
        )[0];

        if (!device) {
          await tx.insert(schema.devices).values({
            bedId: ensuredBed.id,
            serialNumber: DEMO_SEED.deviceSerialNumber,
            firmwareVersion: "demo-seed-0.2.0",
            status: "online",
          });
        }
      });

      return {
        organizationCode,
        wardCode,
        roomNumber,
        bedLabel,
        deviceSerialNumber,
        seededTaskCount: 0,
      };
    },

    async listNurseTasks(filters, actor) {
      const conditions = [eq(schema.organizations.code, actor.organizationCode)];

      if (actor.wardCode) {
        conditions.push(eq(schema.wards.code, actor.wardCode));
      }

      if (filters.wardCode) {
        conditions.push(eq(schema.wards.code, filters.wardCode));
      }

      if (filters.zone) {
        conditions.push(eq(schema.nurseTasks.zone, filters.zone));
      }

      if (filters.status) {
        conditions.push(eq(schema.nurseTasks.status, filters.status));
      }

      const rows = await db
        .select({
          id: schema.nurseTasks.id,
          correlationId: schema.bedsideRequests.correlationId,
          organizationCode: schema.organizations.code,
          organizationName: schema.organizations.name,
          wardCode: schema.wards.code,
          wardName: schema.wards.name,
          roomNumber: schema.rooms.roomNumber,
          bedLabel: schema.beds.bedLabel,
          zone: schema.nurseTasks.zone,
          priority: schema.nurseTasks.priority,
          status: schema.nurseTasks.status,
          taskTitle: schema.nurseTasks.taskTitle,
          originalPatientWording: schema.nurseTasks.originalPatientWording,
          aiAssistedSummary: schema.nurseTasks.aiAssistedSummary,
          recommendedAction: schema.nurseTasks.recommendedAction,
          safetyReason: schema.nurseTasks.safetyReason,
          createdAt: schema.nurseTasks.createdAt,
        })
        .from(schema.nurseTasks)
        .innerJoin(
          schema.bedsideRequests,
          eq(schema.nurseTasks.bedsideRequestId, schema.bedsideRequests.id),
        )
        .innerJoin(schema.wards, eq(schema.nurseTasks.wardId, schema.wards.id))
        .innerJoin(schema.rooms, eq(schema.nurseTasks.roomId, schema.rooms.id))
        .innerJoin(schema.beds, eq(schema.nurseTasks.bedId, schema.beds.id))
        .innerJoin(
          schema.organizations,
          eq(schema.wards.organizationId, schema.organizations.id),
        )
        .where(and(...conditions))
        .orderBy(desc(schema.nurseTasks.createdAt))
        .limit(filters.limit);

      return rows.map((row) => ({
        id: row.id,
        correlationId: row.correlationId,
        organizationCode: row.organizationCode,
        organizationName: row.organizationName,
        wardCode: row.wardCode,
        wardName: row.wardName,
        roomNumber: row.roomNumber,
        bedLabel: row.bedLabel,
        zone: row.zone,
        priority: row.priority,
        status: row.status,
        taskTitle: row.taskTitle,
        originalPatientWording: row.originalPatientWording,
        aiAssistedSummary: row.aiAssistedSummary,
        recommendedAction: row.recommendedAction,
        safetyReason: row.safetyReason,
        createdAt: row.createdAt.toISOString(),
      }));
    },

    async listDashboardTasks(this: DatabaseGateway, filters, actor) {
      const taskRows = await this.listNurseTasks(filters, actor);

      if (taskRows.length === 0) {
        return [];
      }

      const taskIds = taskRows.map((task) => task.id);
      const correlationIds = taskRows.map((task) => task.correlationId);

      const deliveryRows = await db
        .select({
          id: schema.bridgeDeliveries.id,
          nurseTaskId: schema.bridgeDeliveries.nurseTaskId,
          commandType: schema.bridgeDeliveries.commandType,
          destination: schema.bridgeDeliveries.destination,
          deliveryStatus: schema.bridgeDeliveries.deliveryStatus,
          attempts: schema.bridgeDeliveries.attempts,
          lastAttemptAt: schema.bridgeDeliveries.lastAttemptAt,
          deliveredAt: schema.bridgeDeliveries.deliveredAt,
          createdAt: schema.bridgeDeliveries.createdAt,
        })
        .from(schema.bridgeDeliveries)
        .where(inArray(schema.bridgeDeliveries.nurseTaskId, taskIds))
        .orderBy(desc(schema.bridgeDeliveries.createdAt));

      const auditRows = await db
        .select({
          id: schema.auditEvents.id,
          correlationId: schema.auditEvents.correlationId,
          occurredAt: schema.auditEvents.occurredAt,
          actorType: schema.auditEvents.actorType,
          actorId: schema.auditEvents.actorId,
          resourceType: schema.auditEvents.resourceType,
          resourceId: schema.auditEvents.resourceId,
          action: schema.auditEvents.action,
          outcome: schema.auditEvents.outcome,
          summary: schema.auditEvents.summary,
          safetyImpact: schema.auditEvents.safetyImpact,
          policyVersion: schema.auditEvents.policyVersion,
        })
        .from(schema.auditEvents)
        .where(inArray(schema.auditEvents.correlationId, correlationIds))
        .orderBy(asc(schema.auditEvents.occurredAt));

      const deliveriesByTaskId = new Map<
        string,
        DashboardTaskView["bridgeDeliveries"]
      >();

      for (const delivery of deliveryRows) {
        const items = deliveriesByTaskId.get(delivery.nurseTaskId) ?? [];
        items.push({
          id: delivery.id,
          commandType: delivery.commandType,
          destination: delivery.destination,
          deliveryStatus: delivery.deliveryStatus,
          attempts: delivery.attempts,
          lastAttemptAt: delivery.lastAttemptAt?.toISOString() ?? null,
          deliveredAt: delivery.deliveredAt?.toISOString() ?? null,
          createdAt: delivery.createdAt.toISOString(),
        });
        deliveriesByTaskId.set(delivery.nurseTaskId, items);
      }

      const auditsByCorrelationId = new Map<
        string,
        DashboardTaskView["auditEvents"]
      >();

      for (const audit of auditRows) {
        const correlationId = audit.correlationId;
        const items = auditsByCorrelationId.get(correlationId) ?? [];
        items.push({
          id: audit.id,
          occurredAt: audit.occurredAt.toISOString(),
          actorType: audit.actorType,
          actorId: audit.actorId,
          resourceType: audit.resourceType,
          resourceId: audit.resourceId,
          action: audit.action,
          outcome: audit.outcome,
          summary: audit.summary,
          safetyImpact: audit.safetyImpact,
          policyVersion: audit.policyVersion,
        });
        auditsByCorrelationId.set(correlationId, items);
      }

      return taskRows.map((task) => ({
        ...task,
        bridgeDeliveries: deliveriesByTaskId.get(task.id) ?? [],
        auditEvents: auditsByCorrelationId.get(task.correlationId) ?? [],
      }));
    },

    async getAdminConsoleSnapshot(actor) {
      const facilityConditions = [eq(schema.organizations.code, actor.organizationCode)];

      if (actor.wardCode) {
        facilityConditions.push(eq(schema.wards.code, actor.wardCode));
      }

      const facilityRows = await db
        .select({
          bedId: schema.beds.id,
          organizationCode: schema.organizations.code,
          organizationName: schema.organizations.name,
          wardCode: schema.wards.code,
          wardName: schema.wards.name,
          roomNumber: schema.rooms.roomNumber,
          bedLabel: schema.beds.bedLabel,
          deviceSerialNumber: schema.devices.serialNumber,
          deviceStatus: schema.devices.status,
          firmwareVersion: schema.devices.firmwareVersion,
          lastSeenAt: schema.devices.lastSeenAt,
        })
        .from(schema.beds)
        .innerJoin(schema.rooms, eq(schema.beds.roomId, schema.rooms.id))
        .innerJoin(schema.wards, eq(schema.rooms.wardId, schema.wards.id))
        .innerJoin(
          schema.organizations,
          eq(schema.wards.organizationId, schema.organizations.id),
        )
        .leftJoin(schema.devices, eq(schema.devices.bedId, schema.beds.id))
        .where(and(...facilityConditions))
        .orderBy(
          asc(schema.wards.code),
          asc(schema.rooms.roomNumber),
          asc(schema.beds.bedLabel),
        );

      const integrationRows = await db
        .select({
          id: schema.integrationAdapters.id,
          organizationCode: schema.organizations.code,
          adapterKey: schema.integrationAdapters.adapterKey,
          displayName: schema.integrationAdapters.displayName,
          adapterType: schema.integrationAdapters.adapterType,
          mode: schema.integrationAdapters.mode,
          enabled: schema.integrationAdapters.enabled,
          endpointUrl: schema.integrationAdapters.endpointUrl,
          secretStatus: schema.integrationAdapters.secretStatus,
          secretRef: schema.integrationAdapters.secretRef,
          notes: schema.integrationAdapters.notes,
          updatedAt: schema.integrationAdapters.updatedAt,
          updatedByActorId: schema.integrationAdapters.updatedByActorId,
        })
        .from(schema.integrationAdapters)
        .innerJoin(
          schema.organizations,
          eq(schema.integrationAdapters.organizationId, schema.organizations.id),
        )
        .where(eq(schema.organizations.code, actor.organizationCode))
        .orderBy(asc(schema.integrationAdapters.adapterKey));

      const policyBoundaryRow = (
        await db
          .select({
            organizationCode: schema.organizations.code,
            translationEnabled: schema.policyBoundaries.translationEnabled,
            voiceInputEnabled: schema.policyBoundaries.voiceInputEnabled,
            clarifierLimit: schema.policyBoundaries.clarifierLimit,
            escalationMode: schema.policyBoundaries.escalationMode,
            integrationFallbackMode: schema.policyBoundaries.integrationFallbackMode,
            policyVersion: schema.policyBoundaries.policyVersion,
            brokerVersion: schema.policyBoundaries.brokerVersion,
            updatedAt: schema.policyBoundaries.updatedAt,
            updatedByActorId: schema.policyBoundaries.updatedByActorId,
          })
          .from(schema.policyBoundaries)
          .innerJoin(
            schema.organizations,
            eq(schema.policyBoundaries.organizationId, schema.organizations.id),
          )
          .where(eq(schema.organizations.code, actor.organizationCode))
          .limit(1)
      )[0];

      const auditConditions = [
        inArray(schema.auditEvents.resourceType, [
          "device_assignment",
          "integration_adapter",
          "policy_boundary",
        ]),
        sql<boolean>`${schema.auditEvents.payload} ->> 'organizationCode' = ${actor.organizationCode}`,
      ];

      if (actor.wardCode) {
        auditConditions.push(
          sql<boolean>`${schema.auditEvents.payload} ->> 'wardCode' = ${actor.wardCode}`,
        );
      }

      const auditRows = await db
        .select({
          id: schema.auditEvents.id,
          occurredAt: schema.auditEvents.occurredAt,
          actorType: schema.auditEvents.actorType,
          actorId: schema.auditEvents.actorId,
          resourceType: schema.auditEvents.resourceType,
          resourceId: schema.auditEvents.resourceId,
          action: schema.auditEvents.action,
          outcome: schema.auditEvents.outcome,
          summary: schema.auditEvents.summary,
          safetyImpact: schema.auditEvents.safetyImpact,
          policyVersion: schema.auditEvents.policyVersion,
        })
        .from(schema.auditEvents)
        .where(and(...auditConditions))
        .orderBy(desc(schema.auditEvents.occurredAt))
        .limit(12);

      return {
        facilities: facilityRows.map((row) => ({
          bedId: row.bedId,
          organizationCode: row.organizationCode,
          organizationName: row.organizationName,
          wardCode: row.wardCode,
          wardName: row.wardName,
          roomNumber: row.roomNumber,
          bedLabel: row.bedLabel,
          deviceSerialNumber: row.deviceSerialNumber ?? null,
          deviceStatus: row.deviceStatus ?? "unassigned",
          firmwareVersion: row.firmwareVersion ?? null,
          lastSeenAt: row.lastSeenAt?.toISOString() ?? null,
        })),
        integrations: integrationRows.map((row) => ({
          id: row.id,
          organizationCode: row.organizationCode,
          adapterKey: row.adapterKey,
          displayName: row.displayName,
          adapterType: row.adapterType,
          mode: row.mode as IntegrationAdapterView["mode"],
          enabled: row.enabled,
          endpointUrl: row.endpointUrl ?? null,
          secretStatus: row.secretStatus as IntegrationAdapterView["secretStatus"],
          secretRef: row.secretRef ?? null,
          notes: row.notes ?? null,
          updatedAt: row.updatedAt.toISOString(),
          updatedByActorId: row.updatedByActorId ?? null,
        })),
        policyBoundary: policyBoundaryRow
          ? {
              organizationCode: policyBoundaryRow.organizationCode,
              translationEnabled: policyBoundaryRow.translationEnabled,
              voiceInputEnabled: policyBoundaryRow.voiceInputEnabled,
              clarifierLimit: policyBoundaryRow.clarifierLimit,
              escalationMode: policyBoundaryRow.escalationMode as PolicyBoundaryView["escalationMode"],
              integrationFallbackMode:
                policyBoundaryRow.integrationFallbackMode as PolicyBoundaryView["integrationFallbackMode"],
              policyVersion: policyBoundaryRow.policyVersion,
              brokerVersion: policyBoundaryRow.brokerVersion,
              updatedAt: policyBoundaryRow.updatedAt.toISOString(),
              updatedByActorId: policyBoundaryRow.updatedByActorId ?? null,
            }
          : null,
        recentConfigChanges: auditRows.map((row) => ({
          id: row.id,
          occurredAt: row.occurredAt.toISOString(),
          actorType: row.actorType,
          actorId: row.actorId,
          resourceType: row.resourceType,
          resourceId: row.resourceId,
          action: row.action,
          outcome: row.outcome,
          summary: row.summary,
          safetyImpact: row.safetyImpact,
          policyVersion: row.policyVersion,
        })),
        roleCapabilities,
      };
    },

    async upsertPilotBedConfig(input, actor) {
      if (input.organizationCode !== actor.organizationCode) {
        throw new AppError("Operator cannot change another organization", {
          statusCode: 403,
          code: "ADMIN_SCOPE_DENIED",
        });
      }

      if (actor.wardCode && actor.wardCode !== input.wardCode) {
        throw new AppError("Ward-scoped operator cannot change another ward", {
          statusCode: 403,
          code: "ADMIN_SCOPE_DENIED",
        });
      }

      return db.transaction(async (tx) => {
        let organization = (
          await tx
            .select({
              id: schema.organizations.id,
            })
            .from(schema.organizations)
            .where(eq(schema.organizations.code, input.organizationCode))
            .limit(1)
        )[0];

        if (!organization) {
          organization = (
            await tx
              .insert(schema.organizations)
              .values({
                code: input.organizationCode,
                name: input.organizationName,
              })
              .returning({
                id: schema.organizations.id,
              })
          )[0];
        } else {
          await tx
            .update(schema.organizations)
            .set({
              name: input.organizationName,
              updatedAt: new Date(),
            })
            .where(eq(schema.organizations.id, organization.id));
        }

        const ensuredOrganization = assertExists(
          organization,
          "Failed to ensure organization for admin configuration.",
        );

        let ward = (
          await tx
            .select({
              id: schema.wards.id,
            })
            .from(schema.wards)
            .where(
              and(
                eq(schema.wards.organizationId, ensuredOrganization.id),
                eq(schema.wards.code, input.wardCode),
              ),
            )
            .limit(1)
        )[0];

        if (!ward) {
          ward = (
            await tx
              .insert(schema.wards)
              .values({
                organizationId: ensuredOrganization.id,
                code: input.wardCode,
                name: input.wardName,
              })
              .returning({
                id: schema.wards.id,
              })
          )[0];
        } else {
          await tx
            .update(schema.wards)
            .set({
              name: input.wardName,
              updatedAt: new Date(),
            })
            .where(eq(schema.wards.id, ward.id));
        }

        const ensuredWard = assertExists(
          ward,
          "Failed to ensure ward for admin configuration.",
        );

        let room = (
          await tx
            .select({
              id: schema.rooms.id,
            })
            .from(schema.rooms)
            .where(
              and(
                eq(schema.rooms.wardId, ensuredWard.id),
                eq(schema.rooms.roomNumber, input.roomNumber),
              ),
            )
            .limit(1)
        )[0];

        if (!room) {
          room = (
            await tx
              .insert(schema.rooms)
              .values({
                wardId: ensuredWard.id,
                roomNumber: input.roomNumber,
              })
              .returning({
                id: schema.rooms.id,
              })
          )[0];
        }

        const ensuredRoom = assertExists(
          room,
          "Failed to ensure room for admin configuration.",
        );

        let bed = (
          await tx
            .select({
              id: schema.beds.id,
            })
            .from(schema.beds)
            .where(
              and(
                eq(schema.beds.roomId, ensuredRoom.id),
                eq(schema.beds.bedLabel, input.bedLabel),
              ),
            )
            .limit(1)
        )[0];

        if (!bed) {
          bed = (
            await tx
              .insert(schema.beds)
              .values({
                roomId: ensuredRoom.id,
                bedLabel: input.bedLabel,
              })
              .returning({
                id: schema.beds.id,
              })
          )[0];
        }

        const ensuredBed = assertExists(
          bed,
          "Failed to ensure bed for admin configuration.",
        );

        const existingDevice = (
          await tx
            .select({
              id: schema.devices.id,
            })
            .from(schema.devices)
            .where(eq(schema.devices.serialNumber, input.deviceSerialNumber))
            .limit(1)
        )[0];

        if (!existingDevice) {
          await tx.insert(schema.devices).values({
            bedId: ensuredBed.id,
            serialNumber: input.deviceSerialNumber,
            firmwareVersion: input.firmwareVersion ?? null,
            status: input.deviceStatus ?? "online",
          });
        } else {
          await tx
            .update(schema.devices)
            .set({
              bedId: ensuredBed.id,
              firmwareVersion: input.firmwareVersion ?? null,
              status: input.deviceStatus ?? "online",
              updatedAt: new Date(),
            })
            .where(eq(schema.devices.id, existingDevice.id));
        }

        const row = (
          await tx
            .select({
              bedId: schema.beds.id,
              organizationCode: schema.organizations.code,
              organizationName: schema.organizations.name,
              wardCode: schema.wards.code,
              wardName: schema.wards.name,
              roomNumber: schema.rooms.roomNumber,
              bedLabel: schema.beds.bedLabel,
              deviceSerialNumber: schema.devices.serialNumber,
              deviceStatus: schema.devices.status,
              firmwareVersion: schema.devices.firmwareVersion,
              lastSeenAt: schema.devices.lastSeenAt,
            })
            .from(schema.beds)
            .innerJoin(schema.rooms, eq(schema.beds.roomId, schema.rooms.id))
            .innerJoin(schema.wards, eq(schema.rooms.wardId, schema.wards.id))
            .innerJoin(
              schema.organizations,
              eq(schema.wards.organizationId, schema.organizations.id),
            )
            .leftJoin(schema.devices, eq(schema.devices.bedId, schema.beds.id))
            .where(eq(schema.beds.id, ensuredBed.id))
            .limit(1)
        )[0];

        const ensuredRow = assertExists(
          row,
          "Failed to load configured bed after update.",
        );

        return {
          bedId: ensuredRow.bedId,
          organizationCode: ensuredRow.organizationCode,
          organizationName: ensuredRow.organizationName,
          wardCode: ensuredRow.wardCode,
          wardName: ensuredRow.wardName,
          roomNumber: ensuredRow.roomNumber,
          bedLabel: ensuredRow.bedLabel,
          deviceSerialNumber: ensuredRow.deviceSerialNumber ?? null,
          deviceStatus: ensuredRow.deviceStatus ?? "unassigned",
          firmwareVersion: ensuredRow.firmwareVersion ?? null,
          lastSeenAt: ensuredRow.lastSeenAt?.toISOString() ?? null,
        };
      });
    },

    async upsertIntegrationAdapter(input, actor) {
      if (input.organizationCode !== actor.organizationCode) {
        throw new AppError("Operator cannot change another organization", {
          statusCode: 403,
          code: "ADMIN_SCOPE_DENIED",
        });
      }

      const organization = (
        await db
          .select({
            id: schema.organizations.id,
            code: schema.organizations.code,
          })
          .from(schema.organizations)
          .where(eq(schema.organizations.code, input.organizationCode))
          .limit(1)
      )[0];

      const ensuredOrganization = assertExists(
        organization,
        "Organization must exist before adapter configuration.",
      );

      const existing = (
        await db
          .select({
            id: schema.integrationAdapters.id,
          })
          .from(schema.integrationAdapters)
          .where(
            and(
              eq(schema.integrationAdapters.organizationId, ensuredOrganization.id),
              eq(schema.integrationAdapters.adapterKey, input.adapterKey),
            ),
          )
          .limit(1)
      )[0];

      if (!existing) {
        await db.insert(schema.integrationAdapters).values({
          organizationId: ensuredOrganization.id,
          adapterKey: input.adapterKey,
          displayName: input.displayName,
          adapterType: input.adapterType,
          mode: input.mode,
          enabled: input.enabled,
          endpointUrl: input.endpointUrl ?? null,
          secretStatus: input.secretRef ? "external_secret_ref" : "not_configured",
          secretRef: input.secretRef ?? null,
          notes: input.notes ?? null,
          updatedByActorId: actor.actorId,
        });
      } else {
        await db
          .update(schema.integrationAdapters)
          .set({
            displayName: input.displayName,
            adapterType: input.adapterType,
            mode: input.mode,
            enabled: input.enabled,
            endpointUrl: input.endpointUrl ?? null,
            secretStatus: input.secretRef ? "external_secret_ref" : "not_configured",
            secretRef: input.secretRef ?? null,
            notes: input.notes ?? null,
            updatedByActorId: actor.actorId,
            updatedAt: new Date(),
          })
          .where(eq(schema.integrationAdapters.id, existing.id));
      }

      const row = (
        await db
          .select({
            id: schema.integrationAdapters.id,
            organizationCode: schema.organizations.code,
            adapterKey: schema.integrationAdapters.adapterKey,
            displayName: schema.integrationAdapters.displayName,
            adapterType: schema.integrationAdapters.adapterType,
            mode: schema.integrationAdapters.mode,
            enabled: schema.integrationAdapters.enabled,
            endpointUrl: schema.integrationAdapters.endpointUrl,
            secretStatus: schema.integrationAdapters.secretStatus,
            secretRef: schema.integrationAdapters.secretRef,
            notes: schema.integrationAdapters.notes,
            updatedAt: schema.integrationAdapters.updatedAt,
            updatedByActorId: schema.integrationAdapters.updatedByActorId,
          })
          .from(schema.integrationAdapters)
          .innerJoin(
            schema.organizations,
            eq(schema.integrationAdapters.organizationId, schema.organizations.id),
          )
          .where(
            and(
              eq(schema.organizations.code, input.organizationCode),
              eq(schema.integrationAdapters.adapterKey, input.adapterKey),
            ),
          )
          .limit(1)
      )[0];

      const ensuredRow = assertExists(
        row,
        "Failed to load integration adapter after update.",
      );

      return {
        id: ensuredRow.id,
        organizationCode: ensuredRow.organizationCode,
        adapterKey: ensuredRow.adapterKey,
        displayName: ensuredRow.displayName,
        adapterType: ensuredRow.adapterType,
        mode: ensuredRow.mode as IntegrationAdapterView["mode"],
        enabled: ensuredRow.enabled,
        endpointUrl: ensuredRow.endpointUrl ?? null,
        secretStatus: ensuredRow.secretStatus as IntegrationAdapterView["secretStatus"],
        secretRef: ensuredRow.secretRef ?? null,
        notes: ensuredRow.notes ?? null,
        updatedAt: ensuredRow.updatedAt.toISOString(),
        updatedByActorId: ensuredRow.updatedByActorId ?? null,
      };
    },

    async updatePolicyBoundary(input, actor, versions) {
      if (input.organizationCode !== actor.organizationCode) {
        throw new AppError("Operator cannot change another organization", {
          statusCode: 403,
          code: "ADMIN_SCOPE_DENIED",
        });
      }

      if (![0, 1].includes(input.clarifierLimit)) {
        throw new AppError("Clarifier limit must remain within pilot-safe bounds", {
          statusCode: 422,
          code: "INVALID_POLICY_BOUNDARY",
        });
      }

      const organization = (
        await db
          .select({
            id: schema.organizations.id,
            code: schema.organizations.code,
          })
          .from(schema.organizations)
          .where(eq(schema.organizations.code, input.organizationCode))
          .limit(1)
      )[0];

      const ensuredOrganization = assertExists(
        organization,
        "Organization must exist before policy boundary update.",
      );

      const existing = (
        await db
          .select({
            id: schema.policyBoundaries.id,
          })
          .from(schema.policyBoundaries)
          .where(eq(schema.policyBoundaries.organizationId, ensuredOrganization.id))
          .limit(1)
      )[0];

      if (!existing) {
        await db.insert(schema.policyBoundaries).values({
          organizationId: ensuredOrganization.id,
          translationEnabled: input.translationEnabled,
          voiceInputEnabled: input.voiceInputEnabled,
          clarifierLimit: input.clarifierLimit,
          escalationMode: "nurse_visible",
          integrationFallbackMode: input.integrationFallbackMode,
          policyVersion: versions.policyVersion,
          brokerVersion: versions.brokerVersion,
          updatedByActorId: actor.actorId,
        });
      } else {
        await db
          .update(schema.policyBoundaries)
          .set({
            translationEnabled: input.translationEnabled,
            voiceInputEnabled: input.voiceInputEnabled,
            clarifierLimit: input.clarifierLimit,
            escalationMode: "nurse_visible",
            integrationFallbackMode: input.integrationFallbackMode,
            policyVersion: versions.policyVersion,
            brokerVersion: versions.brokerVersion,
            updatedByActorId: actor.actorId,
            updatedAt: new Date(),
          })
          .where(eq(schema.policyBoundaries.id, existing.id));
      }

      const row = (
        await db
          .select({
            organizationCode: schema.organizations.code,
            translationEnabled: schema.policyBoundaries.translationEnabled,
            voiceInputEnabled: schema.policyBoundaries.voiceInputEnabled,
            clarifierLimit: schema.policyBoundaries.clarifierLimit,
            escalationMode: schema.policyBoundaries.escalationMode,
            integrationFallbackMode: schema.policyBoundaries.integrationFallbackMode,
            policyVersion: schema.policyBoundaries.policyVersion,
            brokerVersion: schema.policyBoundaries.brokerVersion,
            updatedAt: schema.policyBoundaries.updatedAt,
            updatedByActorId: schema.policyBoundaries.updatedByActorId,
          })
          .from(schema.policyBoundaries)
          .innerJoin(
            schema.organizations,
            eq(schema.policyBoundaries.organizationId, schema.organizations.id),
          )
          .where(eq(schema.organizations.code, input.organizationCode))
          .limit(1)
      )[0];

      const ensuredRow = assertExists(
        row,
        "Failed to load policy boundary after update.",
      );

      return {
        organizationCode: ensuredRow.organizationCode,
        translationEnabled: ensuredRow.translationEnabled,
        voiceInputEnabled: ensuredRow.voiceInputEnabled,
        clarifierLimit: ensuredRow.clarifierLimit,
        escalationMode: ensuredRow.escalationMode as PolicyBoundaryView["escalationMode"],
        integrationFallbackMode:
          ensuredRow.integrationFallbackMode as PolicyBoundaryView["integrationFallbackMode"],
        policyVersion: ensuredRow.policyVersion,
        brokerVersion: ensuredRow.brokerVersion,
        updatedAt: ensuredRow.updatedAt.toISOString(),
        updatedByActorId: ensuredRow.updatedByActorId ?? null,
      };
    },

    async persistWorkflowAssessment(input, actor, assessment) {
      const existing = await getExistingTaskResult(db, input.eventId);

      if (existing) {
        return existing;
      }

      return db.transaction(async (tx) => {
        const deviceRows = await tx
          .select({
            organizationId: schema.organizations.id,
            organizationCode: schema.organizations.code,
            wardId: schema.wards.id,
            wardCode: schema.wards.code,
            roomId: schema.rooms.id,
            roomNumber: schema.rooms.roomNumber,
            bedId: schema.beds.id,
            bedLabel: schema.beds.bedLabel,
          })
          .from(schema.devices)
          .innerJoin(schema.beds, eq(schema.devices.bedId, schema.beds.id))
          .innerJoin(schema.rooms, eq(schema.beds.roomId, schema.rooms.id))
          .innerJoin(schema.wards, eq(schema.rooms.wardId, schema.wards.id))
          .innerJoin(
            schema.organizations,
            eq(schema.wards.organizationId, schema.organizations.id),
          )
          .where(eq(schema.devices.serialNumber, input.deviceSerialNumber))
          .limit(1);

        const deviceMapping = deviceRows[0];

        if (!deviceMapping) {
          throw new AppError("Device is not registered to a bed mapping", {
            statusCode: 422,
            code: "UNKNOWN_DEVICE",
          });
        }

        const bedsideRequest = (
          await tx
            .insert(schema.bedsideRequests)
            .values({
              acceptedEventId: input.eventId,
              correlationId: input.correlationId,
              bedId: deviceMapping.bedId,
              source: input.source,
              inputMode: input.inputMode,
              locale: input.locale,
              isEmergencyIntent: input.isEmergencyIntent,
              originalPatientWording: assessment.structuredRequest.originalText,
              structuredRequest: {
                structuredRequestId: assessment.structuredRequest.structuredRequestId,
                utteranceId: input.eventId,
                correlationId: input.correlationId,
                originalText: assessment.structuredRequest.originalText,
                normalizedSummary: assessment.structuredRequest.normalizedSummary,
                requestCategory: assessment.structuredRequest.requestCategory,
                patientNeed: assessment.structuredRequest.patientNeed,
                clinicalConcern: assessment.structuredRequest.clinicalConcern,
                requiresNurseVisibility:
                  assessment.structuredRequest.requiresNurseVisibility,
                extractedSignals: assessment.structuredRequest.extractedSignals,
                language: assessment.structuredRequest.language,
                confidence: assessment.structuredRequest.confidence,
              },
              status: "routed",
            })
            .returning({
              id: schema.bedsideRequests.id,
            })
        )[0];

        const ensuredBedsideRequest = assertExists(
          bedsideRequest,
          "Failed to create bedside request.",
        );

        const zoneDecision = (
          await tx
            .insert(schema.zoneDecisions)
            .values({
              bedsideRequestId: ensuredBedsideRequest.id,
              zone: assessment.zoneDecision.zone,
              blockedCategories: assessment.zoneDecision.blockedCategories,
              safetyReason: assessment.zoneDecision.reasons.join(" | "),
              nurseVisibilityRequired:
                assessment.zoneDecision.nurseVisibilityRequired,
              emergencyPathRequired:
                assessment.zoneDecision.emergencyPathRequired,
              classifierTrace: {
                zoneDecisionId: assessment.zoneDecision.zoneDecisionId,
                requestCategory: assessment.structuredRequest.requestCategory,
                confidence: assessment.zoneDecision.confidence,
                reasons: assessment.zoneDecision.reasons,
                decidedBy: assessment.zoneDecision.decidedBy,
              },
            })
            .returning({
              id: schema.zoneDecisions.id,
            })
        )[0];

        const ensuredZoneDecision = assertExists(
          zoneDecision,
          "Failed to create zone decision.",
        );

        const patientResponseDecision = (
          await tx
            .insert(schema.patientResponseDecisions)
            .values({
              bedsideRequestId: ensuredBedsideRequest.id,
              responseClass: mapResponseClassToRecord(
                assessment.patientResponse.responseClass,
              ),
              approvedText: assessment.patientResponse.approvedText,
              brokerDecision: assessment.patientResponse.brokerDecision,
              nurseNotificationCreated:
                assessment.patientResponse.nurseNotificationCreated,
              modelProposal: {
                responseDecisionId:
                  assessment.patientResponse.responseDecisionId,
                responseClass: assessment.patientResponse.responseClass,
                blockedCandidateText:
                  assessment.patientResponse.blockedCandidateText ?? null,
              },
            })
            .returning({
              id: schema.patientResponseDecisions.id,
            })
        )[0];

        const ensuredPatientResponseDecision = assertExists(
          patientResponseDecision,
          "Failed to create patient response decision.",
        );

        const nurseTask = (
          await tx
            .insert(schema.nurseTasks)
            .values({
              bedsideRequestId: ensuredBedsideRequest.id,
              wardId: deviceMapping.wardId,
              roomId: deviceMapping.roomId,
              bedId: deviceMapping.bedId,
              zone: assessment.zoneDecision.zone,
              priority: assessment.nurseTask.priority,
              status: "new",
              taskTitle: assessment.nurseTask.taskTitle,
              originalPatientWording: assessment.nurseTask.originalPatientWording,
              aiAssistedSummary: assessment.nurseTask.aiAssistedSummary,
              operationalSummary: assessment.nurseTask.operationalSummary,
              recommendedAction: assessment.nurseTask.recommendedAction,
              safetyReason: assessment.nurseTask.safetyReason,
              escalationReason: assessment.nurseTask.escalationReason ?? null,
            })
            .returning({
              id: schema.nurseTasks.id,
            })
        )[0];

        const ensuredNurseTask = assertExists(
          nurseTask,
          "Failed to create nurse task.",
        );

        const auditValues: Array<typeof schema.auditEvents.$inferInsert> = [
          {
            correlationId: input.correlationId,
            occurredAt: new Date(input.occurredAt),
            actorType: actor.actorType,
            actorId: actor.actorId,
            resourceType: "bedside_request",
            resourceId: ensuredBedsideRequest.id,
            action: "input_captured",
            outcome: "success",
            summary: "Bedside request captured from registered device.",
            safetyImpact: assessment.zoneDecision.zone,
            policyVersion: assessment.zoneDecision.decidedBy.policyVersion,
            payload: {
              deviceSerialNumber: input.deviceSerialNumber,
              inputMode: input.inputMode,
              locale: input.locale,
            },
          },
          {
            correlationId: input.correlationId,
            occurredAt: new Date(input.occurredAt),
            actorType: "system",
            actorId: "workflow-service",
            resourceType: "structured_request",
            resourceId: assessment.structuredRequest.structuredRequestId,
            action: "safety_classified",
            outcome: "success",
            summary: "Workflow service created a structured request and safety assessment.",
            safetyImpact: assessment.zoneDecision.zone,
            policyVersion: assessment.zoneDecision.decidedBy.policyVersion,
            payload: {
              requestCategory: assessment.structuredRequest.requestCategory,
              extractedSignals: assessment.structuredRequest.extractedSignals,
              confidence: assessment.structuredRequest.confidence,
            },
          },
          {
            correlationId: input.correlationId,
            occurredAt: new Date(input.occurredAt),
            actorType: "system",
            actorId: "workflow-service",
            resourceType: "zone_decision",
            resourceId: ensuredZoneDecision.id,
            action: "zone_decided",
            outcome: "success",
            summary: "Workflow service created a zone decision.",
            safetyImpact: assessment.zoneDecision.zone,
            policyVersion: assessment.zoneDecision.decidedBy.policyVersion,
            payload: {
              zone: assessment.zoneDecision.zone,
              reasons: assessment.zoneDecision.reasons,
              blockedCategories: assessment.zoneDecision.blockedCategories,
            },
          },
          {
            correlationId: input.correlationId,
            occurredAt: new Date(input.occurredAt),
            actorType: "system",
            actorId: "workflow-service",
            resourceType: "patient_response_decision",
            resourceId: ensuredPatientResponseDecision.id,
            action: "patient_response_decided",
            outcome: assessment.patientResponse.brokerDecision,
            summary: "Workflow service produced the approved patient-facing response.",
            safetyImpact: assessment.zoneDecision.zone,
            policyVersion: assessment.zoneDecision.decidedBy.policyVersion,
            payload: {
              responseClass: assessment.patientResponse.responseClass,
            },
          },
          {
            correlationId: input.correlationId,
            occurredAt: new Date(input.occurredAt),
            actorType: "system",
            actorId: "workflow-service",
            resourceType: "nurse_task",
            resourceId: ensuredNurseTask.id,
            action: "nurse_task_created",
            outcome: "success",
            summary: "Workflow service created a nurse-visible task.",
            safetyImpact: assessment.zoneDecision.zone,
            policyVersion: assessment.zoneDecision.decidedBy.policyVersion,
            payload: {
              wardCode: deviceMapping.wardCode,
              roomNumber: deviceMapping.roomNumber,
              bedLabel: deviceMapping.bedLabel,
              priority: assessment.nurseTask.priority,
            },
          },
        ];

        const auditRows = await tx
          .insert(schema.auditEvents)
          .values(auditValues)
          .returning({
            id: schema.auditEvents.id,
          });

        return {
          acceptedEventId: input.eventId,
          bedsideRequestId: ensuredBedsideRequest.id,
          nurseTaskId: ensuredNurseTask.id,
          zone: assessment.zoneDecision.zone,
          priority: assessment.nurseTask.priority,
          patientResponseClass: assessment.patientResponse.responseClass,
          patientMessage: assessment.patientResponse.approvedText,
          auditEventIds: auditRows.map((row) => row.id),
        };
      });
    },

    async appendAuditEvent(event) {
      const auditValue: typeof schema.auditEvents.$inferInsert = {
        correlationId: event.correlationId,
        occurredAt: new Date(event.occurredAt),
        actorType: event.actorType,
        actorId: event.actorId,
        resourceType: event.resourceType,
        resourceId: event.resourceId,
        action: event.action,
        outcome: event.outcome,
        summary: event.summary,
        safetyImpact: event.safetyImpact,
        policyVersion: event.policyVersion ?? null,
        payload: event.payload,
      };

      const inserted = (
        await db
          .insert(schema.auditEvents)
          .values(auditValue)
          .returning({
            id: schema.auditEvents.id,
          })
      )[0];

      const ensuredInserted = assertExists(
        inserted,
        "Failed to write audit event.",
      );

      return {
        auditEventId: ensuredInserted.id,
      };
    },
  };
}
