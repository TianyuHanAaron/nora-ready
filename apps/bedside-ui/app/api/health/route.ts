import { NextResponse } from "next/server";

export async function GET() {
  return NextResponse.json({
    status: "ok",
    appName: "@nora/bedside-ui",
    dataMode: process.env.NORA_BEDSIDE_DATA_MODE ?? "auto",
    timestamp: new Date().toISOString(),
  });
}
