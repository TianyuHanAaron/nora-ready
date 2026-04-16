import { loadConfig } from "../config.js";
import { mintOperatorToken } from "../auth/identity.js";
import type { OperatorRole } from "../domain/models.js";

const config = loadConfig();
const role = (process.argv[2] ?? "nurse") as OperatorRole;
const organizationCode = process.argv[3] ?? "NORA-DEMO";
const wardCode = process.argv[4];
const subject = process.argv[5] ?? `${role}.demo`;

const claims = {
  subject,
  role,
  organizationCode,
  actorType: role === "ops_admin" ? "admin" : "staff",
  ...(wardCode ? { wardCode } : {}),
} satisfies Parameters<typeof mintOperatorToken>[1];

const token = await mintOperatorToken(config, claims);

console.log("Operator token:");
console.log(token);
console.log();
console.log(
  JSON.stringify(
    {
      subject,
      role,
      organizationCode,
      wardCode: wardCode ?? null,
    },
    null,
    2,
  ),
);
