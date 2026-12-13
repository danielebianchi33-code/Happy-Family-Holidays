import { NextResponse } from "next/server";
import { MAX_TRAVELERS_PER_HOTEL_SEARCH, mergeRoomsPerFamily, splitParty } from "@/lib/combine";
import { stayQuerySchema } from "@/lib/schemas";
import { searchStays } from "@/lib/serpapi";
import { apiKey, cached, checkAccess, errorResponse, log, noKeyResponse } from "@/lib/server/guard";

export const dynamic = "force-dynamic";

/**
 * POST /api/stays — alloggi per l'intero gruppo (hotel o case vacanza).
 * Google Hotels accetta al massimo 6 viaggiatori: per gli hotel oltre questa
 * soglia il gruppo viene diviso in più camere e si tengono le strutture
 * disponibili per tutte, sommando i prezzi.
 */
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
    const travelers = q.adults + q.childrenAges.length;
    let parts = [{ adults: q.adults, childrenAges: q.childrenAges }];
    if (q.kind === "hotel" && travelers > MAX_TRAVELERS_PER_HOTEL_SEARCH) {
      const split = splitParty(q.adults, q.childrenAges);
      if (!split) {
        return NextResponse.json(
          { error: "Servono più adulti per dividere il gruppo in camere da massimo 6 persone." },
          { status: 400 },
        );
      }
      parts = split;
    }
    const results = await Promise.all(
      parts.map((p) => {
        const sub = { ...q, ...p };
        return cached(`s:${JSON.stringify(sub)}`, () => searchStays(sub, key));
      }),
    );
    const stays = mergeRoomsPerFamily(results.map((r) => r.value));
    const hit = results.every((r) => r.cached);
    log("stays_search", { kind: q.kind, rooms: parts.length, results: stays.length, cached: hit });
    return NextResponse.json({ stays, cached: hit });
  } catch (e) {
    return errorResponse(e, "stays");
  }
}
