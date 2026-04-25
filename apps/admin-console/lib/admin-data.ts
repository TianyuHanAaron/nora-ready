import type { AdminConsoleModel } from "./admin-types";
import {
  MESSAGE_CATALOG_VERSION,
  RESPONSE_CLASS_CATALOG_VERSION,
  listMessageCatalogEntries,
  responseClassCatalog,
  responseClasses,
  supportedLocales,
} from "@nora/message-catalog";

type RuntimeMode = "auto" | "live" | "demo";

type AdminRuntimeConfig = {
  mode: RuntimeMode;
  graphqlUrl: string | null;
  operatorToken: string | null;
};

type GraphqlResponse<TData> = {
  data?: TData;
  errors?: Array<{
    message: string;
    extensions?: {
      code?: string;
    };
  }>;
};

type AdminQueryPayload = {
  viewerAccess: AdminConsoleModel["viewerAccess"];
  platformStatus: AdminConsoleModel["platformStatus"];
  adminConsoleSnapshot: AdminConsoleModel["snapshot"];
};

function mapGraphqlCodeToStatus(code?: string) {
  if (code === "UNAUTHENTICATED") {
    return 401;
  }

  if (code === "FORBIDDEN") {
    return 403;
  }

  if (code === "BAD_USER_INPUT") {
    return 400;
  }

  if (code === "SERVICE_UNAVAILABLE") {
    return 503;
  }

  return 502;
}

export class AdminGraphqlError extends Error {
  readonly statusCode: number;
  readonly code: string | null;

  constructor(message: string, options?: { statusCode?: number; code?: string | null }) {
    super(message);
    this.name = "AdminGraphqlError";
    this.statusCode = options?.statusCode ?? 500;
    this.code = options?.code ?? null;
  }
}

export const ADMIN_CONSOLE_QUERY = `
  query AdminConsole {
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
    adminConsoleSnapshot {
      facilities {
        bedId
        organizationCode
        organizationName
        wardCode
        wardName
        roomNumber
        bedLabel
        deviceSerialNumber
        deviceStatus
        firmwareVersion
        lastSeenAt
      }
      integrations {
        id
        organizationCode
        adapterKey
        displayName
        adapterType
        mode
        enabled
        endpointUrl
        secretStatus
        secretRef
        notes
        updatedAt
        updatedByActorId
      }
      policyBoundary {
        organizationCode
        translationEnabled
        voiceInputEnabled
        clarifierLimit
        enabledLocales
        enabledResponseClasses
        messageCatalogVersion
        responseClassCatalogVersion
        escalationMode
        integrationFallbackMode
        policyVersion
        brokerVersion
        updatedAt
        updatedByActorId
      }
      messageCatalog {
        messageCatalogVersion
        responseClassCatalogVersion
        supportedLocales
        responseClasses {
          responseClass
          defaultTemplateKey
          description
          required
        }
        templates {
          locale
          responseClass
          templateKey
          displayText
          speechText
        }
      }
      recentConfigChanges {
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
      roleCapabilities {
        role
        label
        scope
        permissions
      }
    }
  }
`;

function resolveRuntimeConfig(
  env: Record<string, string | undefined> = process.env,
): AdminRuntimeConfig {
  const mode =
    env.NORA_ADMIN_DATA_MODE === "live" || env.NORA_ADMIN_DATA_MODE === "demo"
      ? env.NORA_ADMIN_DATA_MODE
      : "auto";

  return {
    mode,
    graphqlUrl: env.NORA_API_GRAPHQL_URL?.trim() || null,
    operatorToken: env.NORA_OPERATOR_BEARER_TOKEN?.trim() || null,
  };
}

