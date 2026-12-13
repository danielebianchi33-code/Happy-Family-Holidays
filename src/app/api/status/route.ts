import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";

/** GET /api/status — quali integrazioni sono attive (nessun segreto esposto). */
export function GET() {
  return NextResponse.json({
    liveSearch: Boolean(process.env.SERPAPI_API_KEY),
    accessCodeRequired: Boolean(process.env.APP_ACCESS_CODE),
  });
}
