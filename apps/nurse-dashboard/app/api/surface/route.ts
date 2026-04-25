import { NextResponse } from "next/server";

import { loadDashboardSurfaceData } from "../../../lib/dashboard-data";

export const dynamic = "force-dynamic";
export const revalidate = 0;

export async function GET() {
  const surface = await loadDashboardSurfaceData();

  return NextResponse.json(surface, {
    status: 200,
    headers: {
      "cache-control": "no-store",
    },
  });
}