function buildDemoModel(reason: string): AdminConsoleModel {
  return {
    mode: "demo",
    sourceLabel: "Simulation fallback",
    sourceDetail: reason,
    viewerAccess: {
      actorId: "ops.demo",
      actorType: "admin",
      role: "ops_admin",
      organizationCode: "NORA-DEMO",
      wardCode: "WARD-A",
      permissions: ["config:read", "config:write", "audit:read"],
    },
    platformStatus: {
      databaseConfigured: false,
      databaseReachable: false,
      workflowExecutionMode: "simulation_only",
      llmMode: "stub",
      policyVersion: "patient-response-policy@0.1.0",
      brokerVersion: "nora-broker@0.1.0",
    },
    snapshot: {
      facilities: [
        {
          bedId: "demo-bed-1",
          organizationCode: "NORA-DEMO",
          organizationName: "NORA Demo Hospital",
          wardCode: "WARD-A",
          wardName: "Ward A",
          roomNumber: "401",
          bedLabel: "A",
          deviceSerialNumber: "NORA-DEMO-401-A",
          deviceStatus: "online",
          firmwareVersion: "demo-seed-0.2.0",
          lastSeenAt: "2026-04-16T06:30:00.000Z",
        },
      ],
      integrations: [
        {
          id: "demo-integration-1",
          organizationCode: "NORA-DEMO",
          adapterKey: "bridge-simulator",
          displayName: "Bridge Simulator",
          adapterType: "bridge",
          mode: "simulator",
          enabled: true,
          endpointUrl: "http://localhost:4401/events",
          secretStatus: "external_secret_ref",
          secretRef: "env://NORA_BRIDGE_SIMULATOR_SECRET",
          notes: "Pilot-safe simulator for Step 12 and shadow mode.",
          updatedAt: "2026-04-16T06:10:00.000Z",
          updatedByActorId: "integration.demo",
        },
      ],
      policyBoundary: {
        organizationCode: "NORA-DEMO",
        translationEnabled: true,
        voiceInputEnabled: false,
        clarifierLimit: 1,
        enabledLocales: [...supportedLocales],
        enabledResponseClasses: [...responseClasses],
        messageCatalogVersion: MESSAGE_CATALOG_VERSION,
        responseClassCatalogVersion: RESPONSE_CLASS_CATALOG_VERSION,
        escalationMode: "nurse_visible",
        integrationFallbackMode: "manual_export",
        policyVersion: "patient-response-policy@0.1.0",
        brokerVersion: "nora-broker@0.1.0",
        updatedAt: "2026-04-16T06:05:00.000Z",
        updatedByActorId: "ops.demo",
      },
      messageCatalog: {
        messageCatalogVersion: MESSAGE_CATALOG_VERSION,
        responseClassCatalogVersion: RESPONSE_CLASS_CATALOG_VERSION,
        supportedLocales: [...supportedLocales],
        responseClasses: responseClassCatalog.map((entry) => ({
          responseClass: entry.responseClass,
          defaultTemplateKey: entry.defaultTemplateKey,
          description: entry.description,
          required: entry.required,
        })),
        templates: listMessageCatalogEntries().map((entry) => ({
          locale: entry.locale,
          responseClass: entry.responseClass,
          templateKey: entry.templateKey,
          displayText: entry.displayText,
          speechText: entry.speechText ?? null,
        })),
      },
      recentConfigChanges: [
        {
          id: "audit-demo-1",
          occurredAt: "2026-04-16T06:12:00.000Z",
          actorType: "admin",
          actorId: "ops.demo",
          resourceType: "device_assignment",
          resourceId: "NORA-DEMO:WARD-A:401:A",
          action: "admin_bed_config_upserted",
          knownAction: "admin_bed_config_upserted",
          outcome: "success",
          summary: "Demo bed mapping aligned for pilot rehearsal.",
          safetyImpact: "amber",
          policyVersion: "patient-response-policy@0.1.0",
        },
        {
          id: "audit-demo-2",
          occurredAt: "2026-04-16T06:08:00.000Z",
          actorType: "admin",
          actorId: "ops.demo",
          resourceType: "message_catalog",
          resourceId: "NORA-DEMO",
          action: "admin_message_catalog_boundary_updated",
          knownAction: "admin_message_catalog_boundary_updated",
          outcome: "success",
          summary: "Demo governance kept the bedside catalog fixed to approved en-AU templates.",
          safetyImpact: "amber",
          policyVersion: "patient-response-policy@0.1.0",
        },
        {
          id: "audit-demo-3",
          occurredAt: "2026-04-16T06:09:00.000Z",
          actorType: "admin",
          actorId: "ops.demo",
          resourceType: "response_class_boundary",
          resourceId: "NORA-DEMO",
          action: "admin_response_class_boundary_updated",
          knownAction: "admin_response_class_boundary_updated",
          outcome: "success",
          summary: "Demo governance kept approved bedside response classes enabled without exposing unrestricted bedside-output tuning.",
          safetyImpact: "amber",
          policyVersion: "patient-response-policy@0.1.0",
        },
      ],
      roleCapabilities: [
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
      ],
    },
  };
}

