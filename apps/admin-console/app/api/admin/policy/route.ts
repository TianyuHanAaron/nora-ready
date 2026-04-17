import { NextResponse } from "next/server";

import {
  AdminGraphqlError,
  executeAdminGraphql,
} from "../../../../lib/admin-data";

const mutation = `
  mutation UpdatePolicyBoundary($input: PolicyBoundaryInput!) {
    updatePolicyBoundary(input: $input) {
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
  }
`;

export async function POST(request: Request) {
  const input = await request.json().catch(() => null);

  if (!input || typeof input !== "object") {
    return NextResponse.json(
      {
        error: "invalid_payload",
        message: "Policy boundary payload is required.",
      },
      { status: 400 },
    );
  }

  try {
    const data = await executeAdminGraphql<{
      updatePolicyBoundary: Record<string, unknown>;
    }>({
      query: mutation,
      variables: {
        input,
      },
    });

    return NextResponse.json(data.updatePolicyBoundary);
  } catch (error) {
    return NextResponse.json(
      {
        error: "admin_mutation_failed",
        message:
          error instanceof Error
            ? error.message
            : "Admin policy mutation failed.",
      },
      {
        status: error instanceof AdminGraphqlError ? error.statusCode : 500,
      },
    );
  }
}
