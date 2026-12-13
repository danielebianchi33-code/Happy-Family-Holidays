import { NextResponse } from "next/server";
import { stayQuerySchema } from "@/lib/schemas";
import { searchStays } from "@/lib/serpapi";
import { apiKey, cached, checkAccess, errorResponse, log, noKeyResponse } from "@/lib/server/guard";

export const dynamic = "force-dynamic";

/** POST /api/stays — alloggi per l'intero gruppo (hotel o case vacanza). */
export async function POST(req: Request) {
  const denied = checkAccess(req);
  if (denied) return denied;
  const key = apiKey();
  if (!key) return noKeyResponse();

  const parsed = stayQuerySchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.issues.map((i) => i.message).join("; ") }, { status: 400 });
  }
  const q = parsed.data;
  try {
    const { value: stays, cached: hit } = await cached(`s:${JSON.stringify(q)}`, () => searchStays(q, key));
    log("stays_search", { kind: q.kind, results: stays.length, cached: hit });
    return NextResponse.json({ stays, cached: hit });
  } catch (e) {
    return errorResponse(e, "stays");
  }
}
