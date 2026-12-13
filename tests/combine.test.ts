import { describe, expect, it } from "vitest";
import { buildCombos, candidateAssignments, cheapestFlights } from "@/lib/combine";
import type { PackageOffer } from "@/lib/types";
import { famA, famB, flight, stay, trip } from "./fixtures";

const flights = [
  flight("A", "ZRH", 1000),
  flight("A", "ZRH", 900),
  flight("A", "MXP", 700), // +120 trasferimento = 820: conviene MXP
  flight("B", "ZRH", 800), // +150 = 950
  flight("B", "MXP", 850), // +20 = 870: conviene MXP
];

describe("cheapestFlights", () => {
  it("tiene il volo più economico per famiglia e aeroporto", () => {
    expect(cheapestFlights(flights).get("A|ZRH")?.price).toBe(900);
  });
});

describe("candidateAssignments", () => {
  it("include stesso aeroporto e scelta individuale, senza duplicati", () => {
    const a = candidateAssignments([famA, famB], cheapestFlights(flights), false);
    expect(a).toContainEqual({ A: "ZRH", B: "ZRH" });
    expect(a).toContainEqual({ A: "MXP", B: "MXP" });
    expect(a).toHaveLength(2); // la scelta individuale (MXP, MXP) coincide con "tutti da MXP"
  });
  it("con sameAirport esclude partenze miste", () => {
    const f = [flight("A", "ZRH", 500), flight("A", "MXP", 900), flight("B", "ZRH", 900), flight("B", "MXP", 500)];
    const a = candidateAssignments([famA, famB], cheapestFlights(f), true);
    expect(a.every((x) => x.A === x.B)).toBe(true);
    const b = candidateAssignments([famA, famB], cheapestFlights(f), false);
    expect(b).toContainEqual({ A: "ZRH", B: "MXP" });
  });
  it("nessuna combinazione se una famiglia non ha voli", () => {
    expect(candidateAssignments([famA, famB], cheapestFlights([flight("A", "ZRH", 1)]), false)).toEqual([]);
  });
});

describe("buildCombos", () => {
  it("somma voli, trasferimenti e alloggio e ordina per totale", () => {
    const combos = buildCombos({ families: [famA, famB], trip, flights, stays: [stay("villa", 3000)], packages: [] });
    expect(combos[0].label).toContain("MXP");
    // A: 700 + 120 + 1500 ; B: 850 + 20 + 1500
    expect(combos[0].shares).toEqual({ A: 2320, B: 2370 });
    expect(combos[0].total).toBe(4690);
    expect(combos[1].total).toBe(900 + 40 + 800 + 150 + 3000);
  });

  it("avvisa se si supera il budget e se gli arrivi sono distanti", () => {
    const f = [flight("A", "ZRH", 500, "2027-07-10 09:00"), flight("B", "ZRH", 500, "2027-07-10 18:00")];
    const [c] = buildCombos({
      families: [{ ...famA, airports: ["ZRH"], budget: 1000 }, { ...famB, airports: ["ZRH"] }],
      trip, flights: f, stays: [stay("s", 2000)], packages: [],
    });
    expect(c.warnings.some((w) => w.includes("budget di Rossi"))).toBe(true);
    expect(c.warnings.some((w) => w.includes("Arrivi"))).toBe(true);
  });

  it("include i pacchetti per entrambe le famiglie e abbina quelli per singola famiglia", () => {
    const base = { currency: "CHF", fetchedAt: "2026-12-13", providerId: "hotelplan" };
    const packages: PackageOffer[] = [
      { ...base, id: "p1", title: "Club Sole", familyIds: ["A", "B"], totalPrice: 6000, origin: "ZRH" },
      { ...base, id: "p2", title: "Hotel Mare", familyIds: ["A"], totalPrice: 2500, origin: "ZRH" },
      { ...base, id: "p3", title: "hotel mare ", familyIds: ["B"], totalPrice: 2600, origin: "ZRH" },
      { ...base, id: "p4", title: "Solo A", familyIds: ["A"], totalPrice: 100 },
    ];
    const combos = buildCombos({ families: [famA, famB], trip, flights: [], stays: [], packages });
    expect(combos.map((c) => c.id)).toEqual(["pkg:p2+p3", "pkg:p1"]);
    expect(combos[0].shares).toEqual({ A: 2540, B: 2750 }); // + trasferimento verso ZRH
    expect(combos[1].shares).toEqual({ A: 3040, B: 3150 });
  });
});

describe("mergeRoomsPerFamily", () => {
  it("tiene solo gli hotel disponibili per tutte le famiglie e somma i prezzi", async () => {
    const { mergeRoomsPerFamily } = await import("@/lib/combine");
    const h = (id: string, total: number, offers: { source: string; pricePerNight?: number }[] = []) => ({
      ...stay(id, total), kind: "hotel" as const, pricePerNight: total / 7, offers,
    });
    const merged = mergeRoomsPerFamily([
      [h("a", 1400, [{ source: "Booking.com", pricePerNight: 200 }, { source: "Expedia", pricePerNight: 210 }]), h("b", 1000)],
      [h("a", 2100, [{ source: "Booking.com", pricePerNight: 300 }])],
    ]);
    expect(merged).toHaveLength(1);
    expect(merged[0]).toMatchObject({ id: "a", name: "a (2 camere)", totalPrice: 3500, pricePerNight: 500 });
    expect(merged[0].offers).toEqual([{ source: "Booking.com", pricePerNight: 500 }]);
  });
});

describe("splitParty", () => {
  it("divide 4 adulti e 4 bambini in 2 camere da 4", async () => {
    const { splitParty } = await import("@/lib/combine");
    const parts = splitParty(4, [4, 8, 1, 6])!;
    expect(parts).toHaveLength(2);
    expect(parts.every((p) => p.adults >= 1 && p.adults + p.childrenAges.length <= 6)).toBe(true);
    expect(parts.flatMap((p) => p.childrenAges).sort()).toEqual([1, 4, 6, 8]);
  });
  it("non divide gruppi piccoli e rifiuta camere senza adulti", async () => {
    const { splitParty } = await import("@/lib/combine");
    expect(splitParty(2, [3, 5])).toHaveLength(1);
    expect(splitParty(1, [1, 2, 3, 4, 5, 6, 7])).toBeUndefined();
  });
});
