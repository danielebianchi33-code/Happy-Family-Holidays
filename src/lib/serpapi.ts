import type { FlightLeg, FlightOption, StayOption } from "./types";

/**
 * Client SerpApi per Google Flights e Google Hotels.
 * Documentazione: https://serpapi.com/google-flights-api, https://serpapi.com/google-hotels-api
 * Le funzioni `map*` sono pure (testate in tests/serpapi.test.ts).
 */

const ENDPOINT = "https://serpapi.com/search.json";

export class ProviderError extends Error {
  constructor(message: string, public status = 502) {
    super(message);
  }
}

/** Google Flights: adulti >= 12 anni, bambini 2-11, neonati < 2 in braccio. */
export function passengerMix(adults: number, childrenAges: number[]) {
  return {
    adults: adults + childrenAges.filter((a) => a >= 12).length,
    children: childrenAges.filter((a) => a >= 2 && a < 12).length,
    infants_on_lap: childrenAges.filter((a) => a < 2).length,
  };
}

async function call(params: Record<string, string>, apiKey: string, fetchImpl = fetch) {
  const base = process.env.SERPAPI_BASE_URL || ENDPOINT; // override solo per test locali
  const url = `${base}?${new URLSearchParams({ ...params, api_key: apiKey }).toString()}`;
  const res = await fetchImpl(url, { headers: { Accept: "application/json" }, cache: "no-store" });
  const body = (await res.json().catch(() => ({}))) as Record<string, unknown>;
  if (!res.ok || body.error) {
    const msg = typeof body.error === "string" ? body.error : `HTTP ${res.status}`;
    // "hasn't returned any results" non è un errore: semplicemente nessun risultato.
    if (/hasn't returned any results/i.test(msg)) return body;
    throw new ProviderError(`SerpApi: ${msg}`, res.status === 401 ? 401 : 502);
  }
  return body;
}

/* ----------------------------- Voli ----------------------------- */

interface RawSegment {
  departure_airport?: { id?: string; time?: string };
  arrival_airport?: { id?: string; time?: string };
  airline?: string;
  flight_number?: string;
}
interface RawItinerary {
  flights?: RawSegment[];
  layovers?: unknown[];
  total_duration?: number;
  price?: number;
}

export function mapFlights(
  body: Record<string, unknown>,
  ctx: { familyId: string; origin: string; currency: string; fetchedAt: string },
): FlightOption[] {
  const meta = (body.search_metadata ?? {}) as { google_flights_url?: string };
  const list = [
    ...((body.best_flights as RawItinerary[] | undefined) ?? []),
    ...((body.other_flights as RawItinerary[] | undefined) ?? []),
  ];
  const out: FlightOption[] = [];
  list.forEach((it, i) => {
    // Nessun prezzo = nessuna offerta: non si stima mai un prezzo mancante.
    if (typeof it.price !== "number" || !it.flights?.length) return;
    const legs: FlightLeg[] = it.flights.map((s) => ({
      from: s.departure_airport?.id ?? "",
      to: s.arrival_airport?.id ?? "",
      departure: s.departure_airport?.time ?? "",
      arrival: s.arrival_airport?.time ?? "",
      airline: s.airline ?? "",
      flightNumber: s.flight_number ?? "",
    }));
    out.push({
      id: `${ctx.familyId}-${ctx.origin}-${i}-${legs.map((l) => l.flightNumber).join("_")}`,
      familyId: ctx.familyId,
      origin: legs[0].from || ctx.origin,
      price: it.price,
      currency: ctx.currency,
      stops: it.layovers?.length ?? Math.max(0, legs.length - 1),
      totalMinutes: it.total_duration ?? 0,
      outbound: legs,
      airlines: [...new Set(legs.map((l) => l.airline).filter(Boolean))],
      source: "Google Flights (via SerpApi)",
      bookingUrl: meta.google_flights_url,
      fetchedAt: ctx.fetchedAt,
    });
  });
  return out;
}

export async function searchFlights(
  q: {
    familyId: string;
    origin: string;
    destination: string;
    departDate: string;
    returnDate: string;
    adults: number;
    childrenAges: number[];
    currency: string;
    maxStops: number;
  },
  apiKey: string,
  fetchImpl = fetch,
) {
  const mix = passengerMix(q.adults, q.childrenAges);
  const body = await call(
    {
      engine: "google_flights",
      departure_id: q.origin,
      arrival_id: q.destination,
      outbound_date: q.departDate,
      return_date: q.returnDate,
      type: "1",
      adults: String(mix.adults),
      children: String(mix.children),
      infants_on_lap: String(mix.infants_on_lap),
      currency: q.currency,
      hl: "it",
      gl: "ch",
      stops: String(q.maxStops),
    },
    apiKey,
    fetchImpl,
  );
  return mapFlights(body, {
    familyId: q.familyId,
    origin: q.origin,
    currency: q.currency,
    fetchedAt: new Date().toISOString(),
  });
}

/* ---------------------------- Alloggi ---------------------------- */

interface RawRate {
  extracted_lowest?: number;
}
interface RawProperty {
  type?: string;
  name?: string;
  link?: string;
  property_token?: string;
  gps_coordinates?: { latitude?: number; longitude?: number };
  rate_per_night?: RawRate;
  total_rate?: RawRate;
  prices?: { source?: string; rate_per_night?: RawRate }[];
  overall_rating?: number;
  reviews?: number;
  extracted_hotel_class?: number;
  amenities?: string[];
  images?: { thumbnail?: string }[];
  essential_info?: string[];
}

function bedroomsFrom(info?: string[]) {
  const m = info?.map((s) => /(\d+)\s*(camer|bedroom)/i.exec(s)).find(Boolean);
  return m ? Number(m[1]) : undefined;
}

export function mapStays(
  body: Record<string, unknown>,
  ctx: { currency: string; fetchedAt: string; nights: number },
): StayOption[] {
  const meta = (body.search_metadata ?? {}) as { google_hotels_url?: string };
  const props = (body.properties as RawProperty[] | undefined) ?? [];
  const out: StayOption[] = [];
  for (const p of props) {
    const perNight = p.rate_per_night?.extracted_lowest;
    // Preferisce il totale dichiarato; altrimenti notte x notti (stesso dato della fonte).
    const total = p.total_rate?.extracted_lowest ?? (perNight !== undefined ? perNight * ctx.nights : undefined);
    if (total === undefined || !p.name) continue;
    out.push({
      id: p.property_token ?? `${p.name}-${out.length}`,
      name: p.name,
      kind: p.type === "vacation rental" ? "rental" : "hotel",
      totalPrice: total,
      pricePerNight: perNight,
      currency: ctx.currency,
      rating: p.overall_rating,
      reviews: p.reviews,
      hotelClass: p.extracted_hotel_class,
      bedrooms: bedroomsFrom(p.essential_info),
      amenities: p.amenities ?? [],
      thumbnail: p.images?.[0]?.thumbnail,
      offers: (p.prices ?? [])
        .filter((o) => o.source)
        .map((o) => ({ source: o.source!, pricePerNight: o.rate_per_night?.extracted_lowest })),
      source: "Google Hotels (via SerpApi)",
      link: p.link ?? meta.google_hotels_url,
      lat: p.gps_coordinates?.latitude,
      lng: p.gps_coordinates?.longitude,
      fetchedAt: ctx.fetchedAt,
    });
  }
  return out;
}

export function nightsBetween(checkIn: string, checkOut: string) {
  const d = (Date.parse(checkOut) - Date.parse(checkIn)) / 86_400_000;
  return Number.isFinite(d) && d > 0 ? Math.round(d) : 0;
}

export async function searchStays(
  q: {
    query: string;
    checkIn: string;
    checkOut: string;
    adults: number;
    childrenAges: number[];
    currency: string;
    kind: "hotel" | "rental";
    minBedrooms: number;
  },
  apiKey: string,
  fetchImpl = fetch,
) {
  const params: Record<string, string> = {
    engine: "google_hotels",
    q: q.query,
    check_in_date: q.checkIn,
    check_out_date: q.checkOut,
    adults: String(q.adults),
    currency: q.currency,
    hl: "it",
    gl: "ch",
    sort_by: "3", // prezzo più basso
  };
  if (q.childrenAges.length) {
    params.children = String(q.childrenAges.length);
    params.children_ages = q.childrenAges.map((a) => Math.min(17, Math.max(1, a))).join(",");
  }
  if (q.kind === "rental") {
    params.vacation_rentals = "true";
    if (q.minBedrooms > 0) params.bedrooms = String(q.minBedrooms);
  }
  const body = await call(params, apiKey, fetchImpl);
  return mapStays(body, {
    currency: q.currency,
    fetchedAt: new Date().toISOString(),
    nights: nightsBetween(q.checkIn, q.checkOut),
  });
}
