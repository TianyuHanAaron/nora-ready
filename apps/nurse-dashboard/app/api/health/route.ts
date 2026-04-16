import { NextResponse } from "next/server";

export async function GET() {
  return NextResponse.json({
    status: "ok",
    appName: "@nora/nurse-dashboard",
    dataMode: process.env.NORA_DASHBOARD_DATA_MODE ?? "auto",
    timestamp: new Date().toISOString(),
  });
}
