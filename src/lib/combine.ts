import type {
  AirportCode,
  Combo,
  ComboFamilyPart,
  Family,
  FlightOption,
  PackageOffer,
  StayOption,
  Trip,
} from "./types";
import { splitAmount, splitWeights } from "./split";

/**
 * Motore di combinazione: unisce voli (per famiglia e aeroporto di partenza),
 * alloggi condivisi e pacchetti inseriti a mano, calcolando il costo totale
 * reale del gruppo, incluso il trasferimento da casa all'aeroporto.
 *
 * Regola di ripartizione: ogni famiglia paga il proprio volo e il proprio
 * trasferimento; le spese condivise (alloggio, pacchetti che coprono più
 * famiglie) vengono divise secondo `trip.splitMode`.
 */

type Assignment = Record<string, AirportCode>; // familyId -> aeroporto

const round2 = (n: number) => Math.round(n * 100) / 100;

/** Volo più economico per (famiglia, aeroporto). */
export function cheapestFlights(flights: FlightOption[]) {
  const best = new Map<string, FlightOption>();
  for (const f of flights) {
    const key = `${f.familyId}|${f.origin}`;
    const cur = best.get(key);
    if (!cur || f.price < cur.price) best.set(key, f);
  }
  return best;
}

function costFor(family: Family, airport: AirportCode, best: Map<string, FlightOption>) {
  const flight = best.get(`${family.id}|${airport}`);
  if (!flight) return undefined;
  return flight.price + (family.groundCost[airport] ?? 0);
}

/** Assegnazioni aeroporto candidate: la migliore per ciascuna famiglia e quelle "tutti dallo stesso aeroporto". */
export function candidateAssignments(
  families: Family[],
  best: Map<string, FlightOption>,
  sameAirportOnly: boolean,
): Assignment[] {
  const out: Assignment[] = [];
  const seen = new Set<string>();
  const push = (a: Assignment) => {
    const key = families.map((f) => a[f.id]).join(",");
    if (!seen.has(key)) {
      seen.add(key);
      out.push(a);
    }
  };

  // Tutti dallo stesso aeroporto.
  const common = families.length
    ? families[0].airports.filter((ap) => families.every((f) => f.airports.includes(ap)))
    : [];
  for (const ap of common) {
    if (families.every((f) => costFor(f, ap, best) !== undefined)) {
      push(Object.fromEntries(families.map((f) => [f.id, ap])));
    }
  }

  if (!sameAirportOnly) {
    // Ogni famiglia sceglie l'aeroporto più conveniente per sé.
    const a: Assignment = {};
    for (const f of families) {
      let bestAp: AirportCode | undefined;
      let bestCost = Infinity;
      for (const ap of f.airports) {
        const c = costFor(f, ap, best);
        if (c !== undefined && c < bestCost) {
          bestCost = c;
          bestAp = ap;
        }
      }
      if (!bestAp) return out; // una famiglia non ha voli: nessuna combinazione indipendente
      a[f.id] = bestAp;
    }
    push(a);
  }
  return out;
}

function minutesBetween(a?: string, b?: string) {
  if (!a || !b) return 0;
  const ta = Date.parse(a.replace(" ", "T"));
  const tb = Date.parse(b.replace(" ", "T"));
  if (Number.isNaN(ta) || Number.isNaN(tb)) return 0;
  return Math.abs(ta - tb) / 60000;
}

function budgetWarnings(families: Family[], shares: Record<string, number>, currency: string) {
  const w: string[] = [];
  for (const f of families) {
    if (f.budget > 0 && shares[f.id] > f.budget) {
      w.push(`Supera il budget di ${f.name} di ${currency} ${Math.round(shares[f.id] - f.budget)}`);
    }
  }
  return w;
}