export function resolveAdminRuntimeConfig(
  env: Record<string, string | undefined> = process.env,
) {
  return resolveRuntimeConfig(env);
}

export async function executeAdminGraphql<TData>(options: {
  query: string;
  variables?: Record<string, unknown>;
  env?: Record<string, string | undefined>;
  fetchImpl?: typeof fetch;
}): Promise<TData> {
  const runtime = resolveRuntimeConfig(options.env);

  if (!runtime.graphqlUrl || !runtime.operatorToken) {
    throw new Error("Admin GraphQL runtime configuration is incomplete.");
  }

  const fetchImpl = options.fetchImpl ?? fetch;
  const response = await fetchImpl(runtime.graphqlUrl, {
    method: "POST",
    headers: {
      "content-type": "application/json",
      authorization: `Bearer ${runtime.operatorToken}`,
    },
    cache: "no-store",
    body: JSON.stringify({
      query: options.query,
      variables: options.variables ?? {},
    }),
  });

  if (!response.ok) {
    throw new AdminGraphqlError(
      `Admin GraphQL request failed with HTTP ${response.status}.`,
      {
        statusCode: response.status >= 500 ? 502 : response.status,
      },
    );
  }

  const payload = (await response.json()) as GraphqlResponse<TData>;

  if (payload.errors?.length) {
    const firstError = payload.errors[0];
    throw new AdminGraphqlError(
      firstError?.message ?? "Admin GraphQL request failed.",
      {
        statusCode: mapGraphqlCodeToStatus(firstError?.extensions?.code),
        code: firstError?.extensions?.code ?? null,
      },
    );
  }

  if (!payload.data) {
    throw new AdminGraphqlError("Admin GraphQL response did not include data.", {
      statusCode: 502,
    });
  }

  return payload.data;
}

export async function loadAdminConsoleModel(options?: {
  env?: Record<string, string | undefined>;
  fetchImpl?: typeof fetch;
}): Promise<AdminConsoleModel> {
  const runtime = resolveRuntimeConfig(options?.env);

  if (runtime.mode === "demo") {
    return buildDemoModel(
      "Admin simulation mode is forced by NORA_ADMIN_DATA_MODE=demo.",
    );
  }

  if (!runtime.graphqlUrl || !runtime.operatorToken) {
    return buildDemoModel(
      "Live admin configuration is incomplete, so the console is using an explicit pilot-safe simulation fallback.",
    );
  }

  try {
    const request = {
      query: ADMIN_CONSOLE_QUERY,
      ...(options?.env ? { env: options.env } : {}),
      ...(options?.fetchImpl ? { fetchImpl: options.fetchImpl } : {}),
    };
    const data = await executeAdminGraphql<AdminQueryPayload>(request);

    return {
      mode: "live",
      sourceLabel: "Live admin console",
      sourceDetail:
        "This console is backed by the current NORA API and every successful configuration mutation is audited.",
      viewerAccess: data.viewerAccess,
      platformStatus: data.platformStatus,
      snapshot: data.adminConsoleSnapshot,
    };
  } catch (error) {
    return buildDemoModel(
      `Live admin loading failed (${error instanceof Error ? error.message : "unknown failure"}), so the console is showing the explicit simulation fallback.`,
    );
  }
}
