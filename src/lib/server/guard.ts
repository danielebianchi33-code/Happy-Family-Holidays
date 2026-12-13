import "server-only";
import { NextResponse } from "next/server";
import { ProviderError } from "../serpapi";

/**
 * Protezioni comuni delle API di ricerca:
 * - codice di accesso facoltativo (APP_ACCESS_CODE) per non esporre i crediti SerpApi;
 * - limite di richieste per IP (RATE_LIMIT_PER_HOUR);
 * - cache in memoria dei risultati (SEARCH_CACHE_MINUTES) per ridurre i costi;
 * - log strutturati senza dati personali.
 * Cache e limiti sono per istanza: su più istanze serve uno store condiviso (vedi docs).
 */

const hits = new Map<string, number[]>();
const cache = new Map<string, { at: number; value: unknown }>();

export function log(event: string, data: Record<string, unknown> = {}) {
  console.log(JSON.stringify({ t: new Date().toISOString(), event, ...data }));
}

export function checkAccess(req: Request): NextResponse | undefined {
  const code = process.env.APP_ACCESS_CODE;
  if (code && req.headers.get("x-access-code") !== code) {
    return NextResponse.json({ error: "Codice di accesso mancante o errato." }, { status: 401 });
  }
  const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "local";
  const limit = Number(process.env.RATE_LIMIT_PER_HOUR || 30);
  const now = Date.now();
  const recent = (hits.get(ip) ?? []).filter((t) => now - t < 3_600_000);
  if (recent.length >= limit) {
    return NextResponse.json(
      { error: "Troppe ricerche nell'ultima ora. Riprova più tardi." },
      { status: 429 },
    );
  }
  recent.push(now);
  hits.set(ip, recent);
  return undefined;
}

export async function cached<T>(key: string, fn: () => Promise<T>): Promise<{ value: T; cached: boolean }> {
  const ttl = Number(process.env.SEARCH_CACHE_MINUTES || 180) * 60_000;
  const hit = cache.get(key);
  if (hit && Date.now() - hit.at < ttl) return { value: hit.value as T, cached: true };
  const value = await fn();
  cache.set(key, { at: Date.now(), value });
  if (cache.size > 500) cache.delete(cache.keys().next().value!);
  return { value, cached: false };
}

export function apiKey() {
  return process.env.SERPAPI_API_KEY || undefined;
}

export function noKeyResponse() {
  return NextResponse.json(
    {
      error:
        "Ricerca automatica non configurata: manca SERPAPI_API_KEY. Usa i link ai portali e salva le offerte a mano.",
      code: "NO_API_KEY",
    },
    { status: 503 },
  );
}

export function errorResponse(e: unknown, route: string) {
  if (e instanceof ProviderError) {
    log("provider_error", { route, message: e.message });
    return NextResponse.json({ error: e.message }, { status: e.status });
  }
  log("internal_error", { route, message: e instanceof Error ? e.message : String(e) });
  return NextResponse.json({ error: "Errore interno durante la ricerca." }, { status: 500 });
}
