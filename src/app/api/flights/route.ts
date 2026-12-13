import { NextResponse } from "next/server";
import { flightQuerySchema } from "@/lib/schemas";
import { searchFlights } from "@/lib/serpapi";
import { apiKey, cached, checkAccess, errorResponse, log, noKeyResponse } from "@/lib/server/guard";

export const dynamic = "force-dynamic";

/** POST /api/flights — voli A/R per una famiglia da un aeroporto. */
export async function POST(req: Request) {
  const denied = checkAccess(req);
  if (denied) return denied;
  const key = apiKey();
  if (!key) return noKeyResponse();

  const parsed = flightQuerySchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.issues.map((i) => i.message).join("; ") }, { status: 400 });
  }
  const q = parsed.data;
  try {
    const { familyId, ...rest } = q;
    const { value, cached: hit } = await cached(`f:${JSON.stringify(rest)}`, () =>
      searchFlights({ ...q, familyId: "_" }, key),
    );
    // La cache è condivisa tra famiglie con la stessa composizione: si riassegna l'id famiglia.
    const flights = value.map((f) => ({ ...f, familyId, id: f.id.replace(/^_/, familyId) }));
    log("flights_search", { origin: q.origin, destination: q.destination, results: flights.length, cached: hit });
    return NextResponse.json({ flights, cached: hit });
  } catch (e) {
    return errorResponse(e, "flights");
  }
}
