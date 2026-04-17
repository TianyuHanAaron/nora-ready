import { NextResponse } from "next/server";

import {
  DASHBOARD_TASK_TRANSITION_MUTATION,
  buildDashboardTaskFromLiveTask,
  resolveDashboardRuntimeConfig,
  type TaskTransitionPayload,
} from "../../../lib/dashboard-data";

function parseTransitionInput(body: unknown): TaskTransitionPayload | null {
  if (!body || typeof body !== "object") {
    return null;
  }

  const input = body as Record<string, unknown>;
  const nurseTaskId =
    typeof input.nurseTaskId === "string" ? input.nurseTaskId.trim() : "";
  const targetRequestState =
    input.targetRequestState === "confirmed" ||
    input.targetRequestState === "in_progress" ||
    input.targetRequestState === "staff_on_the_way" ||
    input.targetRequestState === "completed"
      ? input.targetRequestState
      : null;

  if (!nurseTaskId || !targetRequestState) {
    return null;
  }

  return {
    nurseTaskId,
    targetRequestState,
  };
}

export async function POST(request: Request) {
  const input = parseTransitionInput(await request.json().catch(() => null));

  if (!input) {
    return NextResponse.json(
      {
        error: "invalid_transition_request",
        message:
          "Task transition input was invalid, so the dashboard kept the previous workflow state visible.",
      },
      { status: 400 },
    );
  }

  const config = resolveDashboardRuntimeConfig();

  if (!config.graphqlUrl || !config.operatorToken) {
    return NextResponse.json(
      {
        error: "dashboard_not_configured",
        message:
          "Dashboard transition routing is not configured, so task status changes are disabled in this environment.",
      },
      { status: 503 },
    );
  }

  try {
    const response = await fetch(config.graphqlUrl, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        authorization: `Bearer ${config.operatorToken}`,
      },
      cache: "no-store",
      body: JSON.stringify({
        query: DASHBOARD_TASK_TRANSITION_MUTATION,
        variables: {
          input,
        },
      }),
    });

    const payload = (await response.json()) as {
      data?: {
        transitionNurseTask?: Parameters<typeof buildDashboardTaskFromLiveTask>[0];
      };
      errors?: Array<{
        message: string;
      }>;
    };

    if (!response.ok || payload.errors?.length || !payload.data?.transitionNurseTask) {
      return NextResponse.json(
        {
          error: "task_transition_failed",
          message:
            payload.errors?.[0]?.message ??
            `GraphQL task transition failed with HTTP ${response.status}.`,
        },
        { status: response.ok ? 422 : response.status },
      );
    }

    return NextResponse.json({
      task: buildDashboardTaskFromLiveTask(payload.data.transitionNurseTask),
    });
  } catch (error) {
    return NextResponse.json(
      {
        error: "task_transition_failed",
        message: `Task transition failed (${error instanceof Error ? error.message : "unknown failure"}).`,
      },
      { status: 500 },
    );
  }
}
