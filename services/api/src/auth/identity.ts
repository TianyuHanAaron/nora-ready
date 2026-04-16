import type { IncomingHttpHeaders } from "node:http";
import { SignJWT, jwtVerify } from "jose";
import { z } from "zod";

import type { AppConfig } from "../config.js";
import type {
  MachineActor,
  MachineRole,
  OperatorActor,
  OperatorRole,
} from "../domain/models.js";
import { AppError } from "../errors.js";

const operatorRoleSchema = z.enum([
  "nurse",
  "ward_manager",
  "ops_admin",
  "integration_admin",
  "auditor",
]);

const operatorClaimsSchema = z.object({
  sub: z.string().min(1),
  role: operatorRoleSchema,
  organizationCode: z.string().min(1),
  wardCode: z.string().min(1).optional(),
  actorType: z.enum(["staff", "admin"]).default("staff"),
});

const rolePermissions: Record<OperatorRole, string[]> = {
  nurse: ["tasks:read", "requests:read"],
  ward_manager: [
    "tasks:read",
    "tasks:manage",
    "requests:read",
    "audit:read",
    "config:write",
  ],
  ops_admin: [
    "tasks:read",
    "tasks:manage",
    "requests:read",
    "audit:read",
    "config:read",
    "config:write",
  ],
  integration_admin: [
    "tasks:read",
    "audit:read",
    "config:read",
    "integration:manage",
  ],
  auditor: ["audit:read", "config:read"],
};

function getBearerToken(headers: IncomingHttpHeaders): string | null {
  const authorization = headers.authorization;

  if (!authorization || !authorization.startsWith("Bearer ")) {
    return null;
  }

  return authorization.slice("Bearer ".length).trim() || null;
}

function getSecret(config: AppConfig): Uint8Array {
  return new TextEncoder().encode(config.operatorJwtSecret);
}

export async function authenticateOperator(
  headers: IncomingHttpHeaders,
  config: AppConfig,
): Promise<OperatorActor | null> {
  const token = getBearerToken(headers);

  if (!token) {
    return null;
  }

  try {
    const { payload } = await jwtVerify(token, getSecret(config), {
      algorithms: ["HS256"],
    });
    const claims = operatorClaimsSchema.parse(payload);

    return {
      actorType: claims.actorType,
      actorId: claims.sub,
      role: claims.role,
      organizationCode: claims.organizationCode,
      wardCode: claims.wardCode ?? null,
      permissions: rolePermissions[claims.role],
    };
  } catch (error) {
    throw new AppError("Invalid operator token", {
      statusCode: 401,
      code: "INVALID_OPERATOR_TOKEN",
    });
  }
}

export async function mintOperatorToken(
  config: AppConfig,
  claims: {
    subject: string;
    role: OperatorRole;
    organizationCode: string;
    wardCode?: string;
    actorType?: "staff" | "admin";
  },
): Promise<string> {
  return new SignJWT({
    role: claims.role,
    organizationCode: claims.organizationCode,
    wardCode: claims.wardCode,
    actorType: claims.actorType ?? "staff",
  })
    .setProtectedHeader({ alg: "HS256", typ: "JWT" })
    .setSubject(claims.subject)
    .setIssuedAt()
    .setExpirationTime("8h")
    .sign(getSecret(config));
}

export function requireMachineActor(
  headers: IncomingHttpHeaders,
  config: AppConfig,
  role: MachineRole,
): MachineActor {
  const providedToken = headers["x-nora-machine-token"];
  const machineToken = Array.isArray(providedToken)
    ? providedToken[0]
    : providedToken;

  if (config.requireMachineAuth && machineToken !== config.machineSharedToken) {
    throw new AppError("Machine authentication failed", {
      statusCode: 401,
      code: "MACHINE_AUTH_FAILED",
    });
  }

  const machineIdHeader = headers["x-nora-machine-id"];
  const actorId = Array.isArray(machineIdHeader)
    ? machineIdHeader[0]
    : machineIdHeader;

  return {
    actorType: "service",
    actorId: actorId ?? role,
    role,
    permissions: [role],
  };
}
