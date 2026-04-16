import { NextResponse } from "next/server";

import {
  AdminGraphqlError,
  executeAdminGraphql,
} from "../../../../lib/admin-data";

const mutation = `
  mutation UpsertIntegrationAdapter($input: IntegrationAdapterInput!) {
    upsertIntegrationAdapter(input: $input) {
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
  }
`;

export async function POST(request: Request) {
  const input = await request.json().catch(() => null);

  if (!input || typeof input !== "object") {
    return NextResponse.json(
      {
        error: "invalid_payload",
        message: "Integration configuration payload is required.",
      },
      { status: 400 },
    );
  }

  try {
    const data = await executeAdminGraphql<{
      upsertIntegrationAdapter: Record<string, unknown>;
    }>({
      query: mutation,
      variables: {
        input,
      },
    });

    return NextResponse.json(data.upsertIntegrationAdapter);
  } catch (error) {
    return NextResponse.json(
      {
        error: "admin_mutation_failed",
        message:
          error instanceof Error
            ? error.message
            : "Admin integration mutation failed.",
      },
      {
        status: error instanceof AdminGraphqlError ? error.statusCode : 500,
      },
    );
  }
}
