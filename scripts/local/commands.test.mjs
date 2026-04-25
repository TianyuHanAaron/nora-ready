import test from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

const root = resolve(import.meta.dirname, "../..");
const packageJson = JSON.parse(
  readFileSync(resolve(root, "package.json"), "utf8"),
);

test("root package exposes simplified local runtime scripts", () => {
  const expectedScripts = [
    "local:ollama",
    "local:safety",
    "local:api",
    "local:bedside",
    "local:nurse",
    "local:token:nurse",
  ];

  for (const scriptName of expectedScripts) {
    assert.equal(
      typeof packageJson.scripts?.[scriptName],
      "string",
      `expected package.json scripts.${scriptName} to exist`,
    );
  }
});

test("local launcher scripts exist and share the common bootstrap helper", () => {
  const expectedFiles = [
    "common.sh",
    "ollama.sh",
    "safety.sh",
    "api.sh",
    "bedside.sh",
    "nurse-dashboard.sh",
    "mint-operator-token.sh",
    "token-utils.sh",
  ];

  for (const relativePath of expectedFiles) {
    const source = readFileSync(
      resolve(root, "scripts/local", relativePath),
      "utf8",
    );
    assert.ok(source.length > 0, `${relativePath} should not be empty`);

    if (!["common.sh", "token-utils.sh"].includes(relativePath)) {
      assert.match(
        source,
        /source "\$SCRIPT_DIR\/common\.sh"/,
        `${relativePath} should source the shared common bootstrap`,
      );
    }
  }
});

test("nurse dashboard launcher auto-mints a nurse token when live mode starts without one", () => {
  const source = readFileSync(
    resolve(root, "scripts/local", "nurse-dashboard.sh"),
    "utf8",
  );

  assert.match(
    source,
    /mint-operator-token\.sh"\s+nurse|mint-operator-token\.sh\s+nurse/,
    "nurse-dashboard.sh should auto-mint a nurse token instead of failing fast",
  );
});

test("token parser extracts a JWT from noisy pnpm output", () => {
  const sampleOutput = `
> @nora/api@0.1.0 token:operator /Users/hantianyu/nora/services/api
> tsx src/scripts/mint-operator-token.ts nurse NORA-DEMO WARD-A

eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiJudXJzZS5kZW1vIn0.signature_value
`;

  const parsedToken = execFileSync(
    "bash",
    [
      "-lc",
      `source "${resolve(root, "scripts/local/token-utils.sh")}" && printf '%s' "$TOKEN_OUTPUT" | extract_operator_token`,
    ],
    {
      cwd: root,
      encoding: "utf8",
      env: {
        ...process.env,
        TOKEN_OUTPUT: sampleOutput,
      },
    },
  ).trim();

  assert.equal(
    parsedToken,
    "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiJudXJzZS5kZW1vIn0.signature_value",
  );
});
