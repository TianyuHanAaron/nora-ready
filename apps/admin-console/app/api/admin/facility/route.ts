import { NextResponse } from "next/server";

import {
  AdminGraphqlError,
  executeAdminGraphql,
} from "../../../../lib/admin-data";

const mutation = `
  mutation UpsertPilotBedConfig($input: PilotBedConfigInput!) {
    upsertPilotBedConfig(input: $input) {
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
  }
`;

export async function POST(request: Request) {
  const input = await request.json().catch(() => null);

  if (!input || typeof input !== "object") {
    return NextResponse.json(
      {
        error: "invalid_payload",
        message: "Facility configuration payload is required.",
      },
      { status: 400 },
    );
  }

  try {
    const data = await executeAdminGraphql<{
      upsertPilotBedConfig: Record<string, unknown>;
    }>({
      query: mutation,
      variables: {
        input,
      },
    });

    return NextResponse.json(data.upsertPilotBedConfig);
  } catch (error) {
    return NextResponse.json(
      {
        error: "admin_mutation_failed",
        message:
          error instanceof Error
            ? error.message
            : "Admin facility mutation failed.",
      },
      {
        status: error instanceof AdminGraphqlError ? error.statusCode : 500,
      },
    );
  }
}
