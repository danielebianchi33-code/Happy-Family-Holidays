import { MAX_TRAVELERS_PER_HOTEL_SEARCH, mergeRoomsPerFamily } from "./combine";
import type { Family, FlightOption, StayOption, Trip } from "./types";

/** Orchestrazione lato client delle ricerche: una chiamata per (famiglia, aeroporto) + alloggi. */

export interface SearchOutcome {
  flights: FlightOption[];
  stays: StayOption[];
  errors: string[];
  calls: number;
}

export function validateTripForSearch(trip: Trip, families: Family[]): string[] {
  const e: string[] = [];
  if (!/^[A-Z]{3}(,[A-Z]{3})*$/.test(trip.destinationAirport)) e.push("Indica l'aeroporto di destinazione (es. PMI).");
  if (trip.stayQuery.trim().length < 2) e.push("Indica la località per l'alloggio.");
  if (!trip.departDate || !trip.returnDate) e.push("Indica le date di andata e ritorno.");
  else if (trip.returnDate <= trip.departDate) e.push("Il ritorno deve essere dopo la partenza.");
  else if (trip.departDate < new Date().toISOString().slice(0, 10)) e.push("La data di partenza è nel passato.");
  for (const f of families) if (!f.airports.length) e.push(`${f.name}: scegli almeno un aeroporto.`);
  return e;
}

async function post<T>(url: string, body: unknown, accessCode: string): Promise<T> {
  const res = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json", ...(accessCode ? { "x-access-code": accessCode } : {}) },
    body: JSON.stringify(body),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error ?? `Errore ${res.status}`);
  return data as T;
}

export async function runSearch(
  trip: Trip,
  families: Family[],
  accessCode: string,
  onProgress?: (done: number, total: number) => void,
): Promise<SearchOutcome> {
  const tasks: (() => Promise<{ flights?: FlightOption[]; stays?: StayOption[] }>)[] = [];

  for (const f of families) {
    for (const origin of f.airports) {
      tasks.push(() =>
        post<{ flights: FlightOption[] }>(
          "/api/flights",
          {
            familyId: f.id,
            origin,
            destination: trip.destinationAirport,
            departDate: trip.departDate,
            returnDate: trip.returnDate,
            adults: f.adults,
            childrenAges: f.childrenAges,
            currency: trip.currency,
            maxStops: trip.maxStops,
          },
          accessCode,
        ).catch((e: Error) => {
          throw new Error(`Voli ${f.name} da ${origin}: ${e.message}`);
        }),
      );
    }
  }

  const kinds: ("hotel" | "rental")[] = trip.stayKind === "both" ? ["hotel", "rental"] : [trip.stayKind];
  const stayBody = (group: Family[], kind: "hotel" | "rental") => ({
    query: trip.stayQuery,
    checkIn: trip.departDate,
    checkOut: trip.returnDate,
    adults: group.reduce((a, f) => a + f.adults, 0),
    childrenAges: group.flatMap((f) => f.childrenAges),
    currency: trip.currency,
    kind,
    minBedrooms: trip.minBedrooms,
  });
  const people = (group: Family[]) => group.reduce((a, f) => a + f.adults + f.childrenAges.length, 0);

  for (const kind of kinds) {
    const label = kind === "hotel" ? "Hotel" : "Case vacanza";
    // Hotel: oltre 6 persone Google Hotels rifiuta la ricerca, quindi si cerca una
    // camera per famiglia e si tengono le strutture disponibili per tutte.
    const perFamily = kind === "hotel" && families.length > 1 && people(families) > MAX_TRAVELERS_PER_HOTEL_SEARCH;
    tasks.push(() =>
      (perFamily
        ? Promise.all(
            families.map((f) => post<{ stays: StayOption[] }>("/api/stays", stayBody([f], kind), accessCode).then((r) => r.stays)),
          ).then((lists) => ({ stays: mergeRoomsPerFamily(lists) }))
        : post<{ stays: StayOption[] }>("/api/stays", stayBody(families, kind), accessCode)
      ).catch((e: Error) => {
        throw new Error(`${label}: ${e.message}`);
      }),
    );
  }

  let done = 0;
  onProgress?.(0, tasks.length);
  const settled = await Promise.allSettled(
    tasks.map((t) =>
      t().finally(() => {
        done += 1;
        onProgress?.(done, tasks.length);
      }),
    ),
  );

  const out: SearchOutcome = { flights: [], stays: [], errors: [], calls: tasks.length };
  const seenStay = new Set<string>();
  for (const r of settled) {
    if (r.status === "rejected") {
      out.errors.push(r.reason instanceof Error ? r.reason.message : String(r.reason));
      continue;
    }
    out.flights.push(...(r.value.flights ?? []));
    for (const s of r.value.stays ?? []) {
      if (!seenStay.has(s.id)) {
        seenStay.add(s.id);
        out.stays.push(s);
      }
    }
  }
  return out;
}
