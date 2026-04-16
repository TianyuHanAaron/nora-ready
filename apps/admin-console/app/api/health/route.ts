import { NextResponse } from "next/server";

export async function GET() {
  return NextResponse.json({
    status: "ok",
    appName: "@nora/admin-console",
    dataMode: process.env.NORA_ADMIN_DATA_MODE ?? "auto",
    timestamp: new Date().toISOString(),
  });
}