export function buildCombos(input: {
  families: Family[];
  trip: Trip;
  flights: FlightOption[];
  stays: StayOption[];
  packages: PackageOffer[];
  limit?: number;
}): Combo[] {
  const { families, trip, flights, stays, packages } = input;
  const weights = splitWeights(families, trip.splitMode, trip.customShares);
  const best = cheapestFlights(flights);
  const combos: Combo[] = [];

  // 1) Combinazioni "fai da te": volo per ciascuna famiglia + alloggio condiviso.
  const assignments = candidateAssignments(families, best, trip.sameAirport);
  for (const stay of stays) {
    for (const asg of assignments) {
      const parts: ComboFamilyPart[] = families.map((f) => {
        const flight = best.get(`${f.id}|${asg[f.id]}`)!;
        return {
          familyId: f.id,
          flight,
          flightPrice: flight.price,
          groundCost: f.groundCost[asg[f.id]] ?? 0,
          groundMinutes: f.groundMinutes[asg[f.id]] ?? 0,
        };
      });
      const stayShares = splitAmount(stay.totalPrice, weights);
      const shares: Record<string, number> = {};
      for (const p of parts) shares[p.familyId] = round2(p.flightPrice + p.groundCost + stayShares[p.familyId]);
      const total = round2(Object.values(shares).reduce((a, b) => a + b, 0));

      const warnings = budgetWarnings(families, shares, trip.currency);
      const arrivals = parts.map((p) => p.flight?.outbound.at(-1)?.arrival);
      const gap = arrivals.length > 1 ? minutesBetween(arrivals[0], arrivals[1]) : 0;
      if (gap > 180) warnings.push(`Arrivi a destinazione distanti ${Math.round(gap / 60)} ore`);
      const airportsUsed = [...new Set(Object.values(asg))];

      combos.push({
        id: `diy:${stay.id}:${airportsUsed.join("-")}:${families.map((f) => asg[f.id]).join("-")}`,
        kind: "diy",
        label:
          airportsUsed.length === 1
            ? `Tutti da ${airportsUsed[0]} · ${stay.name}`
            : `${families.map((f) => `${f.name} da ${asg[f.id]}`).join(", ")} · ${stay.name}`,
        stay,
        parts,
        stayPrice: stay.totalPrice,
        total,
        shares,
        sources: [...new Set([...parts.map((p) => p.flight!.source), stay.source])],
        warnings,
      });
    }
  }

  // 2) Pacchetti inseriti a mano.
  const familyIds = families.map((f) => f.id);
  const coversAll = (p: PackageOffer) => familyIds.every((id) => p.familyIds.includes(id));

  const packageCombo = (pkgs: PackageOffer[], label: string): Combo => {
    const shares: Record<string, number> = Object.fromEntries(familyIds.map((id) => [id, 0]));
    for (const p of pkgs) {
      const covered = families.filter((f) => p.familyIds.includes(f.id));
      const w = splitWeights(covered, trip.splitMode, trip.customShares);
      const s = splitAmount(p.totalPrice, w);
      for (const id of Object.keys(s)) shares[id] += s[id];
    }
    const parts: ComboFamilyPart[] = families.map((f) => {
      const origin = pkgs.find((p) => p.familyIds.includes(f.id))?.origin;
      const groundCost = origin ? (f.groundCost[origin] ?? 0) : 0;
      shares[f.id] = round2(shares[f.id] + groundCost);
      return {
        familyId: f.id,
        flightPrice: 0,
        groundCost,
        groundMinutes: origin ? (f.groundMinutes[origin] ?? 0) : 0,
      };
    });
    const total = round2(Object.values(shares).reduce((a, b) => a + b, 0));
    return {
      id: `pkg:${pkgs.map((p) => p.id).join("+")}`,
      kind: "package",
      label,
      packages: pkgs,
      parts,
      stayPrice: 0,
      total,
      shares,
      sources: [...new Set(pkgs.map((p) => p.providerId))],
      warnings: budgetWarnings(families, shares, trip.currency),
    };
  };

  for (const p of packages.filter(coversAll)) combos.push(packageCombo([p], p.title));

  // Pacchetti per singola famiglia: si abbinano quando hanno lo stesso titolo
  // (stessa struttura/offerta) e insieme coprono tutte le famiglie.
  const partial = packages.filter((p) => !coversAll(p));
  const byTitle = new Map<string, PackageOffer[]>();
  for (const p of partial) {
    const key = `${p.providerId}|${p.title.trim().toLowerCase()}`;
    byTitle.set(key, [...(byTitle.get(key) ?? []), p]);
  }
  for (const group of byTitle.values()) {
    const chosen: PackageOffer[] = [];
    for (const id of familyIds) {
      const cheapest = group
        .filter((p) => p.familyIds.includes(id) && !chosen.includes(p))
        .sort((a, b) => a.totalPrice - b.totalPrice)[0];
      if (cheapest && !chosen.some((c) => c.familyIds.includes(id))) chosen.push(cheapest);
    }
    const covered = new Set(chosen.flatMap((p) => p.familyIds));
    if (familyIds.every((id) => covered.has(id))) combos.push(packageCombo(chosen, chosen[0].title));
  }

  combos.sort((a, b) => a.total - b.total);
  return combos.slice(0, input.limit ?? 60);
}

/** Google Hotels accetta al massimo 6 viaggiatori per ricerca. */
export const MAX_TRAVELERS_PER_HOTEL_SEARCH = 6;

/**
 * Unisce le ricerche hotel fatte famiglia per famiglia (una camera ciascuna):
 * tiene solo le strutture disponibili per tutte le famiglie e somma i prezzi.
 * Una struttura trovata per una sola famiglia viene scartata, perché non c'è
 * conferma di disponibilità per l'altra.
 */
export function mergeRoomsPerFamily(perFamily: StayOption[][]): StayOption[] {
  if (perFamily.length === 0) return [];
  if (perFamily.length === 1) return perFamily[0];
  const [first, ...rest] = perFamily;
  const out: StayOption[] = [];
  for (const s of first) {
    const matches = rest.map((list) => list.find((x) => x.id === s.id));
    if (matches.some((m) => !m)) continue;
    const all = [s, ...(matches as StayOption[])];
    const sumOpt = (vals: (number | undefined)[]) =>
      vals.every((v) => v !== undefined) ? round2(vals.reduce((a, v) => a + (v as number), 0)) : undefined;
    out.push({
      ...s,
      name: `${s.name} (${all.length} camere)`,
      totalPrice: round2(all.reduce((a, x) => a + x.totalPrice, 0)),
      pricePerNight: sumOpt(all.map((x) => x.pricePerNight)),
      // I prezzi per portale si riferiscono a una sola camera: si mostrano solo se presenti per tutte.
      offers: s.offers
        .map((o) => {
          const others = matches.map((m) => m!.offers.find((x) => x.source === o.source));
          if (others.some((x) => !x)) return undefined;
          return { source: o.source, pricePerNight: sumOpt([o.pricePerNight, ...others.map((x) => x!.pricePerNight)]) };
        })
        .filter((o): o is { source: string; pricePerNight: number | undefined } => Boolean(o)),
    });
  }
  return out;
}

/**
 * Divide un gruppo in camere da massimo 6 persone, ognuna con almeno un adulto.
 * Usato dal server quando riceve una ricerca hotel troppo numerosa.
 * Restituisce undefined se non ci sono abbastanza adulti.
 */
export function splitParty(
  adults: number,
  childrenAges: number[],
  max = MAX_TRAVELERS_PER_HOTEL_SEARCH,
): { adults: number; childrenAges: number[] }[] | undefined {
  const total = adults + childrenAges.length;
  const rooms = Math.max(1, Math.ceil(total / max));
  if (adults < rooms) return undefined;
  const parts = Array.from({ length: rooms }, (_, i) => ({
    adults: Math.floor(adults / rooms) + (i < adults % rooms ? 1 : 0),
    childrenAges: [] as number[],
  }));
  for (const age of childrenAges) {
    const target = parts
      .filter((p) => p.adults + p.childrenAges.length < max)
      .sort((a, b) => a.adults + a.childrenAges.length - (b.adults + b.childrenAges.length))[0];
    if (!target) return undefined;
    target.childrenAges.push(age);
  }
  return parts;
}
